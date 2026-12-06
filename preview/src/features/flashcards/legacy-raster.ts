/** Accept inline legacy raster assets without loading arbitrary URLs or markup. */
export function legacyRasterUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 4_000_000) return null;
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const encoded = match[2];
  if (!encoded || encoded.length % 4 !== 0) return null;
  const bytes = atob(encoded.slice(0, 16));
  switch (match[1]) {
    case 'png': return bytes.startsWith('\x89PNG\r\n\x1a\n') ? value : null;
    case 'jpeg': return bytes.startsWith('\xff\xd8\xff') ? value : null;
    case 'gif': return /^GIF8[79]a/.test(bytes) ? value : null;
    case 'webp': return bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP' ? value : null;
    default: return null;
  }
}
