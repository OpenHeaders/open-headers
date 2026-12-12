/**
 * Workspace-tree runtime — the follow of a re-made engine. Writes the
 * server did not accept leave a workspace by log surgery (the oracle's
 * `sync/refusal/undo.ts`): the engine is re-made from what is left and
 * no envelope says so, so no write's follow runs. The tree is flushed
 * here instead, and the pending draft gains the undo's mark — every
 * reader of the draft then says it. Where the flush leaves nothing to
 * commit the draft is spent, as after any pass that leaves none
 * (`local-work.ts`). Under `auto` the commit is asked at once, ahead of
 * a later write's.
 */

import { countDirtyFiles, isUndoIntent, isWorkspaceRepo } from '../../git';
import type { OpenBinding, RuntimeCtx } from './core';

export function followRemade(ctx: RuntimeCtx, binding: OpenBinding): void {
  if (binding.closed) return;
  ctx.enqueue(binding, async () => {
    const flushed = await binding.materializer.flush();
    if (flushed.held === undefined && !(await uncommittedWorkLeft(ctx, binding))) {
      ctx.drainIntents(binding);
    } else {
      if (!binding.intents.some(isUndoIntent)) binding.intents.push({ undone: true });
      if ((binding.record.commitCadence ?? 'off') === 'auto') ctx.enqueueAutoCommit(binding, 'undo');
    }
    await ctx.publishGitStatus(binding);
  });
}

/** Whether the folder holds work no commit has — a folder git cannot be asked about reads as holding some. */
async function uncommittedWorkLeft(ctx: RuntimeCtx, binding: OpenBinding): Promise<boolean> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return true;
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return true;
  return (await countDirtyFiles(ctx.gitRun, rootDir)) !== 0;
}
