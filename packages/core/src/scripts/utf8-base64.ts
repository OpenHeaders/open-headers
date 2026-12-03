/**
 * UTF-8 text → base64, written out by hand: the runner core lives in
 * runtimes that have `btoa` and no encoder of the platform's, so the
 * bytes are made here. They are the bytes every platform encoder
 * writes — a surrogate with no partner becomes U+FFFD.
 */

const REPLACEMENT = 0xfffd;

/** The UTF-8 bytes of one code point, one character a byte. */
function bytesOf(point: number): string {
  if (point < 0x80) return String.fromCharCode(point);
  if (point < 0x800) return String.fromCharCode(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
  if (point < 0x10000) {
    return String.fromCharCode(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
  }
  return String.fromCharCode(
    0xf0 | (point >> 18),
    0x80 | ((point >> 12) & 0x3f),
    0x80 | ((point >> 6) & 0x3f),
    0x80 | (point & 0x3f),
  );
}

export function utf8ToBase64(text: string): string {
  let binary = '';
  for (let index = 0; index < text.length; index += 1) {
    const point = text.codePointAt(index) ?? REPLACEMENT;
    // A pair read as one code point took the next unit with it.
    if (point > 0xffff) index += 1;
    binary += bytesOf(point >= 0xd800 && point <= 0xdfff ? REPLACEMENT : point);
  }
  return btoa(binary);
}
