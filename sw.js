const CACHE_NAME = 'simple-study-v2';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon.svg', './course-spec-feature.js', './course-spec-feature.css'];
const FEATURE_JS = new URL('../course-spec-feature.js', self.registration.scope).toString();
const FEATURE_CSS = new URL('../course-spec-feature.css', self.registration.scope).toString();
const INJECTED_MARKER = '__SIMPLE_STUDY_CURRICULUM_INJECTED__';

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

async function curriculumAsset(url) {
    const cached = await caches.match(url);
    if (cached) return cached;
    const response = await fetch(url);
    if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(url, response.clone()));
    return response;
}

async function injectCurriculumFeatures(response) {
    if (!response || !response.ok) return response;
    const html = await response.text();
    if (html.includes(INJECTED_MARKER)) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    const [jsResponse, cssResponse] = await Promise.all([curriculumAsset(FEATURE_JS), curriculumAsset(FEATURE_CSS)]);
    if (!jsResponse.ok || !cssResponse.ok) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    const [js, css] = await Promise.all([jsResponse.text(), cssResponse.text()]);
    let updated = html;
    if (updated.includes('</head>')) updated = updated.replace('</head>', '<style id="simple-study-course-spec-style">' + css + '</style></head>');
    const markers = ['\n            render();\n            handleSpotifyCallback();', '\n            render();\n            examArchiveLoadManifest();', '\n            render();'];
    let at = -1;
    for (const marker of markers) { at = updated.lastIndexOf(marker); if (at >= 0) break; }
    if (at < 0) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    updated = updated.slice(0, at) + '\n/* ' + INJECTED_MARKER + ' */\n' + js + '\n' + updated.slice(at);
    const headers = new Headers(response.headers);
    headers.delete('content-length'); headers.delete('content-encoding'); headers.delete('content-range');
    headers.delete('etag'); headers.delete('last-modified');
    headers.set('content-type', 'text/html; charset=utf-8');
    return new Response(updated, { status: response.status, statusText: response.statusText, headers });
}

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    if (req.mode === 'navigate' || req.destination === 'document') {
        event.respondWith((async () => {
            try {
                const response = await fetch(req);
                const enhanced = await injectCurriculumFeatures(response.clone());
                caches.open(CACHE_NAME).then(cache => cache.put(req, enhanced.clone()));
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
            if (res.ok) caches.open(CACHE_NAME).then(cache => cache.put(req, res.clone()));
            return res;
        }).catch(() => cached);
        return cached || fetchPromise;
    }));
});