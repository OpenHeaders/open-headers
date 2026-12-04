/**
 * Bytes as base64, and back, on the host's side of the room's wall,
 * where only a text may cross — what the room's own functions outside
 * the engine write their bytes with and read a script's with. It rests
 * on `btoa` and `atob` alone, which every host has. The library inside
 * the engine has a built-in of the engine's own for the same text
 * (`./inside/engine-base64`).
 */

/** How many bytes are made into a text at once: few enough to be handed to one call. */
const BYTES_AT_ONCE = 1024;

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let at = 0; at < bytes.length; at += BYTES_AT_ONCE) {
    parts.push(String.fromCharCode(...bytes.subarray(at, at + BYTES_AT_ONCE)));
  }
  return btoa(parts.join(''));
}

/** The bytes `text` holds. Throws, as `atob` does, on a text that is no base64. */
export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) bytes[at] = binary.charCodeAt(at);
  return bytes;
}
