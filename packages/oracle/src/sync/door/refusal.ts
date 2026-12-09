/**
 * What a refusal says, in the words a page shows and a log keeps — one
 * sentence for a decision about a person, whichever place refuses them,
 * and one for a record no person may write.
 */

/** `asked` is the act or the capability that was not held. */
export function permissionDeniedWords(asked: string, reason: string, workspaceId?: string): string {
  const where = workspaceId ? ` on ${workspaceId}` : '';
  return `permission denied: ${asked}${where} (${reason})`;
}

export function serverAloneWords(kind: string): string {
  return `${kind} is the server's alone to write`;
}
