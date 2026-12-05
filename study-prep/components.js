import {escape as h} from './model.js';

export const options = (values, selected) => values.map(([value, name]) =>
    `<option value="${h(value)}"${String(value) === String(selected) ? ' selected' : ''}>${h(name)}</option>`).join('');
export const button = (label, action, attrs = '') =>
    `<button type="button" class="button" data-prep-action="${action}" ${attrs}>${h(label)}</button>`;
export function field(name,control) {
    const label = h(name);
    const labelled = control.replace(/^<(input|select|textarea)\b/, `<$1 aria-label="${label}"`);
    return `<label class="prep-field"><span>${label}</span>${labelled}</label>`;
}
export const input = (name, type = 'text', attrs = '') => `<input name="${name}" type="${type}" ${attrs}>`;
export const select = (name, values, selected, attrs = '') => `<select name="${name}" ${attrs}>${options(values, selected)}</select>`;
export const textarea = (name, attrs = '') => `<textarea name="${name}" rows="4" ${attrs}></textarea>`;
export const submit = name => `<button class="button primary" type="submit">${h(name)}</button>`;
export function external(name,url) {
    try {
        const link = new URL(url);
        if (['https:','http:'].includes(link.protocol)) return `<a href="${h(link.href)}" target="_blank" rel="noopener noreferrer">${h(name)}</a>`;
    } catch { /* Missing or invalid external address. */ }
    return '';
}
export function status(element, message) {
    element.querySelector('.prep-status').textContent = message;
}
export function download(name, body, type) {
    const url = URL.createObjectURL(new Blob([body], {type}));
    const anchor = Object.assign(document.createElement('a'), {href:url, download:name});
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function speak(text, lang, rate) {
    const voice = window.speechSynthesis?.getVoices().find(voice => voice.lang.toLowerCase().split('-')[0] === lang.split('-')[0]);
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) throw new Error('Speech playback is unavailable in this browser.');
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = lang;
    line.rate = rate;
    if (voice) line.voice = voice;
    window.speechSynthesis.speak(line);
}

export async function compressedPhoto(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12_000_000) {
        throw new Error('Choose a JPG, PNG or WebP under 12 MB.');
    }
    const bitmap = await createImageBitmap(file);
    try {
        const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        for (const quality of [.8,.65,.5,.35]) {
            const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
            if (data.length < 170000) return {inlineData: {mimeType:'image/jpeg', data}};
        }
        throw new Error('This photo is still too large. Crop to a single answer.');
    } finally { bitmap.close(); }
}
