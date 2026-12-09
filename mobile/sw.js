const CACHE_NAME = 'simple-study-mobile-v6';
const APP_SHELL = ['./', './index.html', './manifest.json', '../course-spec-feature.js.gz.b64', '../course-spec-feature.css'];
const FEATURE_JS_B64 = new URL('../course-spec-feature.js.gz.b64', self.registration.scope).toString();
const FEATURE_CSS = new URL('../course-spec-feature.css', self.registration.scope).toString();
const PUBLIC_CDN_ORIGINS = new Set(['https://cdn.jsdelivr.net', 'https://sdk.scdn.co']);
const INJECTED_MARKER = '__SIMPLE_STUDY_CURRICULUM_INJECTED__';

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('simple-study-mobile-') && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

function cacheResponse(request, response) {
    const cacheControl = response.headers.get('cache-control') || '';
    if (!response.ok || response.redirected || /(?:^|,)\s*(?:private|no-store)(?=\s|=|,|$)/i.test(cacheControl)) {
        return Promise.resolve();
    }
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
    const cached = await (await caches.open(CACHE_NAME)).match(url);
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

async function injectCurriculumFeatures(response, metadata = {}) {
    if (!response || !response.ok) return response;
    const html = await response.clone().text();
    // A legacy controller may still serve an installed app during React rollout.
    // Forward the new document untouched, retaining the original rollback shell.
    if (/<html\b[^>]*\bdata-surface\s*=\s*["'](?:web|mobile)["']/i.test(html)) {
        metadata.reactShell = true;
        return response;
    }
    if (html.includes(INJECTED_MARKER)) return response;
    let js;
    const cssResponse = await curriculumAsset(FEATURE_CSS);
    if (!cssResponse.ok) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    try { js = await curriculumFeatureSource(); }
    catch (error) { console.warn('App enhancement could not be loaded:', error); return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers }); }
    const css = await cssResponse.text();
    // The parsed specification cache is scoped to the signed-in account.
    js = js.replace(/shared(?: Supabase)? cache/gi, 'your account cache');
    let updated = html;
    if (updated.includes('</head>')) updated = updated.replace('</head>', '<style id="simple-study-course-spec-style">' + css + '</style></head>');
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
    if (req.method !== 'GET' || req.headers.has('authorization')) return;
    const url = new URL(req.url);
    const origin = url.origin;
    if (origin !== self.location.origin && (!PUBLIC_CDN_ORIGINS.has(origin) || req.credentials === 'include')) return;
    // Callbacks and account/API endpoints are network-only, even on our origin.
    // Never replay a cached authorization response or save a one-time credential.
    if (origin === self.location.origin && /^(?:\/mobile)?\/(?:api|auth)(?:\/|$)/i.test(url.pathname)) return;
    if ([...url.searchParams.keys()].some(key => /^(?:auth|code|state|access_token|refresh_token|token|token_hash|id_token|error|error_code|error_description|provider_token|provider_refresh_token)$/i.test(key))) return;

    // React's generated bundles must not pollute or be replayed from the
    // legacy cache during an installed-app transition.
    if (origin === self.location.origin && /^\/assets\//.test(url.pathname)) return;
    if (origin === self.location.origin && /^\/mobile\/(?:react-preview-sw\.js|icon-(?:192|512)\.png)$/.test(url.pathname)) return;

    const cachePromise = caches.open(CACHE_NAME);
    if (origin === self.location.origin && url.pathname === '/mobile/manifest.json' && !url.search) {
        // An old controller may still own the new preview. Give the browser
        // the current manifest online, but keep the installed legacy manifest
        // available for offline rollback. The preview has a different app ID.
        event.respondWith((async () => {
            try {
                const response = await fetch(req);
                if (response.ok && !response.redirected) {
                    try {
                        const manifest = await response.clone().json();
                        if (manifest.id === '/mobile/' && manifest.scope === '/mobile/'
                            && manifest.start_url === '/mobile/'
                            && Array.isArray(manifest.icons)
                            && manifest.icons.some(icon => icon && icon.src === '/icon.svg')) {
                            event.waitUntil(cacheResponse(req, response));
                        }
                    } catch { /* Never cache invalid or unexpected manifests. */ }
                }
                return response;
            } catch (error) {
                const cached = await (await cachePromise).match(req);
                if (!cached) throw error;
                return cached;
            }
        })());
        return;
    }

    if (req.mode === 'navigate' || req.destination === 'document') {
        event.respondWith((async () => {
            try {
                const response = await fetch(req);
                const metadata = {};
                const enhanced = await injectCurriculumFeatures(response, metadata);
                // Neither callback/query documents nor a React shell belong in
                // the legacy app-shell cache. Keep rollback data intact.
                if (!url.search && !metadata.reactShell && !response.redirected) event.waitUntil(cacheResponse(req, enhanced));
                return enhanced;
            } catch (error) {
                const cache = await cachePromise;
                const cached = (!url.search && await cache.match(req)) || await cache.match('./index.html');
                if (!cached) throw error;
                return injectCurriculumFeatures(cached.clone());
            }
        })());
        return;
    }

    const cachedResponse = cachePromise.then(cache => cache.match(req));
    const networkResponse = fetch(req).then(response => {
        event.waitUntil(cacheResponse(req, response));
        return response;
    });
    event.waitUntil(networkResponse.catch(() => {}));
    event.respondWith(cachedResponse.then(cached => cached || networkResponse));
});