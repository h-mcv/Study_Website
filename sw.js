const CACHE_NAME = 'simple-study-v4';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon.svg', './course-spec-feature.js.gz.b64', './course-spec-feature.css', './music-flashcards.js', './music-flashcards.css'];
const FEATURE_JS_B64 = new URL('./course-spec-feature.js.gz.b64', self.registration.scope).toString();
const FEATURE_CSS = new URL('./course-spec-feature.css', self.registration.scope).toString();
const MUSIC_JS = new URL('./music-flashcards.js', self.registration.scope).toString();
const MUSIC_CSS = new URL('./music-flashcards.css', self.registration.scope).toString();
const INJECTED_MARKER = '__SIMPLE_STUDY_CURRICULUM_INJECTED__';

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('simple-study-') && !k.startsWith('simple-study-mobile-') && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

function cacheResponse(request, response) {
    // Clone synchronously, before any asynchronous cache operation can allow
    // the browser to consume the original response body.
    let copy;
    try { copy = response.clone(); }
    catch (error) { return Promise.resolve(); }
    return caches.open(CACHE_NAME)
        .then(cache => cache.put(request, copy))
        .catch(error => console.warn('App cache write failed:', error));
}

async function curriculumAsset(url) {
    const cached = await caches.match(url);
    if (cached) return cached;
    const response = await fetch(url);
    if (response.ok) void cacheResponse(url, response);
    return response;
}

async function curriculumFeatureSource() {
    if (typeof DecompressionStream !== 'function') throw new Error('This browser does not support compressed curriculum assets.');
    const response = await curriculumAsset(FEATURE_JS_B64);
    if (!response.ok) throw new Error('Could not load curriculum enhancement.');
    const encoded = (await response.text()).trim();
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
}

async function musicFeatureSource() {
    const response = await curriculumAsset(MUSIC_JS);
    if (!response.ok) throw new Error('Could not load music flashcard enhancement.');
    return await response.text();
}

async function injectCurriculumFeatures(response) {
    if (!response || !response.ok) return response;
    const html = await response.text();
    if (html.includes(INJECTED_MARKER)) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    let js;
    const cssResponse = await curriculumAsset(FEATURE_CSS);
    const musicCssResponse = await curriculumAsset(MUSIC_CSS);
    if (!cssResponse.ok || !musicCssResponse.ok) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    let musicJs;
    try { [js, musicJs] = await Promise.all([curriculumFeatureSource(), musicFeatureSource()]); }
    catch (error) { console.warn('App enhancement could not be loaded:', error); return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers }); }
    const css = await cssResponse.text();
    const musicCss = await musicCssResponse.text();
    // The parsed specification cache is scoped to the signed-in account.
    js = js.replace(/shared(?: Supabase)? cache/gi, 'your account cache');
    js += '\n/* Music flashcards extension */\n' + musicJs;
    let updated = html;
    // Private MP3s are served from this project's Supabase Storage origin.
    // CSP otherwise inherits default-src 'self' and blocks the audio element.
    updated = updated.replace(/(img-src[^;]*;)/, "$1\\n        media-src 'self' blob: https://rlwfxvnwekkyfslxltus.supabase.co;");
    if (updated.includes('</head>')) updated = updated.replace('</head>', '<style id="simple-study-course-spec-style">' + css + '</style><style id="simple-study-music-style">' + musicCss + '</style></head>');
    const markers = ['\n            render();\n            handleSpotifyCallback();', '\n            render();\n            examArchiveLoadManifest();', '\n            render();'];
    let at = -1;
    for (const marker of markers) { at = updated.lastIndexOf(marker); if (at >= 0) break; }
    if (at < 0) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    updated = updated.slice(0, at) + '\n/* ' + INJECTED_MARKER + ' */\n' + js + '\n' + "\n/* Keep curriculum context compact in every 12-question generation request.\n   The full specification is parsed and cached separately; only a handful of\n   concise descriptors are passed alongside source flashcards. */\nif (typeof curriculumBuildGuidance === 'function') {\n    const __buildCurriculumGuidance = curriculumBuildGuidance;\n    curriculumBuildGuidance = function(cards) {\n        const ranked = __buildCurriculumGuidance(cards) || [];\n        const compact = [], seenParents = new Set();\n        for (const item of ranked) {\n            if (compact.length >= 8) break;\n            const parentId = String(item.outcomeId || item.id || '');\n            const includeOfficial = !seenParents.has(parentId);\n            const entry = {\n                id: item.id,\n                text: String(item.text || '').slice(0, 260),\n                officialText: includeOfficial ? String(item.officialText || '').slice(0, 360) : '',\n                section: String(item.section || '').slice(0, 100),\n                strand: String(item.strand || '').slice(0, 80),\n                dimension: item.dimension || 'understanding'\n            };\n            if (JSON.stringify(compact.concat(entry)).length <= 6200) {\n                compact.push(entry);\n                seenParents.add(parentId);\n            }\n        }\n        return compact;\n    };\n}" + '\n' + updated.slice(at);
    const headers = new Headers(response.headers);
    headers.delete('content-length'); headers.delete('content-encoding'); headers.delete('content-range');
    headers.delete('etag'); headers.delete('last-modified');
    headers.set('content-type', 'text/html; charset=utf-8');
    return new Response(updated, { status: response.status, statusText: response.statusText, headers });
}

// Network-first for app documents; inject curriculum-aware enhancements inside the existing app IIFE.
self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    if (req.mode === 'navigate' || req.destination === 'document') {
        event.respondWith((async () => {
            try {
                const response = await fetch(req);
                const enhanced = await injectCurriculumFeatures(response.clone());
                void cacheResponse(req, enhanced);
                return enhanced;
            } catch (error) {
                const cached = await caches.match(req) || await caches.match('./index.html');
                if (!cached) throw error;
                return injectCurriculumFeatures(cached.clone());
            }
        })());
        return;
    }

    event.respondWith(caches.match(req).then(cached => {
        const fetchPromise = fetch(req).then(res => {
            if (res.ok) void cacheResponse(req, res);
            return res;
        }).catch(() => cached);
        return cached || fetchPromise;
    }));
});