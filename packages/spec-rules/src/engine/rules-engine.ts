/**
 * The engine as the rules' room loads it — one module, so the room
 * fetches the engine as one file on its first ask whatever that ask is:
 * a text to check (`./lint`), or the rules file to be read by itself
 * (`./rules-file-standing`).
 */

export { lintSpecText } from './lint';
export { rulesFileStanding } from './rules-file-standing';
