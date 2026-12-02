/**
 * The memory one room's engine lives in — a memory object with the
 * limit as its maximum, that notes when the engine asked to grow past
 * it and was refused.
 *
 * That note is how a room knows its memory ran out. The engine's own
 * word for it is no sound signal: an engine with no memory left cannot
 * make its error and throws `null`, and a script can throw the engine's
 * words itself.
 */

import { ENGINE_START_BYTES } from '../limits';

const WASM_PAGE_BYTES = 65536;

function pagesOf(bytes: number): number {
  return Math.floor(bytes / WASM_PAGE_BYTES);
}

export class RoomMemory extends WebAssembly.Memory {
  #refusedGrowth = false;

  /** A memory object the engine starts in, that grows to `maximumBytes` and no further. */
  constructor(maximumBytes: number) {
    super({ initial: pagesOf(ENGINE_START_BYTES), maximum: pagesOf(maximumBytes) });
  }

  /** Whether the engine asked for more than the maximum allows. */
  get refusedGrowth(): boolean {
    return this.#refusedGrowth;
  }

  override grow(delta: number): number {
    try {
      return super.grow(delta);
    } catch (refusal) {
      this.#refusedGrowth = true;
      throw refusal;
    }
  }
}
