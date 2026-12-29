/**
 * useGitBranchActions — the branch verbs ONE implementation, shared by
 * every surface that offers them (the Git window's ref rail, the top
 * bar's branch widget): Checkout (the wrapped switch with the §6.2
 * dirty prompt; a remote-tracking row checks out its local branch or
 * creates the tracking branch; a commit of the log and a tag check out
 * as a detached HEAD through the same prompt), New Branch from… (the dialog), Merge
 * into Current (the Phase 4 machinery on a local or remote-tracking
 * ref — never raw `git merge`), Update (fast-forward a NON-current
 * branch from its upstream), Update Project (pull the current branch),
 * Push (the Push window over the current branch), Fetch, Delete of a
 * branch or a tag with the Restore toast, a tag's own Push (that one
 * tag, no dialog), New Tag at a commit (the dialog),
 * Checkout Tag or Revision (the dialog — a ref by its row, a commit by
 * the start of its hash), Manage
 * Remotes (the Git Remotes dialog), and a remote's own Edit and Remove
 * (the Define Remote form and the confirm — `use-remote-ops`).
 * A Pull or a Merge asks before it writes — about uncommitted work in a
 * file it is about to write, and about a value both sides changed —
 * through the shared answers (`use-pass-answers`).
 * Mutations go through the bridge and come back as
 * `workspaceTreeGitStatus` frames — nothing here refetches by hand.
 * The hook owns the dialogs' state and hands back their elements for
 * the caller to mount; they center on the window, wherever they are
 * opened from.
 */

import {
  hostBridge,
  type WorkspaceTreeDeleteBranchWire,
  type WorkspaceTreeDeleteTagWire,
  type WorkspaceTreeGitOperationWire,
  type WorkspaceTreePushTagWire,
  type WorkspaceTreeRefWire,
} from '@openheaders/core/bridge';
import { App as AntApp, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { GIT_OPERATION_ABORTS } from '../git-operation';
import {
  committedLocalNotice,
  fetchFailureLine,
  integrationRefusalDetail,
  keptLocalNotice,
  leftOutNotice,
} from '../kept-local';
import PushCommitsModal from '../push/PushCommitsModal';
import { pushTagsSaid } from '../push/push-tags-said';
import type { PushTagsChoice } from '../push/push-window-model';
import PushRejectedModal from '../push/PushRejectedModal';
import CheckoutRevisionModal from '../rail/CheckoutRevisionModal';
import CreateBranchModal from '../rail/CreateBranchModal';
import CreateTagModal from '../rail/CreateTagModal';
import RemotesModal from '../remotes/RemotesModal';
import { useRemoteOps } from '../remotes/use-remote-ops';
import SwitchBranchModal, { type SwitchBranchPrompt, type SwitchDirtyChoice } from '../rail/SwitchBranchModal';
import { isFullCommitSha, shortSha } from '../short-sha';
import { type GitWorkSign, useGitWork } from '../use-git-work';
import { passAnswersSign, usePassAnswers } from '../use-pass-answers';

export interface GitBranchActionsOptions {
  workspaceId: string;
  /** The checked-out branch; null on a detached or unborn HEAD. */
  currentRef: string | null;
  /** The known refs — a start point that resolves here rides the verb by name (a full sha by itself); otherwise HEAD. */
  refs: readonly WorkspaceTreeRefWire[];
  /** A local branch was deleted — the caller drops any selection or scope naming it. */
  onBranchDeleted?: (branch: string) => void;
}

export interface GitBranchBusy {
  switching: boolean;
  merge: boolean;
  update: boolean;
  fetch: boolean;
  pull: boolean;
  push: boolean;
  /**
   * A checkout, fetch, pull, merge, update, push, delete or restore sent
   * with no dialog up is at the host right now — not while one of them
   * waits on the person's answer, and not one a dialog's own button sent.
   */
  working: boolean;
}

export interface GitBranchActions {
  checkout: (branch: string) => void;
  checkoutRemote: (ref: string) => void;
  /** Checkout Revision — a detached HEAD at a full commit sha, through the dirty prompt. */
  checkoutRevision: (sha: string) => void;
  /** A tag's checkout — a detached HEAD at the commit the tag names, through the dirty prompt. */
  checkoutTag: (tag: string) => void;
  /** The Checkout Tag or Revision dialog — a ref picked from its rows, or a commit by the start of its hash. */
  checkoutTagOrRevision: () => void;
  /** The New Branch dialog anchored at a ref name or a full commit sha; null = the current branch. */
  newBranchFrom: (ref: string | null) => void;
  /** The New Tag dialog at a full commit sha. */
  newTagAt: (sha: string) => void;
  mergeIntoCurrent: (ref: string) => void;
  updateBranch: (branch: string) => void;
  deleteBranch: (branch: string) => void;
  /** Delete a local tag; the toast offers it back. */
  deleteTag: (tag: string) => void;
  /** Send one tag to the remote — the tag alone, no branch with it; the toast names the remote. */
  pushTag: (tag: string) => void;
  /** End the git operation in progress (one started outside the app) with git's own abort, behind a confirm. */
  abortOperation: (operation: WorkspaceTreeGitOperationWire) => void;
  fetch: () => void;
  pull: () => void;
  push: () => void;
  /** The Git Remotes dialog. */
  manageRemotes: () => void;
  /** The Define Remote form on the remote of that name. */
  editRemote: (name: string) => void;
  /** Remove the remote of that name, asked first. */
  removeRemote: (name: string) => void;
  busy: GitBranchBusy;
  /** The New Branch, New Tag, dirty-switch, Push, Remotes, uncommitted-work and conflict dialogs — mount once in the caller's tree. */
  dialogs: React.ReactNode;
}

/** `origin/feature/x` → `feature/x`: the local name a remote-tracking checkout creates. */
export function localNameOfRemoteRef(ref: string): string {
  const cut = ref.indexOf('/');
  return cut === -1 ? ref : ref.slice(cut + 1);
}

export function useGitBranchActions(options: GitBranchActionsOptions): GitBranchActions {
  const { workspaceId, currentRef, refs, onBranchDeleted } = options;
  const t = useT();
  const { token } = theme.useToken();
  const { notification, modal } = AntApp.useApp();

  const [createFrom, setCreateFrom] = useState<string | null>(null);
  const [switchPrompt, setSwitchPrompt] = useState<SwitchBranchPrompt | null>(null);
  const [switching, setSwitching] = useState(false);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [fetchBusy, setFetchBusy] = useState(false);
  const [pullBusy, setPullBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushOpen, setPushOpen] = useState(false);
  const [pushRejected, setPushRejected] = useState(false);
  const [remotesOpen, setRemotesOpen] = useState(false);
  const [tagAt, setTagAt] = useState<string | null>(null);
  const [revisionOpen, setRevisionOpen] = useState(false);
  const answers = usePassAnswers();
  const remoteOps = useRemoteOps(workspaceId);
  // A verb at the host, named and counted (`use-git-work`): a pass's own
  // questions sit between its calls, and the surface shows work only
  // while one is out. A call a dialog's own button sent — the dirty
  // prompt's choice, the Push window's Push, the abort's confirm, an
  // answer from the conflicts step — is named and not counted.
  const { atHost, working } = useGitWork();

  const failure = (err: unknown): string => (err instanceof Error ? err.message : String(err));

  // What a pull or a merge did with the person's own work: a file both
  // sides changed kept its local bytes, uncommitted work in a file the
  // pass wrote was committed first, part of the incoming change was left
  // out — each a toast of its own.
  const sayLocalWork = (result: {
    keptLocal?: string[];
    committedLocal?: string[];
    skipped?: { path: string }[];
  }): void =>
    answers.say((nameOf) => {
      const kept = keptLocalNotice(result.keptLocal, t, nameOf);
      if (kept !== null) notification.warning({ title: kept, duration: 8 });
      const first = committedLocalNotice(result.committedLocal, t, nameOf);
      if (first !== null) notification.info({ title: first, duration: 8 });
      const leftOut = leftOutNotice(result.skipped, t, nameOf);
      if (leftOut !== null) notification.warning({ title: leftOut, duration: 0 });
    });

  // Checkout (§6): the wrapped switch; a dirty tree answers `dirty`
  // with the count and the §6.2 prompt re-enters the verb with the
  // user's choice. The status frame moves the star. The target is a
  // branch name or a full commit sha, which reads short in the words —
  // or by the name it was reached through (a tag's).
  const switchTo = async (target: string, dirtyAction?: SwitchDirtyChoice, named?: string): Promise<void> => {
    if (switching) return;
    setSwitching(true);
    const branch = named ?? (isFullCommitSha(target) ? shortSha(target) : target);
    try {
      const result = await atHost(
        t('workbench.gitLog.working.checkout', { branch }),
        () =>
          hostBridge.call('oh.workspaceTree.switchBranch', {
            workspaceId,
            branch: target,
            ...(dirtyAction !== undefined ? { dirtyAction } : {}),
          }),
        dirtyAction !== undefined ? 'dialog' : 'surface',
      );
      if (result.ok) {
        setSwitchPrompt(null);
        if (result.switched) {
          notification.info({ title: t('workbench.gitLog.switch.checkedOut', { branch }), duration: 5 });
        }
      } else if (result.reason === 'dirty') {
        setSwitchPrompt({ target, branch, dirtyFiles: result.dirtyFiles ?? 0 });
      } else {
        setSwitchPrompt(null);
        // A name or a hash the repository does not hold answers with the text itself: said in words.
        const detail =
          result.reason === 'unknown-branch' ? t('workbench.gitLog.goTo.notFound') : (result.detail ?? result.reason);
        notification.error({ title: t('workbench.gitLog.switch.failed', { branch, detail }) });
      }
    } catch (err) {
      setSwitchPrompt(null);
      notification.error({ title: t('workbench.gitLog.switch.failed', { branch, detail: failure(err) }) });
    } finally {
      setSwitching(false);
    }
  };

  // A remote-tracking row: the reference checks out the local branch of the
  // same name when it exists, otherwise creates it tracking the remote.
  const checkoutRemote = async (ref: string): Promise<void> => {
    const local = localNameOfRemoteRef(ref);
    if (refs.some((row) => row.kind === 'local' && row.name === local)) {
      await switchTo(local);
      return;
    }
    try {
      const result = await atHost(t('workbench.gitLog.working.checkout', { branch: local }), () =>
        hostBridge.call('oh.workspaceTree.createBranch', { workspaceId, branch: local, from: ref, checkout: true }),
      );
      if (result.ok) {
        notification.info({
          title: t('workbench.gitLog.createBranch.checkedOut', { branch: result.branch, from: ref }),
          duration: 5,
        });
      } else {
        notification.error({
          title: t('workbench.gitLog.createBranch.failed', { detail: result.detail ?? result.reason }),
        });
      }
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.createBranch.failed', { detail: failure(err) }) });
    }
  };

  // Merge into Current (§6): the Phase 4 machinery on a local or
  // remote-tracking ref — never raw `git merge`. A no-base merge
  // (shallow clone, unrelated histories) says why, like pull's toast.
  const mergeIntoCurrent = async (ref: string): Promise<void> => {
    if (mergeBusy) return;
    setMergeBusy(true);
    const branch = currentRef ?? 'HEAD';
    try {
      const result = await answers.run({ kind: 'merge', ref }, (given) =>
        atHost(
          t('workbench.gitLog.working.merge', { ref }),
          () => hostBridge.call('oh.workspaceTree.mergeBranch', { workspaceId, ref, ...given }),
          passAnswersSign(given),
        ),
      );
      if (result === null) return;
      if (!result.ok) {
        notification.error({
          title: t('workbench.gitLog.merge.failed', { ref, detail: integrationRefusalDetail(result, t) }),
        });
      } else if (result.upToDate) {
        notification.info({ title: t('workbench.gitLog.merge.upToDate', { ref, branch }), duration: 5 });
      } else if (result.history !== undefined) {
        notification.warning({
          title: t(
            result.history === 'shallow' ? 'workbench.gitLog.merge.doneShallow' : 'workbench.gitLog.merge.doneUnrelated',
            { ref, branch },
          ),
          duration: 8,
        });
      } else {
        notification.success({
          title: t('workbench.gitLog.merge.done', { ref, branch, sha: shortSha(result.sha) }),
          duration: 5,
        });
      }
      if (result.ok && !result.upToDate) sayLocalWork(result);
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.merge.failed', { ref, detail: failure(err) }) });
    } finally {
      setMergeBusy(false);
    }
  };

  const updateBranch = async (branch: string): Promise<void> => {
    if (updateBusy) return;
    setUpdateBusy(true);
    try {
      const result = await atHost(t('workbench.gitLog.working.update', { branch }), () =>
        hostBridge.call('oh.workspaceTree.updateBranch', { workspaceId, branch }),
      );
      if (!result.ok) {
        notification.error({
          title:
            result.reason === 'no-upstream'
              ? t('workbench.gitLog.updateBranch.noUpstream', { branch })
              : t('workbench.gitLog.updateBranch.failed', { branch, detail: result.detail ?? result.reason }),
        });
      }
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.updateBranch.failed', { branch, detail: failure(err) }) });
    } finally {
      setUpdateBusy(false);
    }
  };

  // The way out of a git operation started outside the app: git's own abort, asked first — what was
  // resolved in it so far is given up. The status frame that follows clears the widget's reading.
  const abortOperation = (operation: WorkspaceTreeGitOperationWire): void => {
    const label = t(GIT_OPERATION_ABORTS[operation]);
    modal.confirm({
      title: label,
      content: t('workbench.gitBranch.abort.confirmBody'),
      okText: label,
      okButtonProps: { danger: true, 'data-testid': 'git-abort-operation-ok' },
      cancelText: t('workbench.gitLog.modal.cancel'),
      onOk: async () => {
        try {
          const result = await atHost(
            label,
            () => hostBridge.call('oh.workspaceTree.abortOperation', { workspaceId }),
            'dialog',
          );
          if (result.ok) notification.success({ title: t('workbench.gitBranch.abort.done') });
          else {
            notification.error({
              title: t('workbench.gitBranch.abort.failed', { detail: result.detail ?? result.reason }),
            });
          }
        } catch (err) {
          notification.error({ title: t('workbench.gitBranch.abort.failed', { detail: failure(err) }) });
        }
      },
    });
  };

  // A delete's toast offers the thing back: one press, and the toast goes.
  const restoreButton = (key: string, testId: string, restore: () => Promise<unknown>): React.ReactNode => (
    <button
      type="button"
      onClick={() => {
        notification.destroy(key);
        void restore();
      }}
      data-testid={testId}
      style={{
        border: 'none',
        background: 'transparent',
        color: token.colorPrimary,
        cursor: 'pointer',
        padding: 0,
        fontSize: 13,
      }}
    >
      {t('workbench.gitLog.deleteBranch.restore')}
    </button>
  );

  const deleteBranch = async (branch: string): Promise<void> => {
    let result: WorkspaceTreeDeleteBranchWire;
    try {
      result = await atHost(t('workbench.gitLog.working.deleteBranch', { branch }), () =>
        hostBridge.call('oh.workspaceTree.deleteBranch', { workspaceId, branch }),
      );
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.deleteBranch.failed', { detail: failure(err) }) });
      return;
    }
    if (!result.ok) {
      notification.error({
        title: t('workbench.gitLog.deleteBranch.failed', { detail: result.detail ?? result.reason }),
      });
      return;
    }
    onBranchDeleted?.(branch);
    const key = `git-branch-deleted-${branch}`;
    notification.info({
      key,
      title: t('workbench.gitLog.deleteBranch.deleted', { branch }),
      duration: 8,
      btn: restoreButton(key, 'git-tool-restore-branch', () =>
        atHost(t('workbench.gitLog.working.restoreBranch', { branch }), () =>
          hostBridge.call('oh.workspaceTree.createBranch', {
            workspaceId,
            branch,
            from: result.sha,
            checkout: false,
          }),
        ),
      ),
    });
  };

  // A tag checks out as the commit it names — a detached HEAD, said by the tag's name.
  const checkoutTag = async (tag: string): Promise<void> => {
    const sha = refs.find((ref) => ref.kind === 'tag' && ref.name === tag)?.sha;
    if (sha !== undefined) await switchTo(sha, undefined, tag);
  };

  // Restore mints the tag at the object it named, so an annotated tag comes back whole.
  const deleteTag = async (name: string): Promise<void> => {
    let result: WorkspaceTreeDeleteTagWire;
    try {
      result = await atHost(t('workbench.gitLog.working.deleteTag', { name }), () =>
        hostBridge.call('oh.workspaceTree.deleteTag', { workspaceId, name }),
      );
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.deleteTag.failed', { detail: failure(err) }) });
      return;
    }
    if (!result.ok) {
      notification.error({ title: t('workbench.gitLog.deleteTag.failed', { detail: result.detail ?? result.reason }) });
      return;
    }
    const key = `git-tag-deleted-${name}`;
    notification.info({
      key,
      title: t('workbench.gitLog.deleteTag.deleted', { name }),
      duration: 8,
      btn: restoreButton(key, 'git-tool-restore-tag', () =>
        atHost(t('workbench.gitLog.working.restoreTag', { name }), () =>
          hostBridge.call('oh.workspaceTree.createTag', { workspaceId, name, sha: result.sha }),
        ),
      ),
    });
  };

  // A tag rides no branch's push: it goes by itself, and the host says which remote took it — or already
  // held it. A tag the remote holds at another commit is refused, never forced.
  const pushTag = async (name: string): Promise<void> => {
    let result: WorkspaceTreePushTagWire;
    try {
      result = await atHost(t('workbench.gitLog.working.pushTag', { name }), () =>
        hostBridge.call('oh.workspaceTree.pushTag', { workspaceId, name }),
      );
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.pushTag.failed', { detail: failure(err) }) });
      return;
    }
    if (result.ok) {
      const said = { name: result.name, remote: result.remote };
      if (result.pushed) notification.success({ title: t('workbench.gitLog.pushTag.pushed', said), duration: 5 });
      else notification.info({ title: t('workbench.gitLog.pushTag.upToDate', said), duration: 5 });
      return;
    }
    const detail =
      result.reason === 'exists'
        ? t('workbench.gitLog.pushTag.exists', { name })
        : result.reason === 'no-remote'
          ? t('workbench.gitLog.fetch.noRemote')
          : result.reason === 'several-remotes'
            ? t('workbench.gitLog.pushTag.severalRemotes')
            : (result.detail ?? result.reason);
    notification.error({ title: t('workbench.gitLog.pushTag.failed', { detail }) });
  };

  const fetch = async (): Promise<void> => {
    if (fetchBusy) return;
    setFetchBusy(true);
    try {
      const result = await atHost(t('workbench.gitLog.working.fetch'), () =>
        hostBridge.call('oh.workspaceTree.fetch', { workspaceId }),
      );
      if (!result.ok) {
        notification.error({
          title:
            result.reason === 'no-remote'
              ? t('workbench.gitLog.fetch.noRemote')
              : t('workbench.gitLog.fetch.failed', { detail: fetchFailureLine(result) }),
        });
      }
    } catch (err) {
      notification.error({ title: t('workbench.gitLog.fetch.failed', { detail: failure(err) }) });
    } finally {
      setFetchBusy(false);
    }
  };

  // Update Project — the current branch's pull (§3.4: a no-base pull
  // says why every remote file was treated as changed). Answers whether
  // the pull landed, for the Push Rejected prompt's pull-then-push.
  const pull = async (): Promise<boolean> => {
    if (pullBusy) return false;
    setPullBusy(true);
    try {
      const result = await answers.run({ kind: 'pull' }, (given) =>
        atHost(
          t('workbench.gitLog.working.pull'),
          () => hostBridge.call('oh.workspaceTree.pull', { workspaceId, ...given }),
          passAnswersSign(given),
        ),
      );
      if (result === null) return false;
      if (!result.ok) {
        notification.error({
          title:
            result.reason === 'force-push'
              ? t('workbench.commitTool.errors.historyRewritten')
              : t('workbench.commitTool.menu.pullFailed', { detail: integrationRefusalDetail(result, t) }),
        });
        return false;
      } else if (!result.upToDate && result.history !== undefined) {
        notification.warning({
          title: t(
            result.history === 'shallow'
              ? 'workbench.commitTool.menu.pullDoneShallow'
              : 'workbench.commitTool.menu.pullDoneUnrelated',
          ),
          duration: 8,
        });
      } else {
        notification.success({
          title: t(result.upToDate ? 'workbench.commitTool.menu.pullUpToDate' : 'workbench.commitTool.menu.pullDone'),
          duration: 5,
        });
      }
      if (!result.upToDate) sayLocalWork(result);
      return true;
    } catch (err) {
      notification.error({ title: t('workbench.commitTool.menu.pullFailed', { detail: failure(err) }) });
      return false;
    } finally {
      setPullBusy(false);
    }
  };

  // Push the current branch — the Push window's confirm (§8.2 / §16
  // typed refusals): a non-fast-forward raises the Push Rejected
  // prompt (Merge = pull, then push again), a rewrite points at the
  // banner, a read-only remote names the Commit window's
  // Push-as-New-Branch recovery. The Push window's own button signs the
  // push it confirms; one sent after a merge has no dialog up — and
  // carries no tag: the window's tick is for the push it confirms.
  const pushNow = async (sign: GitWorkSign, tags: PushTagsChoice = null): Promise<void> => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const result = await atHost(
        t('workbench.gitLog.working.push'),
        () => hostBridge.call('oh.workspaceTree.push', { workspaceId, ...(tags !== null ? { tags } : {}) }),
        sign,
      );
      if (result.ok) {
        const said = result.tags !== undefined ? pushTagsSaid(result.tags, t) : null;
        notification.success({
          title: t(result.pushed ? 'workbench.commitTool.pushed' : 'workbench.commitTool.nothingToPush'),
          ...(said !== null ? { description: said.sent } : {}),
          duration: 5,
        });
        for (const problem of said?.problems ?? []) notification.warning({ title: problem, duration: 8 });
        return;
      }
      if (result.reason === 'rejected') {
        setPushRejected(true);
        return;
      }
      const failed = t('workbench.commitTool.errors.pushFailed');
      const why =
        result.reason === 'no-permission'
          ? t('workbench.gitBranch.pushNoPermission')
          : result.reason === 'force-push'
            ? t('workbench.commitTool.errors.historyRewritten')
            : (result.detail ?? result.reason);
      notification.error({ title: failed, description: why });
    } catch (err) {
      notification.error({ title: t('workbench.commitTool.errors.pushFailed'), description: failure(err) });
    } finally {
      setPushBusy(false);
    }
  };

  const dialogs = (
    <>
      <CreateBranchModal
        workspaceId={workspaceId}
        from={createFrom}
        fromRef={
          createFrom !== null && (isFullCommitSha(createFrom) || refs.some((ref) => ref.name === createFrom))
            ? createFrom
            : // The unborn current branch (or HEAD itself) resolves
              // nowhere yet — anchor the create at HEAD.
              undefined
        }
        onClose={() => setCreateFrom(null)}
        onCreated={(branch, from, checkedOut) => {
          if (checkedOut) {
            notification.info({
              title: t('workbench.gitLog.createBranch.checkedOut', { branch, from }),
              duration: 5,
            });
          }
        }}
      />
      <CreateTagModal
        workspaceId={workspaceId}
        sha={tagAt}
        onClose={() => setTagAt(null)}
        onCreated={(name, sha) => {
          notification.success({
            title: t('workbench.gitLog.createTag.created', { name, sha: shortSha(sha) }),
            duration: 5,
          });
        }}
      />
      <CheckoutRevisionModal
        open={revisionOpen}
        refs={refs}
        currentRef={currentRef}
        onClose={() => setRevisionOpen(false)}
        onCheckoutRef={(ref) => {
          if (ref.kind === 'local') void switchTo(ref.name);
          else if (ref.kind === 'remote') void checkoutRemote(ref.name);
          else void checkoutTag(ref.name);
        }}
        onCheckoutCommit={(hashStart) => void switchTo(hashStart)}
      />
      <SwitchBranchModal
        prompt={switchPrompt}
        busy={switching}
        onChoose={(choice) => {
          if (switchPrompt !== null) void switchTo(switchPrompt.target, choice, switchPrompt.branch);
        }}
        onClose={() => setSwitchPrompt(null)}
      />
      <PushCommitsModal
        workspaceId={workspaceId}
        open={pushOpen}
        onClose={() => setPushOpen(false)}
        onConfirm={(tags) => pushNow('dialog', tags)}
      />
      <PushRejectedModal
        open={pushRejected}
        branch={currentRef ?? 'HEAD'}
        onCancel={() => setPushRejected(false)}
        onMerge={() => {
          setPushRejected(false);
          void pull().then((landed) => (landed ? pushNow('surface') : undefined));
        }}
      />
      <RemotesModal workspaceId={workspaceId} open={remotesOpen} onClose={() => setRemotesOpen(false)} />
      {remoteOps.dialogs}
      {answers.dialogs}
    </>
  );

  return {
    checkout: (branch) => void switchTo(branch),
    checkoutRemote: (ref) => void checkoutRemote(ref),
    checkoutRevision: (sha) => void switchTo(sha),
    checkoutTag: (tag) => void checkoutTag(tag),
    checkoutTagOrRevision: () => setRevisionOpen(true),
    newBranchFrom: (ref) => setCreateFrom(ref ?? currentRef ?? 'HEAD'),
    newTagAt: (sha) => setTagAt(sha),
    mergeIntoCurrent: (ref) => void mergeIntoCurrent(ref),
    updateBranch: (branch) => void updateBranch(branch),
    deleteBranch: (branch) => void deleteBranch(branch),
    deleteTag: (tag) => void deleteTag(tag),
    pushTag: (tag) => void pushTag(tag),
    abortOperation,
    fetch: () => void fetch(),
    pull: () => void pull(),
    push: () => setPushOpen(true),
    manageRemotes: () => setRemotesOpen(true),
    editRemote: remoteOps.editNamed,
    removeRemote: remoteOps.remove,
    busy: {
      switching,
      merge: mergeBusy,
      update: updateBusy,
      fetch: fetchBusy,
      pull: pullBusy,
      push: pushBusy,
      working,
    },
    dialogs,
  };
}
