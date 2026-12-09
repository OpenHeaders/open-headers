/**
 * A stack that ran out — the one limit a room knows only by word. Two
 * stacks can say it: the engine's own, and the stack of the thread the
 * engine itself runs on (`./room`).
 *
 * The engine's is one engine's, built by this repo, and has one
 * sentence. The thread's is whichever engine the host's thread is: a
 * node host's thread, a worker of any browser a page is opened in. Each
 * says it in words of its own, and nothing but those words tells a
 * thread's stack from a fault on the host's side. So the words are kept
 * here as they were read, each off a thread of that engine while a
 * script went too deep in a room on it. An engine whose words are not
 * here is not guessed at: a script that runs its stack out reads the
 * host-fault sentence there, and the host is told.
 */

/**
 * Whether what the engine threw is its own stack run out. A script can
 * throw the same words; all that follows from them is that its own room
 * stops.
 */
export function engineStackRanOut(name: string, message: string): boolean {
  return name === 'RangeError' && message === 'Maximum call stack size exceeded';
}

/** How each engine a room's thread has been run on says its own stack ran out: a name and a message. */
const SAID_OF_A_THREAD_STACK: readonly (readonly [name: string, message: string])[] = [
  ['RangeError', 'Maximum call stack size exceeded'],
  ['RangeError', 'Maximum call stack size exceeded.'],
  ['InternalError', 'too much recursion'],
];

/** Whether what was thrown on the host's side of the wall is the thread's own stack run out. */
export function threadStackRanOut(fault: unknown): boolean {
  if (!(fault instanceof Error)) return false;
  return SAID_OF_A_THREAD_STACK.some(([name, message]) => fault.name === name && fault.message === message);
}
