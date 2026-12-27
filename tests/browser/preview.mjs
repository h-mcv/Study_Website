import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import sites from '../../config/site-variants.json' with { type: 'json' };
import { referencePages } from '../../study-prep/pages.js';
import { releaseCatalogue,reactReferenceHtml,reactOpenKrillionHtml } from '../../scripts/react-release-seo.mjs';

const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'study-preview-test-'));
let browser;
const flashcardBackup = await fs.readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url));

async function checkFlashcards(page) {
  const file = page.getByLabel('Open study backup');
  await file.setInputFiles({ name: 'study-backup.json', mimeType: 'application/json', buffer: flashcardBackup });
  const deck = page.getByRole('button', { name: /Fixture Arithmetic/ });
  await deck.waitFor();
  await page.getByText('Skipped decks: 1', { exact: false }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Fixture Recovery/ }).count(), 0);
  const mixed=page.getByRole('region',{name:'Mixed deck practice'});
  await mixed.getByLabel('Practice scope').selectOption({label:'Mathematics'});
  await mixed.getByRole('button',{name:'Start mixed practice (3)',exact:true}).click();
  await page.getByRole('heading',{name:'Mathematics · mixed practice'}).waitFor();
  await page.getByText('Mathematics · Fixture Arithmetic',{exact:true}).waitFor();
  await page.getByRole('heading',{name:'Two plus two',exact:true}).waitFor();
  await page.getByLabel('Your answer').fill('Four');
  await page.getByRole('button',{name:'Reveal model answer'}).click();
  await page.getByRole('button',{name:'Got it',exact:true}).click();
  await page.getByRole('heading',{name:'Three plus three',exact:true}).waitFor();
  await page.getByRole('button',{name:'Back to decks',exact:true}).click();
  const search = page.getByRole('searchbox', { name: 'Search decks' });
  await search.fill('another subject');
  await page.getByText('No matching decks.').waitFor();
  await search.fill('mathematics');
  await deck.click();
  await page.getByText('Two plus two', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByText('Four', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Next card' }).click();
  await page.getByText('Three plus three', { exact: true }).waitFor();
  assert.equal(await page.getByText('Four', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Clear backup' }).click();
  assert.equal(await page.getByText('Three plus three', { exact: true }).count(), 0);
  await file.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await page.getByText(/could not be read as a StudyLC/).waitFor();
  assert.equal(await deck.count(), 0);
}

async function checkStudyWorkspace(page) {
  const backup = JSON.parse(flashcardBackup.toString());
  const deckId = 'structured-deck';
  const cards = [
    { id: 'list', type: 'list', secId: 'methods', subId: 'recall', front: 'List the materials',
      data: { items: ['Copper', 'Water'], ordered: false } },
    { id: 'timeline', type: 'timeline', secId: 'methods', subId: 'recall', front: 'Order the trials',
      data: { events: [{ when: 'Day one', label: 'Measure' }, { when: 'Day two', label: 'Record' }] } },
    { id: 'info', type: 'info', secId: 'methods', front: 'Review notes',
      data: { sections: [{ heading: 'Measurements', points: [{ text: 'Keep units', subs: ['Use grams'] }] }] } },
    { id: 'graph', type: 'graph', secId: 'diagram', front: 'Draw the axes',
      data: { board: { shapes: [
        { t: 'line', x1: 20, y1: 100, x2: 90, y2: 100, sw: 6 },
        { t: 'image', src: 'https://untrusted.example.test/pixel.png', x: 10, y: 10, w: 20, h: 20 }
      ] }, notes: 'Label both axes' } }
  ];
  const ref = [{ deckId, cardId: 'list' }];
  backup.flashcardDecks.push({
    id: deckId, topic: 'Practical skills', keepOrder: true, cards,
    sections: [{ id: 'methods', name: 'Methods', subs: [{ id: 'recall', name: 'Recall' }] }, { id: 'diagram', name: 'Drawing' }],
    aiQuiz: { questions: [
      { id: 'prior', type: 'mcq', question: 'Choose the metal', answer: 'Copper', choices: ['Water', 'Copper'], sourceRefs: ref, dueAt: 1 },
      { id: 'pending', type: 'short', question: 'Name a material', answer: 'Copper or water', sourceRefs: ref }
    ] }
  });
  backup.flashcardLearning = { reviewHistory:[{id:'evidence-1',questionId:'prior',sessionId:'old-session',sourceRefs:ref,at:1,score:.5},{id:'evidence-2',questionId:'prior',sessionId:'old-session',sourceRefs:ref,at:2,score:1}], savedSessions: [{
    id: 'session', scopeLabel: 'Lab review', status: 'paused', scopeDeckIds: [deckId],
    queueIds: ['prior', 'pending'], retryQueueIds: ['prior'], index: 1, pendingAnswer: 'Copper'
  }] };
  backup.events = [
    { id: 'overnight', name: 'Sleep', type: 'sleep', slots: [{ days: [6], start: '22:30', end: '07:00' }] },
    { id: 'study', name: 'Study hall', type: 'study', studyKind: 'supervised', slots: [{ days: [0], start: '17:00', end: '18:00' }] },
    { id: 'once', name: 'One-off class', type: 'class', date: '2026-12-07', slots: [{ days: [0], start: '12:00', end: '13:00' }] }
  ];
  backup.tasks = [
    { id: 'task', title: 'Finish the problem set', type: 'homework', minutes: 25, due: '2000-12-01', subjectId: 'fixture-maths' },
    { id: 'done', title: 'Read the chapter', type: 'homework', done: true }
  ];
  const bytes = Buffer.from(JSON.stringify(backup));
  await page.getByLabel('Open study backup').setInputFiles({ name: 'workspace.json', mimeType: 'application/json', buffer: bytes });
  const evidence=page.getByRole('region',{name:'Saved review overview'});
  await evidence.getByText('1 recorded question/session pairs linked to currently readable cards.',{exact:false}).waitFor();
  await evidence.getByRole('checkbox',{name:'Show only decks with known due questions'}).check();
  assert.equal(await page.getByRole('button',{name:/Fixture Arithmetic/}).count(),0);
  await evidence.getByRole('checkbox',{name:'Show only decks with known due questions'}).uncheck();
  await page.getByRole('button',{name:/Fixture Arithmetic/}).waitFor();
  await page.getByRole('button', { name: 'Practical skills' }).click();
  const section = page.getByLabel('Study section');
  await section.selectOption({ label: 'Methods' });
  await page.getByText('Card 1 of 3', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Next card' }).click();
  await page.getByRole('button', { name: 'Next card' }).click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByText('Use grams').waitFor();
  await section.selectOption({ label: 'Drawing' });
  await page.getByRole('button', { name: 'Show answer' }).click();
  const drawing = page.getByRole('img', { name: 'Saved drawing' });
  assert.ok(await drawing.evaluate(canvas => canvas.getContext('2d').getImageData(30, 100, 1, 1).data[3] > 0));
  await page.getByText('Label both axes').waitFor();
  await page.getByRole('button', { name: 'Start card-type test' }).click();
  await page.getByRole('group', { name: 'Your answer drawing' }).getByRole('button', { name: 'Add axes' }).click();
  await page.getByLabel('Explain your diagram').fill('Both axes should be labelled.');
  await page.getByRole('button', { name: 'Reveal model answer' }).click();
  await page.getByRole('heading', { name: 'Your diagram' }).waitFor();
  await page.getByText('Label both axes').waitFor();
  await page.getByRole('button', { name: 'Got it', exact: true }).click();
  await page.getByRole('button', { name: 'Back to deck' }).click();

  await section.selectOption({ label: 'Methods › Recall' });
  await page.getByRole('button', { name: 'Start card-type test' }).click();
  await page.getByLabel('Item 1').fill('water');
  await page.getByLabel('Item 2').fill('Coppr');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByText('100% correct', { exact: true }).filter({ visible: true }).waitFor();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByText('0% correct', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'See results' }).click();
  await page.getByRole('button', { name: 'Retry missed cards' }).click();
  await page.getByRole('button', { name: 'Move Measure up' }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByText('100% correct', { exact: true }).filter({ visible: true }).waitFor();

  const sections = page.getByRole('navigation', { name: 'Backup sections' });
  await sections.getByRole('button', { name: 'Saved study sessions' }).click();
  await page.getByRole('button', { name: 'Open Lab review' }).click();
  assert.equal(await page.getByLabel('Saved answer').inputValue(), 'Copper');
  await page.getByRole('button', { name: 'Practise saved questions' }).click();
  await page.getByText('Question 2 of 2').waitFor();
  assert.equal(await page.getByLabel('Your answer').inputValue(), 'Copper');
  await page.getByRole('button', { name: 'Compare with model answer' }).click();
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByRole('button', { name: 'Water', exact: true }).click();
  await page.getByText('0% correct', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Retry missed questions' }).click();
  await page.getByRole('button', { name: 'Copper', exact: true }).click();
  await page.getByText('100% correct', { exact: true }).filter({ visible: true }).waitFor();

  await sections.getByRole('button', { name: 'Planner', exact: true }).click();
  const views = page.getByRole('navigation', { name: 'Planner views' });
  assert.equal(await page.getByRole('button', { name: 'Add event' }).count(), 0);
  await page.clock.setFixedTime(new Date('2027-01-04T08:00:00Z'));
  await views.getByRole('button',{name:'Recommended study',exact:true}).click();
  const daily=page.getByRole('region',{name:'Daily study recommendations'});
  await daily.getByText('1 playable due questions as of the loaded snapshot.',{exact:false}).waitFor();
  await daily.getByRole('checkbox',{name:'Include optional due flashcard revision'}).uncheck();
  await daily.getByRole('checkbox',{name:'Include optional due flashcard revision'}).check();

  await views.getByRole('button', { name: 'Timetable', exact: true }).click();
  await page.getByLabel('Timetable day').selectOption({ label: 'Monday' });
  const monday = page.getByRole('region', { name: 'Monday', exact: true });
  await monday.getByText('00:00–07:00').waitFor();
  await monday.getByText('Supervised study', { exact: true }).waitFor();
  assert.equal(await monday.getByText('One-off class').count(), 0);
  await views.getByRole('button', { name: 'Tasks and study plan' }).click();
  await page.getByLabel('Time available today (minutes)').fill('15');
  await page.getByRole('button', { name: 'Build study plan' }).click();
  await page.getByText('Finish the problem set · 15 min', { exact: true }).waitFor();
  await page.getByLabel('Show tasks').selectOption('done');
  await page.getByText('Read the chapter', { exact: true }).waitFor();
  await sections.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await page.getByText('100% correct', { exact: true }).filter({ visible: true }).waitFor();
  await page.getByRole('button', { name: 'Clear backup' }).click();
  assert.equal(await sections.count(), 0);
}

async function checkLocalPlanner(page, origin) {
  await page.clock.setFixedTime(new Date('2027-01-04T08:00:00Z'));
  const panel = page.getByRole('region', { name: 'Local study planner' });
  await panel.getByRole('button', { name: 'Open local planner' }).click();
  const nav = panel.getByRole('navigation', { name: 'Planner views' });
  const settings = nav.getByRole('button', { name: 'Planner settings' });
  const calendar = nav.getByRole('button', { name: 'Calendar', exact: true });
  const saved = panel.getByRole('status').filter({ hasText: 'Saved on this device.' });
  await settings.click();
  await panel.getByLabel('Subject name').fill('Mathematics');
  await panel.getByRole('button', { name: 'Add subject' }).click();
  await saved.waitFor();
  await panel.getByLabel('Term start').fill('2027-01-01');
  await panel.getByLabel('Term end').fill('2027-01-31');
  await panel.getByRole('button', { name: 'Save term dates' }).click();
  await saved.waitFor();
  await panel.getByRole('button', { name: 'Add holiday or day off' }).click();
  await panel.getByLabel('Holiday name').fill('School closure');
  await panel.getByLabel('Holiday start').fill('2027-01-05');
  await panel.getByLabel('Holiday end').fill('2027-01-05');
  await panel.getByRole('combobox', { name: /Pause/ }).selectOption('dayoff');
  await panel.getByRole('button', { name: 'Save dates away' }).click();
  await saved.waitFor();
  await calendar.click();
  const date = panel.getByLabel('Planner date');
  await date.fill('2027-01-04');
  await panel.getByRole('button', { name: 'Add event' }).click();
  await panel.getByLabel('Name', { exact: true }).fill('Maths class');
  await panel.getByLabel('Event type').selectOption('class');
  await panel.getByRole('combobox', { name: /^Subject/ }).selectOption({ label: 'Mathematics' });
  await panel.getByLabel('Repeat weekly').check();
  await panel.getByLabel('Tuesday', { exact: true }).check();
  await panel.getByRole('button', { name: 'Save event' }).click();
  await panel.getByText('Maths class', { exact: true }).waitFor();
  await panel.getByRole('button', { name: 'Skip Maths class' }).click();
  await panel.getByRole('button', { name: 'Restore Maths class' }).waitFor();
  await panel.getByRole('button', { name: 'Restore Maths class' }).click();
  await panel.getByRole('button', { name: 'Skip Maths class' }).waitFor();
  await panel.getByRole('button',{name:'Add reminder for Maths class',exact:true}).click();
  await panel.getByLabel('Reminder text',{exact:true}).fill('Bring calculator');
  await panel.getByLabel('Important reminder',{exact:true}).check();
  await panel.getByRole('button',{name:'Save reminder',exact:true}).click();
  await panel.getByText('Important · Bring calculator',{exact:true}).waitFor();
  await panel.getByRole('button',{name:'Dismiss Bring calculator',exact:true}).click();
  await panel.getByText('Important · Bring calculator',{exact:true}).waitFor({state:'detached'});
  await date.fill('2027-01-05');
  await panel.getByText('School closure · Day off').waitFor();
  assert.equal(await panel.getByText('Maths class', { exact: true }).count(), 0);
  await date.fill('2027-02-01');
  await panel.getByText('No timetable events.').waitFor();
  assert.equal(await panel.getByText('Maths class', { exact: true }).count(), 0);
  await nav.getByRole('button', { name: 'Timetable', exact: true }).click();
  await panel.getByLabel('Timetable day').selectOption({ label: 'Tuesday' });
  await panel.getByText('Maths class', { exact: true }).waitFor();

  await nav.getByRole('button', { name: 'Tasks and study plan' }).click();
  await panel.getByRole('button', { name: 'Add task' }).click();
  await panel.getByLabel('Task name').fill('Algebra worksheet');
  await panel.getByRole('combobox',{name:/^Subject/}).selectOption({label:'Mathematics'});
  await panel.getByLabel('Due date').fill('2027-01-04');
  await panel.getByRole('button', { name: 'Save task' }).click();
  await nav.getByRole('button',{name:'Recommended study',exact:true}).click();
  await panel.getByLabel('Session time including breaks (minutes)',{exact:true}).fill('20');
  await panel.getByRole('button',{name:'Recommend study session',exact:true}).click();
  const recommendation=panel.getByRole('region',{name:'Recommended session'});
  await recommendation.getByText('Algebra worksheet',{exact:true}).waitFor();
  await recommendation.getByText('20 study minutes · 0 break minutes · 0 unused minutes',{exact:true}).waitFor();
  await recommendation.getByRole('button',{name:'Review tasks',exact:true}).click();
  await panel.getByLabel('Time available today (minutes)').fill('15');
  await panel.getByRole('button', { name: 'Build study plan' }).click();
  await panel.getByRole('button', { name: 'Schedule at 08:00' }).click();
  await panel.getByText('No more blocks fit the selected time.').waitFor();
  await calendar.click();
  await panel.getByText('08:00–08:15').waitFor();
  await panel.getByText('Algebra worksheet', { exact: true }).first().waitFor();
  await nav.getByRole('button', { name: 'Tasks and study plan' }).click();
  await panel.getByRole('button', { name: 'Complete Algebra worksheet' }).click();
  await panel.getByLabel('Show tasks').selectOption('done');
  await panel.getByText('Algebra worksheet').waitFor();
  await calendar.click();
  await panel.getByText('Bring in: Algebra worksheet',{exact:true}).waitFor();
  await panel.getByRole('button',{name:'Dismiss Bring in: Algebra worksheet',exact:true}).click();
  await panel.getByText('Bring in: Algebra worksheet',{exact:true}).waitFor({state:'detached'});

  await nav.getByRole('button', { name: 'Exams', exact: true }).click();
  await panel.getByRole('button', { name: 'Add exam sitting' }).click();
  await panel.getByLabel('Exam name').fill('Mock exam');
  await panel.getByRole('combobox', { name: /^Subject/ }).selectOption({ label: 'Mathematics' });
  await panel.getByLabel('Exam date').fill('2027-06-03');
  await panel.getByRole('button', { name: 'Save exam sitting' }).click();
  await panel.getByText('Mathematics · Mock exam').waitFor();
  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download exam calendar' }).click();
  assert.match(await fs.readFile(await (await download).path(), 'utf8'), /DTSTART:20270603T083000Z/);
  await panel.getByRole('button',{name:'Edit exam period Mock exam',exact:true}).click();
  await panel.getByLabel('Period name',{exact:true}).fill('June mocks');
  await panel.getByLabel('Period end',{exact:true}).fill('2027-06-10');
  await panel.getByRole('button',{name:'Save exam period',exact:true}).click();
  await panel.getByText('Mathematics · June mocks',{exact:true}).waitFor();
  await panel.getByRole('button',{name:'Edit sitting Mathematics · June mocks',exact:true}).click();
  await panel.getByLabel('Exam date',{exact:true}).fill('2027-06-04');
  await panel.getByRole('button',{name:'Save exam sitting',exact:true}).click();
  await panel.getByRole('button',{name:'Add sitting to June mocks',exact:true}).waitFor();
  await panel.getByRole('button',{name:'Add sitting to June mocks',exact:true}).click();
  await panel.getByRole('combobox',{name:/^Subject/}).selectOption({label:'Mathematics'});
  await panel.getByLabel('Exam date',{exact:true}).fill('2027-06-07');
  await panel.getByRole('button',{name:'Save exam sitting',exact:true}).click();
  await panel.getByText(/2 sittings/).waitFor();
  await nav.getByRole('button',{name:'Printable timetable',exact:true}).click();
  await panel.getByLabel('Week starting Monday',{exact:true}).fill('2027-06-07');
  await panel.getByRole('button',{name:'Build timetable',exact:true}).click();
  await panel.getByRole('table',{name:'Weekly target coverage (minutes)'}).waitFor();


  const peer = await page.context().newPage();
  try {
    peer.setDefaultTimeout(5000);
    await peer.goto(origin + '/');
    const peerPlanner = peer.getByRole('region', { name: 'Local study planner' });
    await peerPlanner.getByRole('button', { name: 'Open local planner' }).click();
    await peerPlanner.getByRole('button', { name: 'Planner settings' }).click();
    await settings.click();
    await panel.getByLabel('Subject name').fill('French');
    await panel.getByRole('button', { name: 'Add subject' }).click();
    await panel.getByText('French', { exact: true }).waitFor();
    await peerPlanner.getByLabel('Subject name').fill('History');
    await peerPlanner.getByRole('button', { name: 'Add subject' }).click();
    await peerPlanner.getByText(/changed in another tab/).waitFor();
    await peerPlanner.getByRole('button', { name: 'Reload planner' }).click();
    await peerPlanner.getByText('French', { exact: true }).waitFor();
    assert.equal(await peerPlanner.getByText('History', { exact: true }).count(), 0);
  } finally {
    await peer.close();
  }
  await panel.getByRole('button',{name:'Edit subject French',exact:true}).click();
  const form=panel.getByRole('heading',{name:'Edit French',exact:true}).locator('..');
  assert.equal(await form.getByLabel('Curriculum subject').inputValue(),'french');
  await form.getByLabel('Exam level').selectOption('H');
  await form.getByLabel('Weekly target (minutes)').fill('180');
  await form.getByRole('button',{name:'Save subject details'}).click();
  await form.waitFor({state:'detached'});
  await panel.getByRole('button',{name:'Edit subject French',exact:true}).click();
  assert.equal(await form.getByLabel('Exam level').inputValue(),'H');
  assert.equal(await form.getByLabel('Weekly target (minutes)').inputValue(),'180');
  await form.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.reload();
  await panel.getByRole('button', { name: 'Open local planner' }).click();
  await nav.getByRole('button', { name: 'Tasks and study plan' }).click();
  await panel.getByLabel('Show tasks').selectOption('done');
  await panel.getByText('Algebra worksheet').waitFor();
  await panel.getByRole('button',{name:'Add task',exact:true}).click();
  await panel.getByLabel('Task name').fill('Temporary task');
  await panel.getByLabel('Due date').fill('2027-01-04');
  await panel.getByRole('button',{name:'Save task',exact:true}).click();
  await panel.getByLabel('Show tasks').selectOption('all');
  const deleteTask=panel.getByRole('button',{name:'Delete task Temporary task',exact:true});
  page.once('dialog',d=>d.dismiss());await deleteTask.click();
  await deleteTask.waitFor();
  page.once('dialog',d=>d.accept());await deleteTask.click();
  await deleteTask.waitFor({state:'detached'});
  await settings.click();
  const deleteHoliday=panel.getByRole('button',{name:'Delete dates away School closure',exact:true});
  page.once('dialog',d=>d.accept());await deleteHoliday.click();
  await deleteHoliday.waitFor({state:'detached'});
  await calendar.click();
  await panel.getByLabel('Planner date').fill('2027-01-05');
  await panel.getByText('Maths class',{exact:true}).waitFor();
  const deleteSeries=panel.getByRole('button',{name:'Delete series Maths class',exact:true});
  page.once('dialog',d=>d.dismiss());await deleteSeries.click();await deleteSeries.waitFor();
  page.once('dialog',d=>d.accept());await deleteSeries.click();
  await deleteSeries.waitFor({state:'detached'});
}

async function checkCopyToEmptyPlanner(page) {
  const backup = {
    settings: { theme: 'dark', termStart: '2027-01-01', termEnd: '2027-01-31' },
    tasks: [{ id: 'existing-id', title: 'Imported project', due: '2027-01-04', type: 'project', minutes: 45 }],
    flashcardDecks: [{ id: 'private-deck', title: 'Keep in the open file' }]
  };
  await page.getByLabel('Open study backup').setInputFiles({
    name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))
  });
  await page.getByRole('navigation', { name: 'Backup sections' }).getByRole('button', { name: 'Planner' }).click();
  const copy = page.getByRole('button', { name: 'Copy to local planner' });
  await copy.click();
  await page.getByText('Copied to the local planner.').waitFor();
  await copy.click();
  await page.getByText('The local planner already contains saved data.').waitFor();
  await page.getByRole('button', { name: 'Clear backup' }).click();
  const panel = page.getByRole('region', { name: 'Local study planner' });
  await panel.getByRole('button', { name: 'Tasks and study plan' }).click();
  await panel.getByRole('button', { name: 'Edit Imported project' }).click();
  await panel.getByLabel('Task name').fill('Edited project');
  await panel.getByRole('button', { name: 'Save task' }).click();
  await panel.getByText('Edited project', { exact: true }).waitFor();
}

async function checkMatrix(page, site, origin) {
  await page.getByRole('link', { name: 'Matrix calculator' }).click();
  assert.equal(new URL(page.url()).pathname, '/tools/matrix-calculator');
  assert.equal(await page.title(), `Matrix calculator | ${site.brand} Preview`);
  const calculate = page.getByRole('button', { name: 'Calculate' });
  await calculate.click();
  const cells = page.getByRole('cell');
  assert.deepEqual(await cells.allTextContents(), ['4', '4', '10', '8']);
  const operation = page.getByLabel('Operation');
  await operation.selectOption('determinant');
  assert.equal(await page.getByLabel('Matrix B').isVisible(), false);
  await calculate.click();
  assert.deepEqual(await cells.allTextContents(), ['-2']);
  await operation.selectOption('inverse');
  await page.getByLabel('Matrix A').fill('1 2\n2 4');
  await calculate.click();
  await page.getByText('This matrix is singular.').waitFor();
  assert.equal(await cells.count(), 0);
  assert.equal((await page.goto(origin + '/tools/matrix-calculator')).status(), 200);
  await page.getByRole('heading', { name: 'Matrix calculator' }).waitFor();
}

async function checkMatrixExtensions(page,site,origin){
 await page.goto(origin+'/tools/matrix-calculator');
 await page.getByLabel('Operation',{exact:true}).selectOption('scalar');
 await page.getByLabel('Scalar',{exact:true}).fill('-2');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 const scalar=page.getByRole('table',{name:'Scalar multiplication result'});
 await scalar.waitFor();
 assert.deepEqual(await scalar.getByRole('cell').allTextContents(),['-2','-4','-6','-8']);
 await page.getByLabel('Operation',{exact:true}).selectOption('solve');
 await page.getByLabel('Matrix A',{exact:true}).fill('2 1\\n1 3'.replaceAll('\\n','\n'));
 await page.getByLabel('Matrix B',{exact:true}).fill('5\\n5'.replaceAll('\\n','\n'));
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 const solve=page.getByRole('table',{name:'Solve A × X = B result'});
 await solve.waitFor();
 assert.deepEqual(await solve.getByRole('cell').allTextContents(),['2','1']);
 await page.getByLabel('Matrix A',{exact:true}).fill('1 2\\n2 4'.replaceAll('\\n','\n'));
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.getByText('This matrix is singular.',{exact:true}).waitFor();
}

async function checkGraph(page, site, origin) {
  const response = await page.goto(origin + '/tools/graph-plotter');
  assert.equal(response.status(), 200);
  assert.equal(await page.title(), `Graph plotter | ${site.brand} Preview`);
  await page.getByRole('button', { name: 'Plot function' }).click();
  await page.getByRole('table', { name: 'Sample values' }).waitFor();
  assert.deepEqual(await page.getByRole('row').nth(3).getByRole('cell').allTextContents(), ['0', '2']);
  const graph = page.getByRole('img', { name: 'Graph of f(x)' });
  assert.ok(await graph.evaluate(canvas => canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255));
  await page.getByRole('button',{name:'Add function'}).click();
  await page.getByLabel('Function g(x)',{exact:true}).fill('2x');
  await page.getByLabel('Domain lower bound g(x)',{exact:true}).fill('0');
  await page.getByRole('button',{name:'Plot function'}).click();
  assert.equal(await page.getByRole('table',{name:'Sample values'}).getByRole('columnheader').count(),3);
  await page.getByLabel('Inspect x-coordinate').fill('-1');
  await page.getByRole('button',{name:'Inspect coordinate'}).click();
  const coordinates=page.getByRole('table',{name:'Coordinate at x = -1'});
  assert.deepEqual(await coordinates.getByRole('cell').allTextContents(),['6','undefined']);
  await page.getByRole('button',{name:'Zoom in'}).click();
  const minimumX=page.getByLabel('Minimum x',{exact:true});
  await page.waitForFunction(input=>input.value==='-2.5',await minimumX.elementHandle());
  const firstSample=page.getByRole('table',{name:'Sample values'}).getByRole('row').nth(1).getByRole('cell').first();
  assert.equal(await firstSample.textContent(),'-2.5');
  assert.equal(await minimumX.inputValue(),'-2.5');
  await page.getByRole('button',{name:'Reset axes'}).click();
  await page.getByLabel('Minimum x').fill('6');
  await page.getByRole('button', { name: 'Plot function' }).click();
  await page.getByText(/Use increasing x and y bounds within ±100 million/).waitFor();
  assert.equal(await graph.count(), 0);
}

async function checkAdditionalCalculators(page, site, origin) {
  assert.equal((await page.goto(origin + '/tools/probability-distribution')).status(), 200);
  assert.equal(await page.title(), `Probability distribution calculator | ${site.brand} Preview`);
  const calculate = page.getByRole('button', { name: 'Calculate probability' });
  await calculate.click();
  await page.getByRole('cell', { name: '0.26682793' }).waitFor();
  await page.getByLabel('Outcome (k)').fill('11');
  await calculate.click();
  await page.getByText('Use 0 ≤ k ≤ n ≤ 1000 and a probability between 0 and 1.').waitFor();
  await page.getByLabel('Distribution').selectOption('poisson');
  assert.equal(await page.getByLabel('Number of trials (n)').count(), 0);
  await page.getByLabel('Mean (λ)').fill('0');
  await page.getByLabel('Outcome (k)').fill('0');
  await calculate.click();
  const table = page.getByRole('table', { name: 'Poisson probability' });
  assert.deepEqual(await table.getByRole('cell').allTextContents(), ['1', '1', '0', '0']);

  await page.getByLabel('Distribution').selectOption('normal');
  await calculate.click();
  await page.getByRole('heading',{name:'P(-1 ≤ X ≤ 1)',exact:true}).waitFor();
  assert.ok(Math.abs(Number(await page.locator('.sl-metric').textContent())-.68268949)<1e-6);
  await page.getByLabel('Probability event').selectOption('below');
  await page.getByLabel('Upper bound',{exact:true}).fill('0');
  await calculate.click();
  assert.equal(await page.locator('.sl-metric').textContent(),'0.5');
  await page.getByLabel('Distribution').selectOption('binomial');
  await page.getByLabel('Calculate an inclusive range').check();
  await calculate.click();
  await page.getByRole('rowheader',{name:'Inclusive range probability'}).waitFor();
  await page.getByRole('link', { name: 'Chemical equation balancer' }).click();
  assert.equal(new URL(page.url()).pathname, '/tools/chemical-equation-balancer');
  assert.equal(await page.title(), `Chemical equation balancer | ${site.brand} Preview`);
  const balance = page.getByRole('button', { name: 'Balance equation' });
  await balance.click();
  await page.getByText('4Fe + 3O2 → 2Fe2O3', { exact: true }).waitFor();
  await page.getByLabel('Unbalanced equation').fill('Xx + O2 -> XxO');
  await balance.click();
  await page.getByText(/Unrecognised element/).waitFor();
}

async function checkCalculus(page, site, origin) {
  assert.equal((await page.goto(origin + '/tools/differentiation-calculator')).status(), 200);
  assert.equal(await page.title(), `Differentiation calculator | ${site.brand} Preview`);
  await page.getByRole('button', { name: 'Differentiate', exact: true }).click();
  await page.getByText('6x − 2', { exact: true }).waitFor();
  await page.getByLabel('Evaluate derivative and tangent at a point').check();
  await page.getByRole('button', { name: 'Differentiate', exact: true }).click();
  await page.getByText('Slope: 10', { exact: true }).waitFor();
  await page.getByLabel('Polynomial in x').fill('sin(x)');
  await page.getByRole('button', { name: 'Differentiate', exact: true }).click();
  await page.getByText(/Use polynomial terms/).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Derivative', exact: true }).count(), 0);

  await page.getByRole('link', { name: 'Integration calculator' }).click();
  assert.equal(new URL(page.url()).pathname, '/tools/integration-calculator');
  assert.equal(await page.title(), `Integration calculator | ${site.brand} Preview`);
  await page.getByRole('button', { name: 'Integrate', exact: true }).click();
  await page.getByText('x^3 − x^2 + 5x + C', { exact: true }).waitFor();
  await page.getByLabel('Calculate a definite integral').check();
  await page.getByRole('button', { name: 'Integrate', exact: true }).click();
  await page.getByText('Signed integral: 14', { exact: true }).waitFor();
  await page.getByLabel('Lower bound').fill('2');
  await page.getByLabel('Upper bound').fill('0');
  await page.getByRole('button', { name: 'Integrate', exact: true }).click();
  await page.getByText('Signed integral: −14'.replace('−', '-'), { exact: true }).waitFor();
}

async function checkFocusTimer(context, origin) {
  const page = await context.newPage();
  try {
    await page.clock.install({time:new Date('2027-01-04T10:00:00Z')});
    await page.goto(origin);
    const planner=page.getByRole('region',{name:'Local study planner'});
    await planner.getByRole('button',{name:'Open local planner'}).click();
    const nav=planner.getByRole('navigation',{name:'Planner views'});
    await nav.getByRole('button',{name:'Focus timer',exact:true}).click();
    const timer=planner.getByRole('region',{name:'Focus session'});
    await timer.getByLabel('Focus minutes').fill('1');
    await timer.getByLabel('Break minutes').fill('1');
    await timer.getByRole('button',{name:'Start focus'}).click();
    await page.clock.fastForward(10000);
    await timer.getByRole('button',{name:'Pause timer'}).click();
    const remaining=await timer.getByRole('timer').textContent();
    await page.clock.fastForward(20000);
    assert.equal(await timer.getByRole('timer').textContent(),remaining);
    await timer.getByRole('button',{name:'Resume timer'}).click();
    await nav.getByRole('button',{name:'Overview',exact:true}).click();
    await page.clock.fastForward(60000);
    await nav.getByRole('button',{name:'Focus timer',exact:true}).click();
    await timer.getByText('Focus interval complete.',{exact:true}).waitFor();
    await timer.getByText(/Completed focus intervals: 1/).waitFor();
    await timer.getByRole('button',{name:'Prepare break'}).click();
    await timer.getByRole('button',{name:'Start break'}).click();
    await page.clock.fastForward(60000);
    await timer.getByText('Break interval complete.',{exact:true}).waitFor();
    await timer.getByText(/Completed focus intervals: 1/).waitFor();
  } finally { await page.close(); }
}

async function checkCountdown(context,site,origin) {
  const page=await context.newPage();
  try{
    await page.clock.install({time:new Date('2027-06-01T23:30:00Z')});
    assert.equal((await page.goto(origin+'/tools/exam-countdown')).status(),200);
    assert.equal(await page.title(),`Exam countdown | ${site.brand} Preview`);
    await page.getByLabel('Exam or subject name').fill('Mock maths');
    await page.getByLabel('Exam date',{exact:true}).fill('2027-06-16');
    await page.getByRole('button',{name:'Calculate countdown'}).click();
    await page.getByText('14 days remaining',{exact:true}).waitFor();
    await page.getByRole('heading',{name:'Optional revision milestones'}).waitFor();
    await page.getByLabel('Show optional revision milestones').uncheck();
    assert.equal(await page.getByRole('heading',{name:'Optional revision milestones'}).count(),0);
    await page.getByLabel('Exam date',{exact:true}).fill('2027-06-02');
    await page.getByRole('button',{name:'Calculate countdown'}).click();
    await page.getByText('Today',{exact:true}).waitFor();
    await page.getByLabel('Exam date',{exact:true}).fill('2027-06-01');
    await page.getByRole('button',{name:'Calculate countdown'}).click();
    await page.getByText('Date has passed',{exact:true}).waitFor();
  }finally{await page.close();}
}

async function checkExamPractice(context,site,origin) {
  const page=await context.newPage();
  try{
    await page.clock.install({time:new Date('2027-01-04T10:00:00Z')});
    assert.equal((await page.goto(origin+'/tools/exam-time-allocation')).status(),200);
    assert.equal(await page.title(),`Examination time allocation calculator | ${site.brand} Preview`);
    await page.getByRole('button',{name:'Allocate time'}).click();
    const table=page.getByRole('table',{name:'Question time allocations'});
    await table.waitFor();
    assert.equal(await table.getByRole('row').count(),4);
    await page.getByLabel('Question 2 is optional').check();
    await page.getByLabel('Question 3 is optional').check();
    await page.getByLabel('Choose question 2').check();
    await page.getByRole('button',{name:'Allocate time'}).click();
    assert.equal(await table.getByRole('row').count(),3);
    await page.getByRole('button',{name:'Open sample practice'}).click();
    await page.getByLabel('Practice time (minutes)').fill('1');
    await page.getByLabel('Maximum questions').fill('1');
    await page.getByRole('button',{name:'Start sample practice'}).click();
    const practice=page.getByRole('region',{name:'Sample exam session'});
    await practice.getByLabel('Your working and answer').fill('My working');
    await practice.getByLabel('Flag for review').check();
    await practice.getByRole('button',{name:'Pause practice'}).click();
    const remaining=await practice.getByRole('timer').textContent();
    await page.clock.fastForward(30000);
    assert.equal(await practice.getByRole('timer').textContent(),remaining);
    await practice.getByRole('button',{name:'Resume practice'}).click();
    await page.clock.fastForward(60000);
    await practice.getByText(/Time is up/).waitFor();
    assert.equal(await practice.getByLabel('Your working and answer').inputValue(),'My working');
    await practice.getByLabel('Your working and answer').fill('Finished after expiry');
    await practice.getByRole('button',{name:'Finish practice'}).click();
    await practice.getByRole('button',{name:'Confirm submission'}).click();
    await practice.getByRole('heading',{name:'Worked answer'}).waitFor();
    await practice.getByText(/edited after time expired/).waitFor();
    assert.equal(await practice.getByLabel('Your working and answer').isEditable(),false);
  }finally{await page.close();}
}

async function checkConjugation(page,site,origin){
  assert.equal((await page.goto(origin+'/tools/irish-verb-conjugator')).status(),200);
  assert.equal(await page.title(),`Irish verb conjugator | ${site.brand} Preview`);
  await page.getByRole('button',{name:'Show conjugation'}).click();
  assert.deepEqual(await page.getByRole('table',{name:'Conjugation forms'}).getByRole('cell').allTextContents(),['bhí','tá','beidh']);
  await page.getByRole('button',{name:'Practise these forms'}).click();
  await page.getByLabel('Your conjugation').fill('bhi');
  await page.getByRole('button',{name:'Check form'}).click();
  await page.getByText('Expected form: bhí',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Next form'}).click();
  await page.getByLabel('Your conjugation').fill('tá');
  await page.getByRole('button',{name:'Check form'}).click();
  await page.getByText('Correct form.',{exact:true}).waitFor();
  await page.getByRole('link',{name:'Spanish verb conjugator'}).click();
  assert.equal(new URL(page.url()).pathname,'/tools/spanish-verb-conjugator');
  await page.getByLabel('Common Spanish verbs').selectOption('tener');
  await page.getByRole('combobox',{name:'Tense',exact:true}).selectOption('future');
  await page.getByRole('button',{name:'Show conjugation'}).click();
  await page.getByRole('cell',{name:'tendré',exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Tense',exact:true}).selectOption('preterite');
  await page.getByRole('button',{name:'Show conjugation'}).click();
  await page.getByText(/This form requires a supported verb/).waitFor();
}

async function checkReferencing(page,site,origin){
  assert.equal((await page.goto(origin+'/tools/bibliography-generator')).status(),200);
  assert.equal(await page.title(),`Bibliography generator | ${site.brand} Preview`);
  await page.getByLabel('Source title',{exact:true}).fill('Example study guide');
  await page.getByLabel('Author or organisation',{exact:true}).fill('Murphy, A.');
  await page.getByLabel('Publication year (blank if unknown)',{exact:true}).fill('2024');
  await page.getByRole('button',{name:'Format reference'}).click();
  await page.getByRole('button',{name:'Add to bibliography'}).click();
  const bibliography=page.getByRole('region',{name:'Bibliography'});
  await bibliography.getByText('Murphy, A. (2024) Example study guide.',{exact:true}).waitFor();
  await bibliography.getByRole('button',{name:'Edit Example study guide'}).click();
  await page.getByLabel('Publication year (blank if unknown)',{exact:true}).fill('2025');
  await page.getByRole('button',{name:'Format reference'}).click();
  await page.getByRole('button',{name:'Update bibliography entry'}).click();
  await bibliography.getByText('Murphy, A. (2025) Example study guide.',{exact:true}).waitFor();
  const download=page.waitForEvent('download');
  await bibliography.getByRole('button',{name:'Download bibliography'}).click();
  assert.match(await fs.readFile(await (await download).path(),'utf8'),/2025/);
  await bibliography.getByRole('button',{name:'Remove Example study guide'}).click();
  await bibliography.getByText('No references added yet.').waitFor();
}

async function checkPrintableTimetable(page,site,origin){
 await page.goto(origin+'/tools/printable-study-timetable');
 assert.equal(await page.title(),`Printable study timetable | ${site.brand} Preview`);
 await page.getByLabel('Week starting Monday',{exact:true}).fill('2027-03-29');
 await page.getByRole('button',{name:'Remove subject 3',exact:true}).click();
 await page.getByRole('button',{name:'Remove subject 2',exact:true}).click();
 await page.getByLabel('Subject name 1',{exact:true}).fill('Maths');
 await page.getByLabel('Weekly target minutes 1',{exact:true}).fill('60');
 await page.getByLabel('Priority 1',{exact:true}).selectOption('5');
 await page.getByRole('button',{name:'Add subject target',exact:true}).click();
 await page.getByLabel('Subject name 2',{exact:true}).fill('Music');
 await page.getByLabel('Weekly target minutes 2',{exact:true}).fill('25');
 await page.getByRole('button',{name:'Add fixed activity',exact:true}).click();
 await page.getByLabel('Activity name 1',{exact:true}).fill('Travel');
 await page.getByLabel('Activity start 1',{exact:true}).fill('16:00');
 await page.getByLabel('Activity end 1',{exact:true}).fill('17:00');
 await page.getByRole('button',{name:'Build timetable'}).click();
 const coverage=page.getByRole('table',{name:'Weekly target coverage (minutes)'});
 await coverage.waitFor();
 assert.deepEqual(await coverage.getByRole('cell').allTextContents(),['60','60','0','25','25','0']);
 assert.equal(await page.getByRole('progressbar',{name:'Maths weekly target coverage'}).getAttribute('value'),'60');
 const monday=page.locator('.printable-timetable-sheet').getByRole('region',{name:'Monday',exact:true});
 assert.match(await monday.locator('li').first().textContent(),/17:00–17:25/);
 await page.evaluate(()=>{window.print=()=>{window.__printed=Boolean(document.querySelector('[data-print-active]'));};});
 await page.getByRole('button',{name:'Print timetable'}).click();
 assert.equal(await page.evaluate(()=>window.__printed),true);
 assert.equal(await page.locator('[data-print-active]').count(),0);
 await page.locator('.printable-timetable-sheet').evaluate(node=>node.setAttribute('data-print-active','true'));
 await page.emulateMedia({media:'print'});
 assert.equal(await page.getByRole('navigation',{name:'Preview',exact:true}).isVisible(),false);
 assert.equal(await page.getByRole('table',{name:'Weekly target coverage (minutes)'}).isVisible(),true);
 assert.equal(await page.getByRole('button',{name:'Build timetable'}).isVisible(),false);
 await page.emulateMedia({media:'screen'});
 await page.locator('.printable-timetable-sheet').evaluate(node=>node.removeAttribute('data-print-active'));
 await page.getByLabel('Week starting Monday',{exact:true}).fill('2027-03-30');
 await page.getByRole('button',{name:'Build timetable'}).click();
 await page.getByRole('alert').getByText(/Choose a Monday/).waitFor();
}

async function checkPhysicsSimulators(page,site,origin){
 await page.goto(origin+'/tools/circuit-simulator');
 assert.equal(await page.title(),`Circuit simulator | ${site.brand} Preview`);
 const meters=page.getByRole('table',{name:'Ideal meter readings and resistor power'});
 await meters.waitFor();
 assert.deepEqual(await meters.getByRole('cell').allTextContents(),['1.33','8','10.67','1.33','4','5.33']);
 await page.getByRole('button',{name:'Parallel',exact:true}).click();
 await page.getByRole('img',{name:/parallel circuit, switch closed, total current 6 amperes/}).waitFor();
 assert.deepEqual(await meters.getByRole('cell').allTextContents(),['2','12','24','4','12','48']);
 await page.getByRole('switch',{name:'Switch closed'}).click();
 await page.getByRole('img',{name:/parallel circuit, switch open, total current 0 amperes/}).waitFor();
 assert.deepEqual(await meters.getByRole('cell').allTextContents(),['0','0','0','0','0','0']);
 await page.getByRole('button',{name:'Reset circuit'}).click();
 await page.getByRole('img',{name:/series circuit, switch closed/}).waitFor();
 await page.getByRole('link',{name:'Ray diagram simulator',exact:true}).click();
 assert.equal(await page.title(),`Ray diagram simulator | ${site.brand} Preview`);
 await page.getByRole('img',{name:/Thin lens, real image/}).waitFor();
 await page.getByRole('button',{name:'Diverging',exact:true}).click();
 await page.getByRole('img',{name:/Thin lens, virtual image/}).waitFor();
 await page.getByLabel('Prediction mode',{exact:true}).check();
 await page.getByRole('img',{name:/image hidden for prediction/}).waitFor();
 await page.getByRole('radio',{name:'Virtual and upright',exact:true}).check();
 await page.getByRole('button',{name:'Reveal image'}).click();
 await page.getByText('Correct prediction.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Reset lens'}).click();
 await page.getByLabel('Prediction mode',{exact:true}).uncheck();
 await page.getByRole('slider',{name:'Object distance',exact:true}).fill('10');
 await page.getByText(/outgoing principal rays are parallel/).waitFor();
}

async function checkEconomics(page,site,origin){
 await page.goto(origin+'/tools/economics-simulator');
 assert.equal(await page.title(),`Economics simulator | ${site.brand} Preview`);
 await page.getByRole('img',{name:/equilibrium quantity 20, buyer price 60, seller price 60/}).waitFor();
 await page.getByRole('slider',{name:'Tax per unit (negative = subsidy)',exact:true}).fill('20');
 await page.getByRole('img',{name:/equilibrium quantity 15, buyer price 70, seller price 50/}).waitFor();
 const comparison=page.getByRole('table',{name:'Equilibrium comparison'});
 assert.deepEqual(await comparison.getByRole('row').filter({hasText:'Government revenue (negative = cost)'}).getByRole('cell').allTextContents(),['0','300']);
 await page.getByRole('slider',{name:'Supply intercept',exact:true}).fill('30');
 await page.getByRole('img',{name:/equilibrium quantity 12.5/}).waitFor();
 await page.getByRole('button',{name:'Reset market',exact:true}).click();
 await page.getByRole('img',{name:/equilibrium quantity 20, buyer price 60, seller price 60/}).waitFor();
 await page.getByRole('radio',{name:'Decreases',exact:true}).check();
 await page.getByRole('button',{name:'Check prediction',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Correct.'}).waitFor();
 await page.getByRole('link',{name:'Economics graph generator',exact:true}).click();
 assert.equal(await page.title(),`Economics graph generator | ${site.brand} Preview`);
 await page.getByRole('table',{name:'Equilibrium comparison'}).waitFor();
}

async function checkVirtualLab(page,site,origin){
 await page.goto(origin+'/tools/physics-virtual-lab');
 assert.equal(await page.title(),`Physics virtual laboratory | ${site.brand} Preview`);
 await page.getByRole('button',{name:'Record reading',exact:true}).click();
 await page.getByRole('slider',{name:'Applied force',exact:true}).fill('4');
 await page.getByRole('button',{name:'Record reading',exact:true}).click();
 const readings=page.getByRole('table',{name:'Simulated laboratory readings'});
 await readings.waitFor();
 assert.equal(await readings.getByRole('row').count(),3);
 assert.equal(await page.getByRole('slider',{name:'Spring constant',exact:true}).isEnabled(),false);
 await page.getByRole('button',{name:'Show fitted line',exact:true}).click();
 await page.getByText('Estimated spring constant (N/m)',{exact:true}).waitFor();
 const download=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download simulated data',exact:true}).click();
 assert.match(await fs.readFile(await (await download).path(),'utf8'),/spring,true,4,0.08/);
 await page.getByRole('button',{name:'Clear readings',exact:true}).click();
 await page.getByRole('button',{name:'Confirm clear',exact:true}).click();
 await page.getByRole('button',{name:'Pendulum',exact:true}).click();
 await page.getByRole('slider',{name:'Pendulum length',exact:true}).fill('1.5');
 await page.getByRole('button',{name:'Record reading',exact:true}).click();
 await readings.getByRole('columnheader',{name:'Period squared (s²)',exact:true}).waitFor();
}

async function checkLegacyCalculators(page,site,origin){
 for(const [path,title] of [["quadratic-solver","Quadratic solver"],["simultaneous-equation-solver","Simultaneous equation solver"],["suvat-calculator","SUVAT calculator"],["trigonometry-solver","Trigonometry solver"],["chemistry-calculator","Chemistry calculator"],["significant-figures-calculator","Significant figures calculator"],["unit-converter","Unit converter"],["word-counter","Word counter"],["statistics-calculator","Statistics calculator"],["periodic-table","Periodic table"]]){
  assert.equal((await page.goto(origin+'/'+path)).status(),200);
  assert.equal(await page.title(),title+' | '+site.brand+' Preview');
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
 }
 await page.goto(origin+'/quadratic-solver');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.getByText('2, 1',{exact:true}).first().waitFor();
 await page.goto(origin+'/unit-converter');
 await page.getByLabel('Value',{exact:true}).fill('2');
 await page.getByLabel('From unit',{exact:true}).selectOption('m');
 await page.getByLabel('To unit',{exact:true}).selectOption('cm');
 await page.getByText('200',{exact:true}).waitFor();
 await page.goto(origin+'/statistics-calculator');
 await page.getByLabel('Data values').fill('1, 2, 3, 4, 5');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.getByRole('img',{name:/Box plot/}).waitFor();
 await page.goto(origin+'/periodic-table');
 await page.getByRole('textbox',{name:'Find element',exact:true}).fill('Copper');
 await page.getByRole('button',{name:'Copper (Cu)',exact:true}).click();
 await page.getByText('Copper (Cu)',{exact:true}).waitFor();
}

async function checkScientificAndCao(page,site,origin,variant){
 await page.goto(origin+'/scientific-calculator');
 assert.equal(await page.title(),'Scientific calculator | '+site.brand+' Preview');
 await page.getByLabel('Calculator expression').fill('sin(30)');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.locator('output').filter({hasText:/^0\.5$/}).waitFor();
 await page.getByRole('button',{name:'fx-85GT CW',exact:true}).click();
 await page.getByRole('button',{name:'RAD',exact:true}).click();
 await page.getByLabel('Calculator expression').fill('sin(pi/2)');
 await page.getByRole('button',{name:'Calculate',exact:true}).click();
 await page.locator('output').filter({hasText:/^1$/}).waitFor();
 if(variant==='lc'){
  await page.goto(origin+'/cao-points-calculator');
  await page.getByText('125 points',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Add result',exact:true}).click();
  await page.getByLabel('Grade 2',{exact:true}).selectOption('H2');
  await page.getByText('213 points',{exact:true}).first().waitFor();
  assert.equal(await page.getByLabel('Target points',{exact:true}).count(),0);
  // Isolated preview requires an explicit synthetic backup; production has a public guest workspace.
  await page.goto(origin+'/university-tools?view=target');
  await page.getByLabel('Open study backup').setInputFiles({name:'cao-fixture.json',mimeType:'application/json',buffer:flashcardBackup});
  await page.getByLabel('Target CAO points',{exact:true}).fill('625');
  await page.getByRole('button',{name:'Find grade combinations'}).click();
  await page.getByText('6×H1 (+25 eligible HL Maths bonus)',{exact:true}).waitFor();
 }else assert.equal((await page.request.get(origin+'/cao-points-calculator')).status(),404);
}

async function checkOrganisationTools(page,site,origin,variant){
 for(const [slug,title,lcOnly] of [["grade-boundaries","Grade boundaries",false],["study-catch-up-planner","Study catch-up planner",false],["essay-planner","Essay planner",false],["pomodoro-timer","Pomodoro focus timer",false],["coursework-deadlines","Coursework deadline calendar",true],["subject-choice-adviser","Subject choice adviser",true],["sraith-pictiur-randomiser","Sraith Pictiúr randomiser",true],["marks-needed-calculator","Marks-needed calculator",true]]){
  if(lcOnly&&variant==='jc'){assert.equal((await page.request.get(origin+'/tools/'+slug)).status(),404);continue;}
  assert.equal((await page.goto(origin+'/tools/'+slug)).status(),200);
  assert.equal(await page.title(),title+' | '+site.brand+' Preview');
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
 }
 assert.equal((await page.request.get(origin+'/tools/cao-eligibility-checker')).status(),404,'Retired calculator is not compiled');
 await page.goto(origin+'/tools/grade-boundaries');
 await page.getByLabel('Percentage',{exact:true}).fill('91');
 await page.getByLabel('Grade scale').selectOption('H');
 await page.locator('.sl-metric').filter({hasText:/^H1$/}).waitFor();
 await page.goto(origin+'/tools/study-catch-up-planner');
 await page.getByRole('button',{name:'Build plan',exact:true}).click();
 await page.getByRole('heading',{name:'3 topics scheduled',exact:true}).waitFor();
 if(variant==='lc'){
 await page.goto(origin+'/tools/marks-needed-calculator');
 await page.getByLabel('Coursework mark (%)',{exact:true}).fill('100');
 await page.getByRole('button',{name:'Calculate written mark',exact:true}).click();
 await page.locator('.sl-metric').filter({hasText:/^83\.34%$/}).waitFor();
 }
}

async function checkSubjectPractice(page,site,origin,variant){
 for(const [slug,title,lcOnly] of [["applied-maths-simulator","Applied Maths simulator",true],["accounting-worksheet","Accounting worksheet generator",false],["biology-diagram-trainer","Biology diagram trainer",false]]){
  if(lcOnly&&variant==='jc'){assert.equal((await page.request.get(origin+'/tools/'+slug)).status(),404);continue;}
  assert.equal((await page.goto(origin+'/tools/'+slug)).status(),200);
  assert.equal(await page.title(),title+' | '+site.brand+' Preview');
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
 }
 await page.goto(origin+'/tools/biology-diagram-trainer');
 for(const [i,answer] of ['Cell wall','Nucleus','Vacuole','Chloroplast'].entries())await page.getByLabel('Label '+(i+1),{exact:true}).fill(answer);
 await page.getByRole('button',{name:'Check labels',exact:true}).click();
 await page.getByText('4 / 4 correct',{exact:true}).waitFor();
 await page.goto(origin+'/tools/accounting-worksheet');
 await page.getByLabel('Transactions',{exact:true}).fill('2');
 await page.getByRole('button',{name:'Generate worksheet',exact:true}).click();
 await page.getByRole('button',{name:'Check answers / reveal key',exact:true}).click();
 await page.getByText('0 / 2 correct transactions',{exact:true}).waitFor();
}

async function checkMusicLanguage(page,site,origin){
 // Listening practice now lists real listening papers from a synthetic archive.
 const manifest=(level,subjectId,subjectName,label)=>({level,subjectId,subjectName,year:2025,label,language:'english',bytes:1000,file:level+'/'+subjectId+'/2025/'+label.replace(/\W+/g,'-').toLowerCase()+'.pdf'});
 const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/manifest.json';
 await page.route(archive,route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify([
  manifest('lc','french','French','Aural Paper / Higher Level'),manifest('lc','french','French','Higher Level'),manifest('jc','french','French','Common Level')])}));
 for(const [slug,title] of [["music-interval-trainer","Music interval trainer"],["music-chord-trainer","Music chord trainer"],["music-theory-trainer","Music theory trainer"],["oral-practice","Oral practice"],["listening-practice","Listening practice"]]){
  assert.equal((await page.goto(origin+'/tools/'+slug)).status(),200);
  assert.equal(await page.title(),title+' | '+site.brand+' Preview');
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
 }
 await page.goto(origin+'/tools/listening-practice?subject=french');
 await page.getByRole('link',{name:/^Open French 2025/}).waitFor();
 assert.equal(await page.getByRole('link',{name:/^Open French 2025/}).count(),1);
 await page.unroute(archive);
 await page.goto(origin+'/tools/oral-practice?subject=irish');
 if(!site.brand.includes('JC')){
  await page.getByRole('group',{name:'Practice question',exact:true}).getByText('Question 1 of',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Show English',exact:true}).click();
  await page.getByText('Tell me about yourself.',{exact:true}).waitFor();
 }else await page.getByText('Junior Cycle language oral work',{exact:false}).waitFor();
 await page.goto(origin+'/tools/music-interval-trainer');
 await page.getByLabel('Your answer',{exact:true}).selectOption('P1');
 await page.getByRole('button',{name:'Check answer',exact:true}).click();
 await page.getByText(/Session score: [01] \/ 1/).waitFor();
 await page.getByRole('button',{name:'Next exercise',exact:true}).click();
 assert.equal(await page.getByLabel('Your answer',{exact:true}).inputValue(),'');
}

async function checkReferenceTools(page,site,origin,variant){
 let calls=0;
 const provider=async route=>{calls++;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([[['Hola','Hello']]])});};
 await page.route('https://translate.googleapis.com/**',provider);
 await page.goto(origin+'/translate');await page.getByRole('heading',{name:'Translate',exact:true}).waitFor();
 await page.getByLabel('Text to translate',{exact:true}).fill('Hello');assert.equal(calls,0);
 await page.getByRole('button',{name:'Translate',exact:true}).click();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('textarea')).some(e=>e.value==='Hola'));
 assert.equal(calls,1);await page.unroute('https://translate.googleapis.com/**',provider);
 if(variant==='jc'){assert.equal((await page.request.get(origin+'/leaving-cert-grade-explorer')).status(),404);return;}
 await page.goto(origin+'/leaving-cert-grade-explorer');await page.getByRole('heading',{name:'Leaving Certificate grade explorer',exact:true}).waitFor();await page.getByLabel('Search subjects',{exact:true}).fill('Mathematics');
 await page.getByRole('button',{name:/Mathematics H1:/}).click();await page.getByRole('status').filter({hasText:'Mathematics · H1:'}).waitFor();
}

async function closeServer(server) {
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

async function checkVariant(variant, site) {
  process.env.SITE_VARIANT = variant;
  const output = path.join(temporary, variant);
  await build({ build: { outDir: output } });
  assert.equal(await fs.readFile(path.join(output, 'sw.js')).catch(error => error.code), 'ENOENT');
  assert.equal(await fs.access(path.join(output, 'design-system', 'index.html')).catch(error => error.code), 'ENOENT');
  assert.ok(!(await fs.readdir(path.join(output, 'assets'))).some(name => name.startsWith('StagingAccount-')));
  if (variant !== 'hub') {
    const shell = await fs.readFile(path.join(output, 'index.html'), 'utf8');
    for (const reference of referencePages(variant,site.brand,site.origin)) {
      const target = path.join(output, reference.path, 'index.html');
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, reactReferenceHtml(shell,reference));
    }
    await fs.mkdir(path.join(output,'openkrillion'), { recursive: true });
    await fs.writeFile(path.join(output,'openkrillion','index.html'),reactOpenKrillionHtml(shell,releaseCatalogue(variant)));
  }
  const server = await preview({
    build: { outDir: output },
    preview: { host: '127.0.0.1', port: 0, strictPort: true }
  });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const unexpectedRequests = [];
  try {
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      unexpectedRequests.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(origin);
    assert.equal(response.status(), 200);
    assert.match(await response.text(), /name="robots" content="noindex, nofollow"/);
    assert.equal(await page.title(), `${site.brand} Preview`);
    assert.equal(await page.getByRole('region', { name: 'Staging account' }).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Design system' }).count(), 0);
    await page.getByRole('heading', { name: `${site.brand} Preview`, exact: true }).waitFor();
    await page.getByLabel('Appearance').selectOption('dark');
    assert.equal(await page.locator('.preview-shell').getAttribute('data-theme'), 'dark');

    if (variant === 'hub') {
      assert.equal(await page.getByRole('link', { name: 'Open StudyLC' }).getAttribute('href'), sites.lc.origin + '/');
      assert.equal(await page.getByRole('link', { name: 'Open StudyJC' }).getAttribute('href'), sites.jc.origin + '/');
      assert.equal((await page.request.get(origin + '/mobile/')).status(), 404);
      assert.equal((await page.request.get(origin + '/study-planner')).status(),404);
      assert.equal((await page.request.get(origin + '/maths-helper')).status(),404);
      assert.equal((await page.request.get(origin + '/tools')).status(),404);
      assert.equal((await page.request.get(origin + '/tools/matrix-calculator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/graph-plotter')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/probability-distribution')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/chemical-equation-balancer')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/differentiation-calculator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/integration-calculator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/exam-countdown')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/exam-time-allocation')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/irish-verb-conjugator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/spanish-verb-conjugator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/bibliography-generator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/printable-study-timetable')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/circuit-simulator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/ray-diagram-simulator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/economics-simulator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/economics-graph-generator')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/physics-virtual-lab')).status(), 404);
    } else {
      assert.equal(await page.getByRole('link', { name: `Open ${site.brand}`, exact: true }).getAttribute('href'), site.origin + '/');
      await checkFlashcards(page);
      await checkStudyWorkspace(page);
      if (variant === 'jc') await checkCopyToEmptyPlanner(page);
      if (variant === 'lc') await checkLocalPlanner(page, origin);
      await page.getByRole('link', { name: 'Mobile', exact: true }).click();
      assert.equal(new URL(page.url()).pathname, '/mobile/');
      assert.equal(await page.title(), `${site.brand} Mobile Preview`);
      await page.getByRole('heading', { name: `${site.brand} Mobile Preview`, exact: true }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Mobile', exact: true }).getAttribute('aria-current'), 'page');
      assert.equal(await page.getByRole('link', { name: `Open ${site.brand} Mobile` }).getAttribute('href'), site.origin + '/mobile/');
      await checkFlashcards(page);
      assert.equal(await page.getByRole('region',{name:'Local study planner'}).count(),0);
      assert.equal(await page.getByRole('navigation',{name:'Backup sections'}).count(),0);
      assert.equal(await page.getByRole('link',{name:'Matrix calculator',exact:true}).count(),0);
      const manifest=await page.request.get(origin+'/mobile/manifest.json');assert.equal(manifest.status(),200);const metadata=await manifest.json();assert.equal(metadata.name,site.brand+' Flashcards Preview');assert.equal(metadata.scope,'/mobile/');assert.equal(metadata.display,'standalone');
      await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/mobile/react-preview-sw.js'),{},{timeout:20000});
      const cached=await page.evaluate(async()=>{const names=await caches.keys();const name=names.find(n=>n.startsWith('studylc-react-mobile-'));const cache=await caches.open(name);return (await cache.keys()).map(r=>new URL(r.url).pathname);});
      assert.ok(cached.includes('/mobile/'));assert.ok(cached.some(p=>p.endsWith('.js')));assert.ok(cached.every(p=>p.startsWith('/assets/')||p.startsWith('/mobile/')));
      await context.setOffline(true);
      try{await page.reload();await page.getByRole('heading',{name:site.brand+' Mobile Preview',exact:true}).waitFor();await checkFlashcards(page);}finally{await context.setOffline(false);}
      assert.equal((await page.reload()).status(), 200);
      await page.getByRole('heading', { name: `${site.brand} Mobile Preview`, exact: true }).waitFor();
      await page.goBack();
      await page.getByRole('heading', { name: `${site.brand} Preview`, exact: true }).waitFor();
      await checkMatrix(page, site, origin);
      await checkMatrixExtensions(page, site, origin);
      await checkGraph(page, site, origin);
      await checkAdditionalCalculators(page, site, origin);
      await checkCalculus(page, site, origin);
      await checkFocusTimer(context, origin);
      await checkCountdown(context, site, origin);
      await checkExamPractice(context, site, origin);
      await checkConjugation(page, site, origin);
      await checkReferencing(page, site, origin);
      await checkPrintableTimetable(page,site,origin);
      await checkPhysicsSimulators(page,site,origin);
      await checkEconomics(page,site,origin);
      await checkVirtualLab(page,site,origin);
      await checkLegacyCalculators(page,site,origin);
      await checkScientificAndCao(page,site,origin,variant);
      await checkOrganisationTools(page,site,origin,variant);
      await checkSubjectPractice(page,site,origin,variant);
      await checkMusicLanguage(page,site,origin);
      await checkReferenceTools(page,site,origin,variant);
      await page.goto(origin+'/study-planner');
      await page.getByRole('heading',{name:'Study planner',exact:true}).waitFor();
      await page.getByRole('navigation',{name:'Planner views'}).getByRole('button',{name:'Overview',exact:true}).waitFor();
      assert.equal(await page.getByRole('navigation',{name:'Preview',exact:true}).getByRole('link',{name:'Study planner',exact:true}).getAttribute('aria-current'),'page');
      await page.goto(origin+'/timetable');
      await page.getByRole('heading',{name:'Timetable',exact:true}).waitFor();
      await page.getByRole('navigation',{name:'Planner views'}).getByRole('button',{name:'Timetable',exact:true}).waitFor();
      assert.equal(await page.getByRole('navigation',{name:'Planner views'}).getByRole('button',{name:'Timetable',exact:true}).getAttribute('aria-pressed'),'true');
      await page.goto(origin+'/flashcards');
      await page.getByLabel('Open study backup').waitFor();
      await page.goto(origin+'/tests-and-exams');
      await page.getByLabel('Open study backup').waitFor();
      await page.goto(origin+'/tools');
      const directory=page.getByRole('region',{name:'Study tool directory'});
      await directory.getByLabel('Search tool directory').fill('circuit');
      assert.equal(await directory.getByRole('link').count(),1);
      await directory.getByRole('link',{name:/Circuit simulator/}).click();
      await page.getByRole('heading',{name:'Circuit simulator',exact:true}).waitFor();
      await page.goto(origin+'/tools');
      await directory.getByLabel('Search tool directory').fill('maths helper');
      assert.equal(await directory.getByRole('link').count(),1);
      await directory.getByRole('link',{name:/Maths Helper/}).click();
      assert.equal(new URL(page.url()).pathname,'/maths-helper');
      const tutor=page.getByRole('region',{name:'Maths Helper workspace'});
      await tutor.getByLabel('Maths question').waitFor();
      assert.equal(await tutor.getByRole('combobox',{name:'Course',exact:true}).inputValue(),variant);
      const modeSlider=tutor.getByRole('slider',{name:'Explanation level'});
      await modeSlider.fill('3');
      assert.equal(await modeSlider.getAttribute('aria-valuetext'),'Ultra Help');
      await tutor.getByRole('button',{name:'Equations',exact:true}).click();
      const equation=tutor.getByRole('region',{name:'Equation editor'});
      await equation.getByRole('button',{name:'Fraction',exact:true}).click();
      assert.equal(await equation.getByLabel('Equation LaTeX').inputValue(),'\\frac{a}{b}');
      await equation.locator('.katex').waitFor();
      await equation.getByRole('button',{name:'Insert into question'}).click();
      assert.equal(await tutor.getByLabel('Maths question').inputValue(),'\\(\\frac{a}{b}\\)');
      assert.equal(await tutor.getByRole('button',{name:'Send question'}).isDisabled(),true);
      await tutor.getByRole('button',{name:'Clear conversation'}).click();
      assert.equal(await tutor.getByLabel('Maths question').inputValue(),'');
      await page.getByRole('navigation',{name:'Preview',exact:true}).getByRole('link',{name:'Sparky',exact:true}).click();
      assert.equal(new URL(page.url()).pathname,'/sparky');
      const sparky=page.getByRole('region',{name:'Sparky assistant'});
      await sparky.getByLabel('Ask Sparky').fill('How should I revise?');
      assert.equal(await sparky.getByRole('button',{name:'Send',exact:true}).isDisabled(),true);
      assert.equal(await sparky.getByRole('checkbox').count(),0);
      assert.equal(await sparky.getByRole('region',{name:'Proposed task'}).count(),0);
      await page.goto(origin+'/account-preview');
      await page.getByRole('heading',{name:'Guest preview'}).waitFor();
      assert.equal(await page.getByRole('region',{name:'Staging account'}).count(),0);

      assert.equal(await page.getByRole('navigation',{name:'Preview',exact:true}).getByRole('link',{name:'Past papers',exact:true}).getAttribute('href'),'/past-papers');
      const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
      const examDoc={level:variant,subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level, Paper 1',language:'english-version',file:variant+'/maths/2025/paper-one.pdf',bytes:1000};
      await page.route(archive+'manifest.json',route=>route.fulfill({json:[examDoc,{...examDoc,label:'Marking Scheme - Higher Level',file:variant+'/maths/2025/scheme.pdf'}]}));
      await page.route(archive+'**/*.pdf',route=>route.fulfill({contentType:'application/pdf',headers:{'access-control-allow-origin':'*'},body:'%PDF-1.7\nSynthetic renderer fixture'}));
      // Exercise the real annotation UI against a deterministic PDF.js API
      // fixture. This does not claim that a real remote PDF was decoded.
      await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs',route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:`
        export const GlobalWorkerOptions={};
        export const OPS={constructPath:91,rectangle:19,moveTo:13,lineTo:14,curveTo:15,curveTo2:16,curveTo3:17,closePath:18,stroke:20,closeStroke:21,fill:22,eoFill:23,fillStroke:24,eoFillStroke:25,closeFillStroke:26,closeEOFillStroke:27,endPath:28,clip:29,eoClip:30};
        const packed=(x,y,w,h)=>new Float32Array([0,x,y,1,x+w,y,1,x+w,y+h,1,x,y+h,4]);
        export function getDocument(options){
          if(options.data[0]!==37)throw Error('Missing PDF header');
          const document={numPages:2,async getPage(number){return {getViewport({scale}){return {width:600*scale,height:800*scale,scale,transform:[scale,0,0,scale,0,0],convertToViewportPoint(x,y){return [x*scale,y*scale];}};},async getOperatorList(){return {fnArray:[91,91],argsArray:[[20,[packed(100,100,200,80)],null],[20,[packed(350,100,20,20)],null]]};},async getTextContent(){return {items:[]};},render({canvas}){const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';ctx.fillText('Fixture PDF page '+number,20,20);return {promise:Promise.resolve(),cancel(){}};},cleanup(){}};},async destroy(){}};
          return {promise:Promise.resolve(document),async destroy(){}};
        }`
      }));
      await page.goto(origin+'/tests-and-exams');
      const assessmentBackup=JSON.parse(flashcardBackup.toString());
      assessmentBackup.exams=[{id:'fixture-exam',assessmentType:'test',name:'Algebra test',start:'2026-01-02',sittings:[{subjectId:'fixture-maths',result:{markingType:'letter',letter:'A',percent:93}}]}];
      assessmentBackup.examTasks=[{title:'Research project',milestones:[{title:'Draft',done:true}]}];
      await page.getByLabel('Open study backup').setInputFiles({name:'assessments.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(assessmentBackup))});
      const assessments=page.getByRole('region',{name:'Saved assessments'});
      await assessments.getByText('Algebra test',{exact:true}).waitFor();
      await assessments.getByText('A · 93%',{exact:true}).waitFor();
      await assessments.getByText('Research project',{exact:true}).waitFor();
      assert.equal(await assessments.getByRole('button',{name:/Edit .* result/}).count(),0);
      await page.goto(origin+'/insights');
      const insightBackup=JSON.parse(flashcardBackup.toString());
      insightBackup.exams=[{kind:'mock',end:'2026-03-10',sittings:[{subjectId:'fixture-maths',result:{markingType:'lc',level:'H',band:2}}]}];
      insightBackup.pastPapers=[{subjectId:'fixture-maths',year:2025,result:{percent:70}}];
      insightBackup.studyPlans={};
      await page.getByLabel('Open study backup').setInputFiles({name:'insights.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(insightBackup))});
      const insights=page.getByRole('region',{name:'Saved study insights'});
      await insights.getByRole('cell',{name:'84.5% (band estimate)',exact:true}).waitFor();
      await insights.getByRole('combobox',{name:'Results source'}).selectOption('paper');
      await insights.getByRole('cell',{name:'70%',exact:true}).waitFor();
      assert.equal(await insights.getByRole('cell',{name:'84.5% (band estimate)',exact:true}).count(),0);
      if(variant==='lc')await insights.getByRole('cell',{name:'113',exact:true}).waitFor();
      await page.getByRole('button',{name:'Clear backup',exact:true}).click();
      await page.goto(origin+'/classes');
      const classBackup=JSON.parse(flashcardBackup.toString());
      classBackup.classTopics=[{id:'topic-a',subjectId:'fixture-maths',label:'Algebra',status:'learning'}];
      classBackup.wordbankVocab=[{id:'word-a',subjectId:'fixture-maths',phrase:'hola',english:'hello'}];
      classBackup.subjectNoteSections=[{id:'section-a',subjectId:'fixture-maths',name:'General'}];
      classBackup.subjectNotes=[{id:'note-a',subjectId:'fixture-maths',sectionId:'section-a',title:'Algebra notes',type:'document',html:'<p>Equation &lt; 5</p>'}];
      await page.getByLabel('Open study backup').setInputFiles({name:'classes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(classBackup))});
      const classes=page.getByRole('region',{name:'Saved classes'});
      await classes.getByRole('button',{name:/Mathematics · 1 in progress/}).click();
      await classes.getByText('Algebra',{exact:true}).waitFor();
      await classes.getByRole('tab',{name:'Wordbank'}).click();
      await classes.getByText('hola',{exact:true}).waitFor();
      await classes.getByRole('button',{name:'Practise saved entries'}).click();
      const recall=classes.getByRole('region',{name:'Wordbank recall'});
      await recall.getByLabel('Your answer',{exact:true}).fill('hello');
      await recall.getByRole('button',{name:'Reveal saved answer'}).click();
      await recall.getByText('Exact match with the saved answer.',{exact:true}).waitFor();
      await classes.getByRole('button',{name:'Show saved entries'}).click();
      assert.equal(await classes.getByRole('button',{name:'Add phrase',exact:true}).count(),0);

      const workspaceNav=page.getByRole('navigation',{name:'Preview',exact:true});
      await page.evaluate(()=>{window.__coreNavigationFixture='same-document';});
      await workspaceNav.getByRole('link',{name:'Insights',exact:true}).click();
      await page.getByRole('heading',{name:'Insights',exact:true}).waitFor();
      await page.getByRole('region',{name:'Saved study insights'}).waitFor();
      assert.equal(await page.evaluate(()=>window.__coreNavigationFixture),'same-document');
      assert.equal(await page.title(),'Insights | '+site.brand+' Preview');
      await workspaceNav.getByRole('link',{name:'Timetable',exact:true}).click();
      await page.getByRole('heading',{name:'Timetable',exact:true}).waitFor();
      assert.equal(await page.getByRole('navigation',{name:'Planner views'}).getByRole('button',{name:'Timetable',exact:true}).getAttribute('aria-pressed'),'true');
      await page.goBack();
      await page.getByRole('heading',{name:'Insights',exact:true}).waitFor();
      await page.goBack();
      await page.getByRole('heading',{name:'Classes',exact:true}).waitFor();
      await classes.getByText('hola',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>window.__coreNavigationFixture),'same-document');
      assert.equal(await page.getByRole('button',{name:'Clear backup',exact:true}).isVisible(),true);
      await classes.getByRole('tab',{name:'Notes',exact:true}).click();
      await classes.locator('.notes-list-card').getByText('Algebra notes',{exact:true}).click();
      const notebook=page.getByRole('region',{name:'Notebook workspace'});
      const document=notebook.getByRole('textbox',{name:'Document page',exact:true});
      await document.getByText('Equation < 5',{exact:true}).waitFor();
      assert.equal(await document.getAttribute('contenteditable'),'false');
      await notebook.getByRole('button',{name:'Done',exact:true}).click();
      await classes.getByRole('tab',{name:'Course specification'}).click();
      if(variant==='lc')await classes.getByRole('link',{name:'Open archived specification PDF'}).waitFor();
      else await classes.getByText(/No matching specification document/).waitFor();
      if(variant==='lc'){
        await page.goto(origin+'/formula-book');
        const book=page.getByRole('region',{name:'Formula book'});
        await book.getByRole('textbox',{name:'Search formula or table',exact:true}).fill('suvat equations');
        await book.getByRole('button',{name:'Search',exact:true}).click();
        await book.getByText('Printed page 53 ·',{exact:false}).waitFor();
        const img=book.getByRole('img',{name:/page 53/});
        await img.waitFor();
        await page.waitForFunction(()=>{const img=document.querySelector('.formula-image-window img');return img?.complete&&img.naturalWidth>0;});
      }else assert.equal((await page.request.get(origin+'/formula-book')).status(),404);
      await page.goto(origin+'/games');
      const games=page.getByRole('region',{name:'Games workspace'});
      await games.getByRole('button',{name:'Tic-Tac-Toe',exact:true}).click();
      const tic=games.getByRole('group',{name:'Tic-Tac-Toe board'});
      await tic.getByRole('button',{name:'Row 1, column 1, empty'}).click();
      await tic.getByRole('button',{name:'Row 2, column 2, O'}).waitFor();
      await games.getByRole('button',{name:'Play again',exact:true}).click();
      await tic.getByRole('button',{name:'Row 1, column 1, empty'}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'2048',exact:true}).click();
      assert.equal(await games.getByRole('group',{name:'2048 board'}).locator('.react-game-tile').count(),16);
      await games.getByRole('button',{name:'Restart 2048'}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Minesweeper',exact:true}).click();
      const mines=games.getByRole('group',{name:'Minesweeper board'});
      await mines.getByRole('button',{name:'Row 5, column 5, hidden'}).click();
      await mines.getByRole('button',{name:'Row 5, column 5, revealed 0'}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Snake',exact:true}).click();
      const snake=games.getByRole('group',{name:'Snake board'});
      await snake.getByRole('img',{name:'Snake length 3, board 18 by 18'}).waitFor();
      await games.getByRole('button',{name:'Start Snake'}).click();
      await games.getByRole('button',{name:'Up',exact:true}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Whack-a-Mole',exact:true}).click();
      const holes=games.getByRole('group',{name:'Whack-a-Mole board'});
      assert.equal(await holes.getByRole('button').count(),9);
      await games.getByRole('button',{name:'Start Whack-a-Mole'}).click();
      await holes.getByRole('button',{name:/, mole$/}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Block Blast',exact:true}).click();
      const blocks=games.getByRole('group',{name:'Block Blast board'});
      assert.equal(await blocks.getByRole('button').count(),64);
      await games.getByRole('group',{name:'Available pieces'}).getByRole('button',{name:/^Piece 1,/}).click();
      await blocks.getByRole('button',{name:'Row 1, column 1, empty, fits selected piece',exact:true}).click();
      await games.getByRole('group',{name:'Available pieces'}).getByRole('button',{name:/^Piece 1,.*used$/}).waitFor();
      await games.getByRole('button',{name:'Restart Block Blast'}).click();
      assert.equal(await blocks.getByRole('button',{name:/, empty$/}).count(),64);
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Wordle',exact:true}).click();
      await games.getByRole('textbox',{name:'Five-letter guess'}).fill('APPLE');
      await games.getByRole('button',{name:'Submit guess'}).click();
      assert.equal(await games.getByRole('group',{name:'Wordle board'}).locator('.react-game-tile').count(),30);
      await games.getByRole('button',{name:'New word'}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Connections',exact:true}).click();
      const words=games.getByRole('group',{name:'Connections words'}).getByRole('button');
      assert.equal(await words.count(),16);
      for(let i=0;i<4;i++)await words.nth(i).click();
      await games.getByRole('button',{name:'Submit group'}).click();
      await games.getByRole('button',{name:'New puzzle'}).click();
      assert.equal(await words.count(),16);
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Crossword',exact:true}).click();
      const crossword=games.getByRole('group',{name:'Crossword board'});
      await crossword.waitFor();
      await crossword.getByRole('textbox').first().fill('A');
      await games.getByRole('button',{name:'Check crossword'}).click();
      await games.getByRole('button',{name:'Reveal solution'}).click();
      await games.getByRole('status').filter({hasText:'Solution revealed.'}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Blackjack',exact:true}).click();
      await games.getByRole('group',{name:'Your cards'}).waitFor();
      const stand=games.getByRole('button',{name:'Stand',exact:true});
      if(await stand.isEnabled())await stand.click();
      assert.equal(await stand.isEnabled(),false);
      await games.getByRole('button',{name:'New hand'}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Solitaire',exact:true}).click();
      await games.getByRole('button',{name:'Draw (24)',exact:true}).click();
      await games.getByRole('button',{name:'Draw (23)',exact:true}).waitFor();
      await games.getByRole('button',{name:'New deal'}).click();
      await games.getByRole('button',{name:'Draw (24)',exact:true}).waitFor();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Flappy Bird',exact:true}).click();
      await games.getByRole('img',{name:'Flappy Bird playfield'}).waitFor();
      await games.getByRole('button',{name:'Start Flappy Bird'}).click();
      await games.getByRole('button',{name:'Pause',exact:true}).click();
      await games.getByRole('button',{name:'Resume',exact:true}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Breakout',exact:true}).click();
      await games.getByRole('img',{name:'Breakout playfield'}).waitFor();
      await games.getByRole('button',{name:'Start Breakout'}).click();
      await games.getByRole('button',{name:'Pause',exact:true}).click();
      await games.getByRole('button',{name:'Resume',exact:true}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Word Solitaire',exact:true}).click();
      await games.getByRole('button',{name:'Everyday Basics',exact:true}).click();
      assert.equal(await games.getByRole('group',{name:'Word piles'}).getByRole('button').count(),4);
      await games.getByRole('button',{name:'Restart level'}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Ultimate Tic-Tac-Toe',exact:true}).click();
      await games.getByRole('button',{name:'Board 1, cell 5, empty',exact:true}).click();
      await games.getByRole('status').filter({hasText:'O to move · Board 5'}).waitFor();
      assert.equal(await games.getByRole('button',{name:'Board 2, cell 1, empty',exact:true}).isEnabled(),false);
      await games.getByRole('button',{name:'New local match'}).click();
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'Jelly Busters',exact:true}).click();
      await games.getByRole('img',{name:'Jelly Busters playfield'}).waitFor();
      await games.getByRole('button',{name:'Start or resume'}).click();
      const launch=games.getByRole('group',{name:'Jelly launch queues'}).getByRole('button').first();
      await launch.click();
      await games.getByRole('button',{name:'Pause',exact:true}).click();
      await games.getByRole('button',{name:'Start or resume'}).waitFor();
      assert.equal(await launch.isEnabled(),false);
      await games.getByRole('button',{name:'← All games'}).click();
      await games.getByRole('button',{name:'OpenKrillion',exact:true}).click();
      await games.getByRole('button',{name:'Start practice dive'}).click();
      await games.getByRole('heading',{name:'Prompt 1 of 7'}).waitFor();
      const {BANK}=await import('../../openkrillion/bank.js');
      const question=await games.getByRole('heading',{name:'Prompt 1 of 7'}).locator('xpath=following-sibling::p[1]').textContent();
      const first=BANK.find(item=>item.text===question);
      assert.ok(first?.answers.length);
      const entry=games.getByLabel('Your answer');
      await entry.fill(first.answers[0].answer);
      await games.getByRole('button',{name:'Submit answer'}).click();
      await games.getByRole('button',{name:'Next prompt'}).waitFor();
      await games.getByRole('button',{name:'Next prompt'}).click();
      await games.getByRole('heading',{name:'Prompt 2 of 7'}).waitFor();
      await games.getByRole('group',{name:'Dive mode'}).getByRole('button',{name:'Daily dive',exact:true}).click();
      const daily=games.getByRole('region',{name:'Daily OpenKrillion'});
      await daily.getByRole('button',{name:'Start or resume daily dive'}).click();
      await daily.getByRole('heading',{name:'Daily prompt 1 of 7'}).waitFor();
      const dailyQuestion=await daily.getByRole('heading',{name:'Daily prompt 1 of 7'}).locator('xpath=following-sibling::p[1]').textContent();
      const dailyFirst=BANK.find(item=>item.text===dailyQuestion);
      assert.ok(dailyFirst?.answers.length);
      await daily.getByRole('button',{name:'Pause daily dive',exact:true}).click();
      await daily.getByRole('button',{name:'Resume daily dive',exact:true}).click();
      await daily.getByLabel('Daily answer').fill(dailyFirst.answers[0].answer);
      await daily.getByRole('button',{name:'Submit daily answer'}).click();
      await daily.getByRole('button',{name:'Next daily prompt'}).waitFor();
      await games.getByRole('group',{name:'Dive mode'}).getByRole('button',{name:'Practice',exact:true}).click();
      await games.getByRole('group',{name:'Dive mode'}).getByRole('button',{name:'Daily dive',exact:true}).click();
      // Reopening the daily game restores the existing run without a second start.
      await daily.getByRole('button',{name:'Next daily prompt'}).waitFor();
      const savedGame=await page.evaluate(variant=>{
        const prefix='studylc-react-preview:'+variant+':ok:';
        const raw=JSON.parse(localStorage.getItem(prefix+'local-runs')||'{}');
        const keys=Object.keys(localStorage);
        const runIds=Object.keys(raw);
        const allowed=keys.filter(key=>key===prefix+'local-runs'||runIds.some(id=>key.startsWith(prefix+'draft:'+id+':')));
        return {runs:Object.values(raw),keys,allowed};
      },variant);
      assert.equal(savedGame.runs.filter(run=>run.mode==='daily').length,1);
      assert.equal(savedGame.runs.find(run=>run.mode==='daily').answers.length,1);
      assert.equal(savedGame.runs.filter(run=>run.mode==='practice').length,1);
      assert.deepEqual(savedGame.keys.sort(),savedGame.allowed.sort());
      // Remove only this isolated browser fixture's game records before the separate paper-storage assertions.
      await page.evaluate(keys=>keys.forEach(key=>localStorage.removeItem(key)),savedGame.allowed);
      await games.getByRole('button',{name:'← All games'}).click();
      await page.goto(origin+'/community');
      await page.getByRole('region',{name:'Community flashcards'}).getByText('Sign in to a verified staging account',{exact:false}).waitFor();
      assert.equal(await page.getByRole('button',{name:'Browse Community',exact:true}).count(),0);
      await page.goto(origin+'/feature-requests');
      await page.getByRole('heading',{name:'Feature requests',exact:true}).waitFor();
      await page.getByRole('link',{name:'Open original feature requests'}).waitFor();
      await page.goto(origin+'/sparky-closet');
      await page.getByRole('link',{name:'Open original closet'}).waitFor();
      await page.getByRole('img',{name:'Sparky',exact:true}).waitFor();
      await page.goto(origin+'/exam-prep');
      await page.getByRole('heading',{name:'Exam preparation',exact:true}).waitFor();
      const examReference=page.getByRole('region',{name:'Exam timetable reference'});
      await examReference.getByRole('combobox',{name:'Exam year'}).selectOption('2026');
      await examReference.getByRole('button',{name:'Select displayed exams'}).click();
      assert.equal(await examReference.getByRole('button',{name:/Download selected exams/}).isEnabled(),true);
      await examReference.getByRole('button',{name:'Clear selected exams'}).click();
      assert.equal(await examReference.getByRole('button',{name:/Download selected exams/}).isEnabled(),false);
      await page.goto(origin+'/past-papers');
      await page.getByRole('status').filter({hasText:'1 matching documents'}).waitFor();
      await page.getByRole('combobox',{name:'Subject',exact:true}).selectOption('maths');
      await page.getByRole('button',{name:/Preview Mathematics 2025/}).click();
      await page.getByRole('combobox',{name:'Possible marking schemes'}).selectOption(variant+'/maths/2025/scheme.pdf');
      await page.getByRole('region',{name:'Selected marking scheme',exact:true}).waitFor();
      assert.equal(await page.locator('iframe[title="Selected marking scheme PDF"]').getAttribute('src'),archive+variant+'/maths/2025/scheme.pdf');
      const answers=page.getByRole('region',{name:'Paper answer workspace'});
      await answers.getByLabel('PDF page count').fill('2');
      await answers.getByRole('button',{name:'Start new answer draft'}).click();
      await answers.getByRole('button',{name:'Add answer box'}).click();
      await answers.getByLabel('Answer box 1',{exact:true}).fill('My working');
      await answers.getByLabel('Box 1 left (%)',{exact:true}).fill('22');
      await answers.getByLabel('Box 1 top (%)',{exact:true}).fill('31');
      await answers.getByRole('button',{name:'Apply position for box 1'}).click();
      await answers.getByRole('button',{name:'Enable positioned PDF editor'}).click();
      await answers.getByText('PDF loaded · 2 pages',{exact:true}).waitFor();
      const rendered=answers.getByRole('img',{name:'Rendered PDF page 1',exact:true});
      await rendered.waitFor();
      assert.equal(await rendered.getAttribute('width'),'1200');
      assert.equal(await rendered.getAttribute('height'),'1600');
      await answers.getByRole('button',{name:'Position answers',exact:true}).click();
      const overlay=answers.getByRole('textbox',{name:'Positioned answer box 1',exact:true});
      await overlay.fill('Direct PDF working');
      assert.equal(await answers.getByLabel('Answer box 1',{exact:true}).inputValue(),'Direct PDF working');
      await answers.getByLabel('Answer box 1',{exact:true}).fill('My working');
      const surface=answers.getByRole('img',{name:'Ink drawing area',exact:true});
      await surface.scrollIntoViewIfNeeded();
      const geometry=await surface.boundingBox();
      assert.ok(geometry);
      await surface.click({position:{x:Math.round(geometry.width*.6),y:Math.round(geometry.height*.7)}});
      await page.waitForFunction(()=>{const inputs=[...document.querySelectorAll('input[type=number]')];const x=inputs.find(e=>e.labels?.[0]?.textContent?.includes('Box 1 left'));const y=inputs.find(e=>e.labels?.[0]?.textContent?.includes('Box 1 top'));return x&&y&&Math.abs(Number(x.value)-60)<1&&Math.abs(Number(y.value)-70)<1;},{},{timeout:5000}).catch(async error=>{throw new Error('PDF placement: '+JSON.stringify({x:await answers.getByLabel('Box 1 left (%)',{exact:true}).inputValue(),y:await answers.getByLabel('Box 1 top (%)',{exact:true}).inputValue(),geometry,after:await surface.boundingBox()})+' '+error.message);});
      await answers.getByLabel('Box 1 left (%)',{exact:true}).fill('22');
      await answers.getByLabel('Box 1 top (%)',{exact:true}).fill('31');
      await answers.getByRole('button',{name:'Apply position for box 1'}).click();
      const detection=answers.getByRole('region',{name:'Automatic answer-field detection'});
      await detection.getByRole('button',{name:'Detect on this PDF page'}).click();
      await detection.getByText('Proposed fields: 1 text boxes and 1 tick boxes.',{exact:true}).waitFor();
      await detection.getByRole('button',{name:'Add detected fields'}).click();
      await detection.getByRole('button',{name:'Clear untouched automatic fields (2)'}).waitFor();
      const fitted=answers.locator('[data-paper-field][data-paper-fitted="true"]');
      assert.equal(await fitted.count(),2);
      for(const field of await fitted.all()){const dimensions=await field.evaluate(element=>({width:element.style.width,height:element.style.height}));assert.match(dimensions.width,/%$/);assert.match(dimensions.height,/%$/);}
      await answers.getByLabel('Box 1 height (%)',{exact:true}).fill('12');
      await answers.getByRole('button',{name:'Apply height for box 1',exact:true}).click();
      assert.equal(await overlay.evaluate(element=>element.parentElement.style.height),'12%');
      assert.equal(await answers.getByLabel('Answer box 1',{exact:true}).inputValue(),'My working');
      page.once('dialog',d=>d.accept());
      await detection.getByRole('button',{name:'Clear untouched automatic fields (2)'}).click();
      await detection.getByText('Untouched automatic fields removed.',{exact:true}).waitFor();
      assert.equal(await answers.getByLabel('Answer box 1',{exact:true}).inputValue(),'My working');
      await answers.getByRole('button',{name:'Insert blank page after this page'}).click();
      const drawing=answers.getByRole('img',{name:'Ink drawing area'});
      await drawing.scrollIntoViewIfNeeded();
      const drawingBounds=await drawing.boundingBox();
      assert.ok(drawingBounds);
      await page.mouse.move(drawingBounds.x+20,drawingBounds.y+20);
      await page.mouse.down();
      await page.mouse.move(drawingBounds.x+50,drawingBounds.y+70,{steps:5});
      await page.mouse.up();
      await answers.getByText('1 readable strokes on this page.',{exact:false}).waitFor();
      const exported=page.waitForEvent('download');
      await answers.getByRole('button',{name:'Download answer JSON'}).click();
      const saved=JSON.parse(await fs.readFile(await (await exported).path(),'utf8'));
      assert.equal(saved.file,examDoc.file);assert.equal(saved.draft.data.boxes[0].value,'My working');
      assert.equal(saved.draft.data.boxes[0].x,22);assert.equal(saved.draft.data.boxes[0].y,31);assert.equal(saved.draft.data.boxes[0].h,12);
      assert.equal(saved.draft.data.pageOrder.length,3);
      assert.match(saved.draft.data.pageOrder[1],/^blank-/);
      assert.equal(saved.draft.data.strokes.length,1);assert.equal(saved.draft.data.strokes[0].page,saved.draft.data.pageOrder[1]);
      await page.getByRole('button',{name:'Close document viewer'}).click();
      await page.getByRole('region',{name:'Recently opened documents'}).getByRole('button').first().click();
      await page.getByRole('region',{name:'Paper answer workspace'}).getByLabel('Import answer JSON').setInputFiles({name:'answers.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
      await answers.getByLabel('Answer box 1',{exact:true}).waitFor();
      assert.equal(await answers.getByLabel('Answer box 1',{exact:true}).inputValue(),'My working');
      await page.evaluate(()=>window.confirm=()=>true);
      await page.getByRole('button',{name:'Close document viewer'}).click();
      await page.getByRole('combobox',{name:'Document type'}).selectOption('scheme');
      await page.getByRole('button',{name:/Preview Mathematics 2025 Marking Scheme/}).waitFor();
      const stored=await page.evaluate(()=>Object.keys(localStorage));
      assert.deepEqual(stored,['studylc-react-preview:'+variant+':paper-recents']);
      const recent=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),stored[0]);
      assert.deepEqual(recent.map(item=>item.file),[examDoc.file]);
      await page.evaluate(key=>localStorage.removeItem(key),stored[0]);
      const gamePage=await page.goto(origin+'/openkrillion/');
      assert.equal(gamePage.status(),200);
      await page.getByRole('region',{name:'OpenKrillion game'}).waitFor();
      await page.getByRole('heading',{name:'OpenKrillion',exact:true}).waitFor();
      await page.getByText('How to play and original guide',{exact:true}).click();
      await page.getByRole('navigation',{name:'Guide contents'}).waitFor();
      for(const reference of referencePages(variant,site.brand,site.origin)){
        const response=await page.goto(origin+reference.path);
        assert.equal(response.status(),200);
        await page.getByRole('navigation',{name:'Study navigation'}).getByRole('link',{name:'Exam preparation'}).waitFor();
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),site.origin+reference.path);
        assert.equal(await page.getByRole('heading',{name:'Reference not available',exact:true}).count(),0);
      }
    }
    if(variant==='hub')assert.equal((await page.request.get(origin+'/scientific-calculator')).status(),404);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpectedRequests, []);
    console.log(`${variant}: built preview served and verified`);
  } finally {
    await context.close();
    await closeServer(server.httpServer);
  }
}

try {
  browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
  for (const [variant, site] of Object.entries(sites)) await checkVariant(variant, site);
} finally {
  await browser?.close();
  await fs.rm(temporary, { recursive: true, force: true });
}
