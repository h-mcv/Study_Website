/* Music flashcards extension for Simple Study.
   Injected by the service worker inside the existing app IIFE. */
(function installMusicFlashcards() {
    if (window.__SIMPLE_STUDY_MUSIC_FLASHCARDS__) return;
    if (typeof FC_TYPES === 'undefined' || typeof fcBuildCard !== 'function' ||
        typeof flashcardCreateModal !== 'function' || typeof supabaseClient === 'undefined') {
        console.warn('Music flashcards could not initialise: flashcard core was not found.');
        return;
    }
    window.__SIMPLE_STUDY_MUSIC_FLASHCARDS__ = true;

    const MUSIC_BUCKET = 'music-audio';
    const MUSIC_MAX_FILE_BYTES = 25 * 1024 * 1024;
    const musicPreviewUrls = new Map();
    const musicSignedUrls = new Map();

    Object.assign(FC_TYPES, {
        'music-set-work': {
            icon: '🎼', label: 'Music — set-work analysis', short: 'Set work',
            titlePh: 'Set-work title, e.g. Symphony No. 5',
            textPh: 'The AI can build the analysis here, or write your own notes.',
            hint: 'A whole-piece overview: composer, context, structure, key, metre, melody, harmony, texture and instrumentation.'
        },
        'music-extract': {
            icon: '🎧', label: 'Music — listening extract (MP3)', short: 'Music extract',
            titlePh: 'Optional question hint, e.g. Name two melodic features',
            textPh: 'The AI analysis and marking notes will appear here.',
            hint: 'Upload an MP3, choose the passage, then analyse it to generate several listening questions.'
        }
    });
    Object.assign(FC_LABELS, {
        'music-set-work': ['Set work', 'Musical analysis'],
        'music-extract': ['Listening extract', 'Analysis and answers']
    });

    function musicIsType(type) {
        return type === 'music-set-work' || type === 'music-extract';
    }
    function musicNum(value, fallback) {
        const n = Number(value);
        return Number.isFinite(n) ? n : (fallback || 0);
    }
    function musicSectionsHtml(sections) {
        return (Array.isArray(sections) ? sections : []).map(section => {
            const heading = section.heading ? '<h4>' + escape(section.heading) + '</h4>' : '';
            const points = (section.points || []).map(point => {
                const subs = (point.subs || []).length
                    ? '<ul>' + point.subs.map(sub => '<li>' + escape(sub) + '</li>').join('') + '</ul>'
                    : '';
                return '<li>' + escape(point.text || '') + subs + '</li>';
            }).join('');
            return heading + (points ? '<ul>' + points + '</ul>' : '');
        }).join('');
    }
    function musicPlayerHtml(data, extraClass) {
        const path = String(data.audioPath || '');
        if (!path) return '<p class="small muted">No recording attached.</p>';
        const start = Math.max(0, musicNum(data.startSeconds, 0));
        const end = Math.max(0, musicNum(data.endSeconds, 0));
        const timeLabel = Math.floor(start / 60) + ':' + String(Math.floor(start % 60)).padStart(2, '0') +
            ' – ' + Math.floor(end / 60) + ':' + String(Math.floor(end % 60)).padStart(2, '0');
        return '<div class="music-audio-wrap ' + (extraClass || '') + '">' +
            '<audio controls preload="none" data-music-audio-path="' + escape(path) +
            '" data-music-start="' + start + '" data-music-end="' + end + '"></audio>' +
            '<span class="music-audio-time">Selected passage: ' + timeLabel + '</span></div>';
    }
    function musicBuildBack(data, includePlayer) {
        const sections = musicSectionsHtml(data.analysis || data.sections || []);
        const answers = Array.isArray(data.acceptedAnswers) ? data.acceptedAnswers : [];
        const answerHtml = answers.length
            ? '<div class="music-accepted"><strong>Possible correct answers</strong><ul>' +
                answers.map(answer => '<li>' + escape(answer) + '</li>').join('') + '</ul></div>'
            : '';
        const caveats = Array.isArray(data.uncertainties) && data.uncertainties.length
            ? '<div class="music-caveats"><strong>Check these details</strong><ul>' +
                data.uncertainties.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul></div>'
            : '';
        const meta = [data.composer, data.period].filter(Boolean).map(escape).join(' · ');
        return (includePlayer && data.audioPath ? musicPlayerHtml(data, 'music-back-player') : '') +
            (meta ? '<p class="music-meta">' + meta + '</p>' : '') +
            sections + answerHtml + caveats;
    }

    const originalBuildCard = fcBuildCard;
    fcBuildCard = function(row) {
        if (row && row.type === 'music-set-work') {
            const title = String(row.front || '').trim();
            if (!title) return { error: 'needs the name of the set work' };
            const sections = fcNormInfoSections(row.musicSections || fcParseInfo(row.text || ''));
            if (!sections.length) return { error: 'needs an analysis — use Generate analysis or add some notes' };
            const composer = String(row.musicComposer || '').trim();
            const sourceNotes = String(row.musicSourceNotes || '').trim();
            const caveats = Array.isArray(row.musicCaveats) ? row.musicCaveats : [];
            const prompt = 'Give a musical overview of ' + title + (composer ? ' by ' + composer : '') +
                ', including the key facts and musical features.';
            const data = {
                pieceTitle: title, composer, sections, sourceNotes, uncertainties: caveats,
                musicKind: 'set-work'
            };
            return { card: {
                type: 'music-set-work', front: prompt,
                back: fcInfoPlain(sections), data
            } };
        }
        if (row && row.type === 'music-extract') {
            const question = String(row.front || (row.musicQuestion && row.musicQuestion.question) || '').trim();
            if (!row.audioPath) return { error: 'needs an MP3 recording — upload one first' };
            const analysis = fcNormInfoSections(row.musicAnalysis || row.musicSections || fcParseInfo(row.text || ''));
            if (!analysis.length) return { error: 'needs an extract analysis — analyse the audio first' };
            const q = row.musicQuestion || (Array.isArray(row.musicQuestions) ? row.musicQuestions[0] : null) || {};
            const expected = Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.map(String).filter(Boolean) :
                (Array.isArray(row.musicAcceptedAnswers) ? row.musicAcceptedAnswers.map(String).filter(Boolean) : []);
            const start = Math.max(0, musicNum(row.musicStartSeconds, 0));
            const end = Math.max(0, musicNum(row.musicEndSeconds, row.musicDurationSeconds || 0));
            if (end > 0 && end <= start) return { error: 'needs an end time after the start time' };
            if (!question) return { error: 'needs a question for the extract' };
            const data = {
                audioPath: String(row.audioPath),
                audioName: String(row.audioName || ''),
                pieceTitle: String(row.musicPieceTitle || '').trim(),
                composer: String(row.musicComposer || '').trim(),
                startSeconds: start, endSeconds: end,
                durationSeconds: musicNum(row.musicDurationSeconds, end),
                analysis, acceptedAnswers: expected,
                markingNotes: String(q.markingNotes || row.musicMarkingNotes || ''),
                uncertainties: Array.isArray(row.musicCaveats) ? row.musicCaveats : [],
                musicKind: 'extract'
            };
            return { card: {
                type: 'music-extract', front: question,
                back: fcInfoPlain(analysis) + (expected.length ? '\nPossible answers: ' + expected.join('; ') : ''),
                data
            } };
        }
        return originalBuildCard.apply(this, arguments);
    };

    const originalRowFromCard = fcRowFromCard;
    fcRowFromCard = function(card) {
        const row = originalRowFromCard.apply(this, arguments);
        if (!card || !card.data || !musicIsType(card.type)) return row;
        const data = card.data;
        row.type = card.type;
        row.text = fcInfoToText(data.analysis || data.sections || []);
        if (card.type === 'music-set-work') {
            row.front = data.pieceTitle || row.front;
            row.musicComposer = data.composer || '';
            row.musicSourceNotes = data.sourceNotes || '';
            row.musicCaveats = data.uncertainties || [];
            row.musicSections = data.sections || [];
        } else {
            row.musicPieceTitle = data.pieceTitle || '';
            row.musicComposer = data.composer || '';
            row.audioPath = data.audioPath || '';
            row.audioName = data.audioName || '';
            row.musicStartSeconds = musicNum(data.startSeconds, 0);
            row.musicEndSeconds = musicNum(data.endSeconds, 0);
            row.musicDurationSeconds = musicNum(data.durationSeconds, row.musicEndSeconds);
            row.musicAnalysis = data.analysis || data.sections || [];
            row.musicCaveats = data.uncertainties || [];
            row.musicQuestion = {
                question: card.front,
                acceptedAnswers: data.acceptedAnswers || [],
                markingNotes: data.markingNotes || ''
            };
            row.musicQuestions = [row.musicQuestion];
        }
        return row;
    };

    const originalBackHtml = fcBackHtml;
    fcBackHtml = function(card) {
        if (card && card.type === 'music-set-work' && card.data) {
            return '<div class="music-card-back">' +
                '<p class="music-piece-title">' + escape(card.data.pieceTitle || '') + '</p>' +
                (card.data.composer ? '<p class="music-meta">Composer: ' + escape(card.data.composer) + '</p>' : '') +
                musicBuildBack(card.data, false) + '</div>';
        }
        if (card && card.type === 'music-extract' && card.data) {
            return '<div class="music-card-back">' +
                (card.data.pieceTitle ? '<p class="music-piece-title">' + escape(card.data.pieceTitle) + '</p>' : '') +
                musicBuildBack(card.data, true) + '</div>';
        }
        return originalBackHtml.apply(this, arguments);
    };

    const originalFacesHtml = fcFacesHtml;
    fcFacesHtml = function(card, flipped) {
        let html = originalFacesHtml.apply(this, arguments);
        if (card && card.type === 'music-extract' && card.data) {
            const player = musicPlayerHtml(card.data, 'music-front-player');
            html = html.replace(/(<div class="fc-face front">[\s\S]*?<span class="fc-label">[\s\S]*?<\/span>)/, '$1' + player);
        }
        return html;
    };

    function musicSetWorkEditor(row, index) {
        return '<div class="music-editor music-set-editor">' +
            '<label>Composer</label><input type="text" data-music-field="composer" data-index="' + index +
            '" placeholder="Composer" value="' + escape(row.musicComposer || '') + '">' +
            '<label>Reference notes / source extracts (optional)</label>' +
            '<textarea data-music-field="sourceNotes" data-index="' + index +
            '" placeholder="Paste reliable notes or details from your set-work sources here…">' +
            escape(row.musicSourceNotes || '') + '</textarea>' +
            '<button type="button" class="button music-generate-button" data-action="music-generate-set" data-index="' +
            index + '" ' + (row.musicGenerating ? 'disabled' : '') + '>' +
            (row.musicGenerating ? 'Generating analysis…' : '✨ Generate set-work analysis') + '</button>' +
            '<p class="small">The analysis will appear in the text box above. Check exact facts such as key and time signature against your course sources.</p>' +
            '</div>';
    }

    function musicExtractEditor(row, index) {
        const path = String(row.audioPath || '');
        const start = musicNum(row.musicStartSeconds, 0);
        const end = musicNum(row.musicEndSeconds, row.musicDurationSeconds || 0);
        const preview = path ? musicPlayerHtml({
            audioPath: path, startSeconds: start, endSeconds: end
        }, 'music-edit-player') : '<p class="small muted">No MP3 uploaded yet.</p>';
        const questionCount = Array.isArray(row.musicQuestions) ? row.musicQuestions.length : 0;
        const status = row.musicAnalyseBusy ? 'Analysing audio and writing questions…' :
            (questionCount ? 'Generated ' + questionCount + ' listening question' + (questionCount === 1 ? '' : 's') + '.' :
                'Upload a recording, choose the time range, then analyse it.');
        const questionsEditor = questionCount
            ? '<div class="music-generated-questions"><strong>Generated listening questions</strong>' +
                row.musicQuestions.map((question, qIndex) =>
                    '<label>Question ' + (qIndex + 1) + '</label><input type="text" data-music-question-index="' +
                    index + '" data-question-index="' + qIndex + '" value="' + escape(question.question || '') + '">'
                ).join('') + '<p class="small">Each question becomes its own card, sharing this extract and its analysis.</p></div>'
            : '';
        return '<div class="music-editor music-extract-editor">' +
            '<label>Piece / recording title (optional)</label><input type="text" data-music-field="pieceTitle" data-index="' +
            index + '" value="' + escape(row.musicPieceTitle || '') + '" placeholder="Piece title">' +
            '<label>Composer (optional)</label><input type="text" data-music-field="composer" data-index="' +
            index + '" value="' + escape(row.musicComposer || '') + '" placeholder="Composer">' +
            '<input type="file" class="music-file-input" accept=".mp3,audio/mpeg" data-music-upload data-index="' +
            index + '">' +
            '<div class="row music-upload-row"><button type="button" class="button" data-action="music-pick-audio" data-index="' +
            index + '" ' + (row.musicUploadBusy ? 'disabled' : '') + '>🎵 ' +
            (path ? 'Replace MP3' : 'Upload MP3') + '</button><span class="small">' +
            escape(row.audioName || (path ? 'MP3 uploaded' : 'MP3 only · max 25 MB')) + '</span></div>' +
            preview +
            '<div class="music-crop-grid">' +
            '<div><label>Start (seconds)</label><input type="number" step="0.1" min="0" data-music-field="start" data-index="' +
            index + '" value="' + start + '"></div>' +
            '<div><label>End (seconds)</label><input type="number" step="0.1" min="0" data-music-field="end" data-index="' +
            index + '" value="' + end + '"></div></div>' +
            '<div class="row music-crop-buttons"><button type="button" class="button ghost" data-action="music-use-start" data-index="' +
            index + '">Set start to playhead</button><button type="button" class="button ghost" data-action="music-use-end" data-index="' +
            index + '">Set end to playhead</button></div>' +
            '<label>Extra context / source notes (optional)</label><textarea data-music-field="sourceNotes" data-index="' +
            index + '" placeholder="Anything useful about this piece or the section…">' +
            escape(row.musicSourceNotes || '') + '</textarea>' +
            '<button type="button" class="button primary music-generate-button" data-action="music-analyse-extract" data-index="' +
            index + '" ' + (!path || row.musicAnalyseBusy || row.musicUploadBusy ? 'disabled' : '') + '>' +
            (row.musicAnalyseBusy ? 'Analysing…' : '🤖 Analyse extract & generate questions') + '</button>' +
            '<p class="small">' + escape(status) + '</p>' +
            questionsEditor +
            (row.musicAnalysis && row.musicAnalysis.length
                ? '<p class="small">Analysis generated. The editor will create one spaced-repetition card per question when you save.</p>'
                : '') +
            '<p class="small">🔒 Recordings are stored privately. A deck containing an audio extract is automatically kept private and is not shared to the Community.</p>' +
            '</div>';
    }

    const originalCreateModal = flashcardCreateModal;
    flashcardCreateModal = function() {
        let html = originalCreateModal.apply(this, arguments);
        const draft = flashcardCreateDraft;
        if (!draft || !Array.isArray(draft.cards) || typeof html !== 'string') return html;
        draft.cards.forEach((row, index) => {
            if (!row || !musicIsType(row.type)) return;
            const marker = 'data-action="flashcard-manual-text" data-index="' + index + '"';
            const markerAt = html.indexOf(marker);
            if (markerAt < 0) return;
            const textStart = html.lastIndexOf('<textarea', markerAt);
            const textEnd = html.indexOf('</textarea>', markerAt);
            if (textStart < 0 || textEnd < 0) return;
            const insertAt = textEnd + '</textarea>'.length;
            const editor = row.type === 'music-set-work'
                ? musicSetWorkEditor(row, index)
                : musicExtractEditor(row, index);
            html = html.slice(0, insertAt) + editor + html.slice(insertAt);
        });
        return html;
    };

    async function musicGenerateSetWork(index) {
        const draft = flashcardCreateDraft;
        const row = draft && draft.cards[Number(index)];
        if (!row || row.type !== 'music-set-work') return;
        const title = String(row.front || '').trim();
        if (!title) { toast('Enter the set-work title first.'); return; }
        row.musicGenerating = true;
        renderModal();
        try {
            const subj = subject(draft.subjectId);
            const system = 'You are an expert Irish secondary-school Music teacher preparing a precise Leaving Certificate set-work revision card. ' +
                'Use the piece title, composer, and any supplied source notes. Do not invent a key, time signature, instrumentation, structure, date, quotation, or historical detail. ' +
                'Use reliable established knowledge where you are confident; when a detail varies between editions or you cannot verify it from the supplied notes, state that it needs checking rather than guessing. ' +
                'Cover relevant headings such as composer and period, musical/historical context, form and structure, key/tonality, time signature/metre, tempo and rhythm, melody and motifs, harmony, texture, instrumentation, dynamics and expression. ' +
                'Keep points concise, musically specific and useful for exam recall. Return only JSON with shape: ' +
                '{"sections":[{"heading":"...","points":[{"text":"...","subs":["..."]}]}],"uncertainties":["..."]}.';
            const request = 'Subject: ' + (subj ? subj.name : 'Music') +
                '\nSet work: ' + title +
                '\nComposer: ' + String(row.musicComposer || 'Not supplied') +
                '\nReference notes and sources (treat these as the primary evidence):\n' +
                String(row.musicSourceNotes || '(No source notes supplied; use established knowledge and flag anything uncertain.)');
            const result = await aiJsonOnce(system, [{ text: request }], undefined, 'quality');
            const sections = fcNormInfoSections(result.sections);
            if (!sections.length) throw new Error('The AI did not return a usable analysis. Try adding source notes.');
            row.musicSections = sections;
            row.text = fcInfoToText(sections);
            row.musicCaveats = Array.isArray(result.uncertainties) ? result.uncertainties.map(String).filter(Boolean) : [];
            toast('Set-work analysis generated. Check it before saving.');
        } catch (error) {
            toast(error.message || 'Could not generate the set-work analysis.');
        } finally {
            row.musicGenerating = false;
            renderModal();
        }
    }

    async function musicUploadAudio(index, file) {
        const draft = flashcardCreateDraft;
        const row = draft && draft.cards[Number(index)];
        if (!row || row.type !== 'music-extract' || !file) return;
        if (!currentUser || !currentUser.id) { toast('Sign in before uploading a music recording.'); return; }
        if (!/\.mp3$/i.test(file.name || '') && file.type !== 'audio/mpeg') {
            toast('Please choose an MP3 file.');
            return;
        }
        if (file.size > MUSIC_MAX_FILE_BYTES) {
            toast('That MP3 is too large. The limit is 25 MB.');
            return;
        }
        row.musicUploadBusy = true;
        row.musicUploadError = '';
        renderModal();
        const safeName = String(file.name || 'recording.mp3').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-90);
        const path = currentUser.id + '/' + uid() + '-' + safeName;
        try {
            const { data, error } = await supabaseClient.storage.from(MUSIC_BUCKET).upload(path, file, {
                contentType: 'audio/mpeg', upsert: false
            });
            if (error) throw error;
            row.audioPath = data && data.path ? data.path : path;
            row.audioName = file.name || 'Recording.mp3';
            row.musicDurationSeconds = 0;
            row.musicStartSeconds = 0;
            row.musicEndSeconds = 0;
            const previewUrl = URL.createObjectURL(file);
            musicPreviewUrls.set(row.audioPath, previewUrl);
            const probe = new Audio();
            probe.addEventListener('loadedmetadata', () => {
                if (flashcardCreateDraft !== draft || draft.cards[Number(index)] !== row) return;
                row.musicDurationSeconds = Number.isFinite(probe.duration) ? probe.duration : 0;
                if (!row.musicEndSeconds && row.musicDurationSeconds) row.musicEndSeconds = row.musicDurationSeconds;
                renderModal();
            }, { once: true });
            probe.src = previewUrl;
            draft.isPrivate = true;
            toast('MP3 uploaded. Choose the extract start and end times.');
        } catch (error) {
            row.musicUploadError = error.message || 'Upload failed.';
            toast(row.musicUploadError);
        } finally {
            row.musicUploadBusy = false;
            renderModal();
        }
    }

    async function musicAnalyseExtract(index) {
        const draft = flashcardCreateDraft;
        const row = draft && draft.cards[Number(index)];
        if (!row || row.type !== 'music-extract' || !row.audioPath) return;
        const start = Math.max(0, musicNum(row.musicStartSeconds, 0));
        let end = Math.max(0, musicNum(row.musicEndSeconds, row.musicDurationSeconds || 0));
        if (!end && row.musicDurationSeconds) end = row.musicDurationSeconds;
        if (!(end > start)) { toast('Set an end time after the start time.'); return; }
        if (row.musicDurationSeconds && end > row.musicDurationSeconds + 0.25) {
            toast('The end time is beyond the uploaded recording.'); return;
        }
        if (row.musicDurationSeconds && start >= row.musicDurationSeconds) {
            toast('The start time is beyond the uploaded recording.'); return;
        }
        if (end - start > 600) { toast('Please choose an extract no longer than 10 minutes.'); return; }
        row.musicStartSeconds = start;
        row.musicEndSeconds = end;
        row.musicAnalyseBusy = true;
        renderModal();
        try {
            const { data, error } = await supabaseClient.functions.invoke('music-analysis', {
                body: {
                    storagePath: row.audioPath,
                    startSeconds: start,
                    endSeconds: end,
                    pieceTitle: String(row.musicPieceTitle || ''),
                    composer: String(row.musicComposer || ''),
                    sourceNotes: String(row.musicSourceNotes || ''),
                    questionHint: String(row.front || '').trim().slice(0, 300),
                    questionCount: 4
                }
            });
            if (error) throw error;
            if (data && data.error) throw new Error(data.error);
            const analysis = fcNormInfoSections(data && data.analysis);
            const questions = Array.isArray(data && data.questions) ? data.questions.map(question => ({
                question: String(question && (question.question || question.prompt) || '').trim(),
                acceptedAnswers: Array.isArray(question && question.acceptedAnswers)
                    ? question.acceptedAnswers.map(String).filter(Boolean) : [],
                markingNotes: String(question && question.markingNotes || '')
            })).filter(question => question.question) : [];
            if (!analysis.length) throw new Error('The audio analysis did not contain usable musical features. Try a shorter or clearer extract.');
            if (!questions.length) {
                questions.push({
                    question: String(row.front || 'Name two musical features heard in this extract.'),
                    acceptedAnswers: [],
                    markingNotes: 'Award credit for accurate features clearly audible in the selected passage.'
                });
            }
            row.musicAnalysis = analysis;
            row.musicSections = analysis;
            row.musicQuestions = questions;
            row.musicCaveats = Array.isArray(data && data.uncertainties) ? data.uncertainties.map(String).filter(Boolean) : [];
            row.text = fcInfoToText(analysis);
            row.front = questions[0].question;
            draft.isPrivate = true;
            toast('Extract analysed. ' + questions.length + ' question cards will be created when you save.');
        } catch (error) {
            toast(error.message || 'Could not analyse this extract.');
        } finally {
            row.musicAnalyseBusy = false;
            renderModal();
        }
    }

    function musicExpandedRows(rows) {
        const output = [];
        (rows || []).forEach(row => {
            if (row && row.type === 'music-extract' &&
                Array.isArray(row.musicQuestions) && row.musicQuestions.length > 1) {
                row.musicQuestions.forEach((question, qIndex) => {
                    const clone = Object.assign({}, row, {
                        id: qIndex === 0 ? row.id : undefined,
                        front: question.question,
                        musicQuestion: question,
                        musicQuestions: [question]
                    });
                    output.push(clone);
                });
            } else output.push(row);
        });
        return output;
    }

    const originalAddCards = addFlashcardsToDeck;
    addFlashcardsToDeck = function(subjectId, topic, cards) {
        const hasExtract = (cards || []).some(card => card && card.type === 'music-extract');
        if (hasExtract && flashcardCreateDraft) flashcardCreateDraft.isPrivate = true;
        const existing = hasExtract ? fcFindDeck(subjectId, topic) : null;
        if (existing) existing.isPrivate = true;
        const deck = originalAddCards.apply(this, arguments);
        if (deck && hasExtract) {
            deck.isPrivate = true;
            save();
        }
        return deck;
    };

    const originalManualSave = saveManualFlashcards;
    saveManualFlashcards = function() {
        const draft = flashcardCreateDraft;
        if (!draft) return originalManualSave.apply(this, arguments);
        const originalRows = draft.cards;
        const expanded = musicExpandedRows(originalRows);
        if (expanded.some(row => row && row.type === 'music-extract')) draft.isPrivate = true;
        draft.cards = expanded;
        try { return originalManualSave.apply(this, arguments); }
        finally { if (flashcardCreateDraft === draft) draft.cards = originalRows; }
    };

    const originalDeckSave = saveDeckEdits;
    saveDeckEdits = function() {
        const draft = flashcardCreateDraft;
        if (!draft || draft.mode !== 'deck-edit') return originalDeckSave.apply(this, arguments);
        const deck = flashcardDeck(draft.editing.deckId);
        const expanded = musicExpandedRows(draft.cards);
        const hasExtract = expanded.some(row => row && row.type === 'music-extract');
        if (deck && hasExtract) deck.isPrivate = true;
        const originalRows = draft.cards;
        draft.cards = expanded;
        try {
            const result = originalDeckSave.apply(this, arguments);
            if (deck && hasExtract) { deck.isPrivate = true; save(); }
            return result;
        } finally {
            if (flashcardCreateDraft === draft) draft.cards = originalRows;
        }
    };

    const originalEditSave = saveEditedFlashcard;
    saveEditedFlashcard = function() {
        const draft = flashcardCreateDraft;
        const deckId = draft && draft.editing && draft.editing.deckId;
        const isExtract = !!(draft && draft.cards && draft.cards[0] && draft.cards[0].type === 'music-extract');
        const deck = isExtract && deckId ? flashcardDeck(deckId) : null;
        if (deck) deck.isPrivate = true;
        const result = originalEditSave.apply(this, arguments);
        if (deck) { deck.isPrivate = true; save(); }
        return result;
    };

    function musicAudioUrl(path) {
        const cached = musicSignedUrls.get(path);
        if (cached && cached.expiresAt > Date.now() + 30000) return Promise.resolve(cached.url);
        return supabaseClient.storage.from(MUSIC_BUCKET).createSignedUrl(path, 3600).then(result => {
            if (result.error) throw result.error;
            const url = result.data && result.data.signedUrl;
            if (!url) throw new Error('Could not create a private audio link.');
            musicSignedUrls.set(path, { url, expiresAt: Date.now() + 3500000 });
            return url;
        });
    }

    function musicHydrateAudio() {
        document.querySelectorAll('audio[data-music-audio-path]').forEach(audio => {
            if (audio.dataset.musicBound !== '1') {
                audio.dataset.musicBound = '1';
                audio.addEventListener('click', event => event.stopPropagation());
                audio.addEventListener('timeupdate', () => {
                    const start = Math.max(0, musicNum(audio.dataset.musicStart, 0));
                    const end = Math.max(0, musicNum(audio.dataset.musicEnd, 0));
                    if (end > start && audio.currentTime >= end) {
                        audio.pause();
                        try { audio.currentTime = start; } catch (_) {}
                    }
                });
                audio.addEventListener('play', () => {
                    const start = Math.max(0, musicNum(audio.dataset.musicStart, 0));
                    const end = Math.max(0, musicNum(audio.dataset.musicEnd, 0));
                    if (audio.currentTime < start || (end > start && audio.currentTime >= end)) {
                        try { audio.currentTime = start; } catch (_) {}
                    }
                });
            }
            const path = audio.dataset.musicAudioPath;
            if (!path || audio.dataset.musicLoadedPath === path) return;
            audio.dataset.musicLoadedPath = path;
            const preview = musicPreviewUrls.get(path);
            const sourcePromise = preview ? Promise.resolve(preview) : musicAudioUrl(path);
            sourcePromise.then(url => {
                if (!audio.isConnected || audio.dataset.musicAudioPath !== path) return;
                audio.src = url;
                audio.load();
            }).catch(error => {
                console.warn('Music recording could not be loaded:', error);
                audio.dataset.musicLoadedPath = '';
            });
        });
    }

    if (typeof MutationObserver === 'function' && document.body) {
        const musicObserver = new MutationObserver(() => musicHydrateAudio());
        musicObserver.observe(document.body, { childList: true, subtree: true });
    }
    musicHydrateAudio();

    async function musicCheckAnswer() {
        const session = flashcardStudySession;
        const card = fcStructCard();
        if (!session || session.mode !== 'struct-test' || !card || !musicIsType(card.type) || session.aiBusy || session.checked) return;
        const input = document.getElementById('music-test-answer');
        const answer = String(input && input.value || '').trim();
        if (!answer) { toast('Write your answer first.'); return; }
        session.answers = session.answers || {};
        session.answers.music = answer;
        session.aiBusy = true;
        render();
        try {
            const system = 'You are an accurate, fair Irish Leaving Certificate Music examiner marking a free-text answer. ' +
                'The student may use different but musically correct terminology or phrasing from the model answer. Accept valid synonyms, equivalent descriptions and any other accurate audible evidence. ' +
                'Do not require an exact wording or an answer to appear verbatim in the accepted-answer list. Do not award credit for vague, unsupported or musically incorrect claims. ' +
                'For listening extracts, judge only features supported by the supplied analysis of the selected passage. For set works, judge the actual musical facts and relevant context. ' +
                'Award a score from 0 to 1: 1 means complete and correct, 0.5 means partly correct or missing important detail, 0 means substantially wrong or irrelevant. ' +
                'When the answer is ambiguous or the evidence is uncertain, be cautious and say so in feedback rather than inventing a correction. ' +
                'Return only compact JSON: {"score":0.0,"got":["..."],"missing":["..."],"feedback":"...","confidence":"high|medium|low"}.';
            const prompt = 'CARD TYPE: ' + (card.type === 'music-extract' ? 'Listening extract' : 'Set work') +
                '\nQUESTION: ' + card.front +
                '\nPIECE: ' + String(card.data.pieceTitle || '') +
                '\nCOMPOSER: ' + String(card.data.composer || '') +
                '\nEXPECTED ANSWERS: ' + JSON.stringify(card.data.acceptedAnswers || []) +
                '\nMARKING NOTES: ' + String(card.data.markingNotes || '') +
                '\nMODEL ANALYSIS:\n' + fcInfoToText(card.data.analysis || card.data.sections || []) +
                '\n\nSTUDENT ANSWER:\n' + answer;
            const result = await aiJsonOnce(system, [{ text: prompt }], undefined, 'quality');
            if (flashcardStudySession !== session || fcStructCard() !== card) return;
            let score = Math.max(0, Math.min(1, Number(result.score) || 0));
            const confidence = String(result.confidence || 'medium').toLowerCase();
            if (confidence === 'low') score = Math.min(score, 0.5);
            session.musicResult = {
                frac: score,
                got: Array.isArray(result.got) ? result.got.map(String).slice(0, 8) : [],
                missing: Array.isArray(result.missing) ? result.missing.map(String).slice(0, 8) : [],
                feedback: String(result.feedback || ''),
                confidence
            };
            session.checked = true;
            session.revealed = true;
            session.frac = score;
            fcStructRecord(card, score);
        } catch (error) {
            toast(error.message || 'The AI could not mark that answer. You can reveal the model answer and mark it yourself.');
        } finally {
            session.aiBusy = false;
            render();
        }
    }

    function renderMusicStructTest(sess, card, deck) {
        if (sess.index >= sess.queue.length) return null;
        const total = sess.queue.length;
        const result = sess.musicResult;
        const score = musicNum(sess.frac, 0);
        const pill = score >= 0.9 ? '<span class="pill good">Got it</span>' :
            score >= 0.5 ? '<span class="pill neutral">Partly</span>' : '<span class="pill bad">Missed</span>';
        const audio = card.type === 'music-extract' ? musicPlayerHtml(card.data, 'music-test-player') : '';
        const pieceMeta = [card.data.pieceTitle, card.data.composer].filter(Boolean).map(escape).join(' · ');
        const answer = escape((sess.answers && sess.answers.music) || '');
        const model = musicBuildBack(card.data, card.type === 'music-extract');
        let content = '<div class="fc-wrap narrow">' +
            fcTopbar('Music recall', escape(deck.topic), (sess.index + 1) / total * 100) +
            '<div class="fc-panel"><p class="small">Music ' + (card.type === 'music-extract' ? 'listening extract' : 'set-work') +
            ' · ' + (sess.index + 1) + ' / ' + total + '</p>' +
            (pieceMeta ? '<p class="music-meta">' + pieceMeta + '</p>' : '') +
            audio + '<h2 class="music-test-question">' + escape(card.front) + '</h2>';
        if (!sess.checked) {
            content += '<p class="muted">Answer in your own words. The AI accepts correct musical descriptions even when they are phrased differently from the model answer.</p>' +
                '<textarea id="music-test-answer" class="music-test-answer" placeholder="Write your answer from memory…">' + answer + '</textarea>' +
                '<div class="row music-test-actions"><button type="button" class="button primary" data-action="music-check-answer" ' +
                (sess.aiBusy ? 'disabled' : '') + '>' + (sess.aiBusy ? 'Checking…' : '🤖 Check with AI') + '</button>' +
                '<button type="button" class="button ghost" data-action="music-reveal-answer">Reveal model answer</button></div>';
        } else {
            content += '<div class="music-ai-result">' + pill + ' <strong>' + Math.round(score * 100) +
                '% — ' + (result ? 'AI mark' : 'Your mark') + '</strong>' +
                (result && result.feedback ? '<p>' + escape(result.feedback) + '</p>' : '') +
                (result && result.got && result.got.length ? '<p><strong>Correct points:</strong> ' + result.got.map(escape).join(' · ') + '</p>' : '') +
                (result && result.missing && result.missing.length ? '<p><strong>Missing / incorrect:</strong> ' + result.missing.map(escape).join(' · ') + '</p>' : '') +
                (result && result.confidence === 'low' ? '<p class="small">The AI was uncertain, so this score is capped at 50%. Check the model answer yourself.</p>' : '') +
                '</div><div class="music-model-answer"><strong>Model analysis</strong>' + model + '</div>' +
                '<button type="button" class="button primary" data-action="fc-struct-next">Next card ›</button>';
        }
        if (sess.revealed && !sess.checked) {
            content += '<div class="music-model-answer"><strong>Model analysis</strong>' + model + '</div>' +
                '<p class="small">Grade your answer:</p><div class="row music-test-actions">' +
                '<button type="button" class="button primary" data-action="music-self-grade" data-frac="1">Got it</button>' +
                '<button type="button" class="button" data-action="music-self-grade" data-frac="0.5">Partly</button>' +
                '<button type="button" class="button ghost danger" data-action="music-self-grade" data-frac="0">Missed</button></div>';
        }
        content += '<div class="row" style="justify-content:flex-end;margin-top:16px"><button type="button" class="button ghost" data-action="flashcard-exit-session">Exit</button></div></div></div>';
        return content;
    }

    const originalStructPrepare = fcStructPrepare;
    fcStructPrepare = function() {
        if (flashcardStudySession) delete flashcardStudySession.musicResult;
        return originalStructPrepare.apply(this, arguments);
    };

    const originalStructRenderer = renderStructTestSession;
    renderStructTestSession = function(sess) {
        const card = fcStructCard();
        const deck = sess && flashcardDeck(sess.deckId);
        if (sess && card && deck && musicIsType(card.type)) {
            const musicView = renderMusicStructTest(sess, card, deck);
            if (musicView) return musicView;
        }
        return originalStructRenderer.apply(this, arguments);
    };

    document.addEventListener('input', event => {
        const target = event.target;
        if (!target || !target.dataset) return;
        const index = Number(target.dataset.index ?? target.dataset.musicQuestionIndex);
        const draft = flashcardCreateDraft;
        const row = draft && draft.cards && draft.cards[index];
        if (target.dataset.action === 'flashcard-manual-text' && row && musicIsType(row.type)) {
            row.text = target.value;
            row.musicSections = null;
            row.musicAnalysis = null;
        }
        if (target.dataset.musicQuestionIndex != null && row && Array.isArray(row.musicQuestions)) {
            const questionIndex = Number(target.dataset.questionIndex);
            if (row.musicQuestions[questionIndex]) {
                row.musicQuestions[questionIndex].question = target.value;
                if (questionIndex === 0) row.front = target.value;
            }
        }
        if (target.dataset.musicField && row) {
            const field = target.dataset.musicField;
            if (field === 'composer') row.musicComposer = target.value;
            else if (field === 'pieceTitle') row.musicPieceTitle = target.value;
            else if (field === 'sourceNotes') row.musicSourceNotes = target.value;
            else if (field === 'start') row.musicStartSeconds = Math.max(0, musicNum(target.value, 0));
            else if (field === 'end') row.musicEndSeconds = Math.max(0, musicNum(target.value, 0));
        }
        if (row && musicIsType(row.type) && typeof fcScheduleDraftBackup === 'function') fcScheduleDraftBackup();
    }, true);

    document.addEventListener('change', async event => {
        const target = event.target;
        if (!target || !target.dataset) return;
        if (target.dataset.action === 'fc-draft-private' && !target.checked) {
            const draft = flashcardCreateDraft;
            if (draft && (draft.cards || []).some(row => row && row.type === 'music-extract')) {
                target.checked = true;
                draft.isPrivate = true;
                event.stopImmediatePropagation();
                toast('Decks containing private music recordings must stay private.');
                return;
            }
        }
        if (target.hasAttribute('data-music-upload')) {
            const file = target.files && target.files[0];
            if (file) await musicUploadAudio(target.dataset.index, file);
        }
        if (target.dataset.musicQuestionIndex != null && flashcardCreateDraft) {
            const row = flashcardCreateDraft.cards[Number(target.dataset.musicQuestionIndex)];
            const questionIndex = Number(target.dataset.questionIndex);
            if (row && Array.isArray(row.musicQuestions) && row.musicQuestions[questionIndex]) {
                row.musicQuestions[questionIndex].question = target.value;
                if (questionIndex === 0) row.front = target.value;
            }
        }
        if (target.dataset.musicField && flashcardCreateDraft) {
            const row = flashcardCreateDraft.cards[Number(target.dataset.index)];
            if (row) {
                const field = target.dataset.musicField;
                if (field === 'composer') row.musicComposer = target.value;
                else if (field === 'pieceTitle') row.musicPieceTitle = target.value;
                else if (field === 'sourceNotes') row.musicSourceNotes = target.value;
                else if (field === 'start') row.musicStartSeconds = Math.max(0, musicNum(target.value, 0));
                else if (field === 'end') row.musicEndSeconds = Math.max(0, musicNum(target.value, 0));
            }
        }
        if (typeof fcScheduleDraftBackup === 'function') {
            const row = flashcardCreateDraft && flashcardCreateDraft.cards[Number(target.dataset.index ?? target.dataset.musicQuestionIndex)];
            if (row && musicIsType(row.type)) fcScheduleDraftBackup();
        }
    }, true);

    document.addEventListener('click', event => {
        const button = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
        if (!button) return;
        const action = button.dataset.action;
        if (!action || !action.startsWith('music-')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const index = button.dataset.index;
        const row = flashcardCreateDraft && flashcardCreateDraft.cards && flashcardCreateDraft.cards[Number(index)];
        if (action === 'music-pick-audio') {
            const input = document.querySelector('input[data-music-upload][data-index="' + Number(index) + '"]');
            if (input) input.click();
        } else if (action === 'music-generate-set') {
            musicGenerateSetWork(index);
        } else if (action === 'music-analyse-extract') {
            musicAnalyseExtract(index);
        } else if (action === 'music-use-start' || action === 'music-use-end') {
            const editor = button.closest('.music-extract-editor');
            const audio = editor && editor.querySelector('audio');
            if (!row || !audio) { toast('Play the uploaded recording first.'); return; }
            const value = Math.max(0, musicNum(audio.currentTime, 0));
            if (action === 'music-use-start') row.musicStartSeconds = value;
            else row.musicEndSeconds = value;
            renderModal();
        } else if (action === 'music-check-answer') {
            musicCheckAnswer();
        } else if (action === 'music-reveal-answer') {
            const session = flashcardStudySession;
            if (session && session.mode === 'struct-test') { session.revealed = true; render(); }
        } else if (action === 'music-self-grade') {
            const session = flashcardStudySession, card = fcStructCard();
            if (session && card && musicIsType(card.type) && !session.checked) {
                const frac = Math.max(0, Math.min(1, musicNum(button.dataset.frac, 0)));
                session.checked = true;
                session.frac = frac;
                fcStructRecord(card, frac);
                render();
            }
        }
    }, true);

    console.info('Music flashcard types installed.');
})();