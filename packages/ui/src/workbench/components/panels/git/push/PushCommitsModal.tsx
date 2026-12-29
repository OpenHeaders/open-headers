/**
 * PushCommitsModal — the Push window (the reference anatomy): the
 * commits that would go on the left under the `branch → remote :
 * branch` row, the selected commit's files and details on the right —
 * the target row, selected by default, shows every commit's files as
 * one set, and a double-click there diffs the path across the whole
 * range (the upstream's blob against the local head). The files pane
 * carries the Git window's details toolbar — Show Diff, the View Mode
 * / Show Details eye, Jump to Source — over the same per-workspace
 * view prefs, and the two dividers (commits | files, files | info)
 * are sashes on the Git window's track model, persisted per
 * workspace. The footer: "Push tags" on the left — a tick, and beside
 * it which tags go with the branch (All, or the Current Branch's),
 * off each time the window opens and greyed in a repo with no tag —
 * then Cancel and Push. The list is `compareRefs` against the upstream
 * (the commits it lacks) or the branch's log when no upstream exists
 * yet; it refetches on status frames while open, and only the newest
 * read's answer is taken.
 * The window never pushes itself — Push runs the caller's routine,
 * handed the tick's choice, so every surface keeps its own refusal
 * face (the hook's balloons, the Commit window's inline error and
 * no-permission recovery) — and closes once that routine settles.
 * Window-centered like the diff (it is wider than any tool window).
 */

import {
  hostBridge,
  type WorkspaceTreeEntityRefWire,
  type WorkspaceTreeLogEntryWire,
  type WorkspaceTreePushTagsScopeWire,
  type WorkspaceTreeRefWire,
} from '@openheaders/core/bridge';
import { Sash } from '@openheaders/ui/shared/dock-layout';
import { Button, Checkbox, Modal, Select, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useWorkspaceGitSnapshot } from '../../../../stores/git-status-store';
import CommitDetails from '../CommitDetails';
import CommitFilesView from '../CommitFilesView';
import DiffModal from '../DiffModal';
import FileTreeView, { type FileTreeViewHandle } from '../FileTreeView';
import { setFilesViewMode, useFilesViewMode } from '../files-view-mode';
import { getGitLogViewPrefs, patchGitLogViewPrefs, subscribeGitLogViewPrefs } from '../git-log-view-prefs';
import GitDetailsToolbar from '../toolbar/GitDetailsToolbar';
import { useFileDiff } from '../use-file-diff';
import { useJumpToSource } from '../use-jump-to-source';
import PushCommitList from './PushCommitList';
import { unionFiles } from '../changed-files-union';
import { useLogHourCycle } from '../use-log-hour-cycle';
import { useNewestRead } from '../use-newest-read';
import {
  canPush,
  folderNameOf,
  hasTagToPush,
  PUSH_TAGS_SCOPES,
  type PushSelection,
  type PushTagsChoice,
  pushTarget,
  rangeDiffBase,
} from './push-window-model';
import { usePushWindowLayout } from './use-push-window-layout';

export interface PushCommitsModalProps {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
  /** The surface's push routine — runs on Push with the tick's choice; the window closes when it settles. */
  onConfirm: (tags: PushTagsChoice) => Promise<void>;
}

const TAGS_SCOPE_LABEL = {
  all: 'workbench.gitPush.tags.all',
  branch: 'workbench.gitPush.tags.branch',
} as const;

const PushCommitsModal: React.FC<PushCommitsModalProps> = ({ workspaceId, open, onClose, onConfirm }) => {
  const { token } = theme.useToken();
  const t = useT();
  const hourCycle = useLogHourCycle();
  const snapshot = useWorkspaceGitSnapshot(workspaceId);
  const target = useMemo(() => pushTarget(snapshot.status), [snapshot.status]);
  const [entries, setEntries] = useState<WorkspaceTreeLogEntryWire[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<PushSelection>('all');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  // The entity the files tree names for the selection — what Jump to Source opens.
  const [selectedEntity, setSelectedEntity] = useState<WorkspaceTreeEntityRefWire | null>(null);
  // The commit the selected file's change is read against, where the files are listed by parent (a merge's).
  const [selectedBase, setSelectedBase] = useState<string | undefined>(undefined);
  const selectFile = (path: string | null, entity?: WorkspaceTreeEntityRefWire, base?: string): void => {
    setSelectedPath(path);
    setSelectedEntity(entity ?? null);
    setSelectedBase(base);
  };
  const [busy, setBusy] = useState(false);
  const [pushTags, setPushTags] = useState(false);
  const [tagsScope, setTagsScope] = useState<WorkspaceTreePushTagsScopeWire>(PUSH_TAGS_SCOPES[0]);
  // This window stands over the editor tabs: a diff opened from it shows over it, never in a tab under it.
  const fileDiff = useFileDiff(workspaceId, 'window');
  const jumpToSource = useJumpToSource(workspaceId);
  const fileTreeRef = useRef<FileTreeViewHandle>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const filesCellRef = useRef<HTMLDivElement>(null);
  const filesBodyRef = useRef<HTMLDivElement>(null);
  const infoCellRef = useRef<HTMLDivElement>(null);
  const subscribePrefs = useCallback(
    (listener: () => void) => subscribeGitLogViewPrefs(workspaceId, listener),
    [workspaceId],
  );
  const prefs = useSyncExternalStore(subscribePrefs, () => getGitLogViewPrefs(workspaceId));
  const viewMode = useFilesViewMode(workspaceId);

  const beginRead = useNewestRead();

  const reload = useCallback(async (): Promise<void> => {
    const superseded = beginRead();
    if (target.kind !== 'upstream' && target.kind !== 'new-upstream') {
      setEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (target.kind === 'upstream') {
        const result = await hostBridge.call('oh.workspaceTree.compareRefs', { workspaceId, ref: target.upstream });
        if (superseded()) return;
        if (result.ok) setEntries(result.onlyInCurrent);
        else {
          setEntries([]);
          setError(t('workbench.gitPush.failed', { detail: result.detail ?? result.reason }));
        }
      } else {
        const result = await hostBridge.call('oh.workspaceTree.log', { workspaceId, ref: target.branch });
        if (superseded()) return;
        if (result.ok) setEntries(result.entries);
        else {
          setEntries([]);
          setError(t('workbench.gitPush.failed', { detail: result.detail ?? result.reason }));
        }
      }
    } catch (err) {
      if (superseded()) return;
      setEntries([]);
      setError(t('workbench.gitPush.failed', { detail: (err as Error).message }));
    } finally {
      // The newest read alone says the list is in.
      if (!superseded()) setLoading(false);
    }
  }, [beginRead, workspaceId, target, t]);

  useEffect(() => {
    if (!open) return;
    setSelection('all');
    setSelectedPath(null);
    setSelectedEntity(null);
    setPushTags(false);
    setTagsScope(PUSH_TAGS_SCOPES[0]);
    void reload();
  }, [open, reload]);

  useEffect(() => {
    if (!open) return;
    return hostBridge.subscribe('workspaceTreeGitStatus', (payload) => {
      if (payload.workspaceId === workspaceId) void reload();
    });
  }, [open, workspaceId, reload]);

  const refsBySha = useMemo(() => {
    const map = new Map<string, WorkspaceTreeRefWire[]>();
    for (const ref of snapshot.refs) {
      const rows = map.get(ref.sha);
      if (rows !== undefined) rows.push(ref);
      else map.set(ref.sha, [ref]);
    }
    return map;
  }, [snapshot.refs]);

  const selected = selection === 'all' ? null : (entries.find((entry) => entry.sha === selection.sha) ?? null);
  // Two or more commits selected: their files as one set (the target
  // row's fold over the subset, in log order), no commit's details and
  // no diff — a subset has no honest range.
  const multiSelected = selection !== 'all' && selection.shas.length >= 2;
  const multiFiles = useMemo(() => {
    if (selection === 'all') return [];
    const shas = new Set(selection.shas);
    return unionFiles(entries.filter((entry) => shas.has(entry.sha)));
  }, [selection, entries]);
  const showInfo = selected !== null && prefs.showDetails;
  const layout = usePushWindowLayout(
    workspaceId,
    { body: bodyRef, files: filesCellRef, filesBody: filesBodyRef, info: infoCellRef },
    showInfo,
  );
  const allFiles = useMemo(() => unionFiles(entries), [entries]);
  const rangeBase = useMemo(() => rangeDiffBase(target, entries, snapshot.refs), [target, entries, snapshot.refs]);
  const headSha = snapshot.status?.headSha ?? null;
  const tagsOffered = useMemo(() => hasTagToPush(snapshot.refs), [snapshot.refs]);

  // The selected file's diff: one commit's change on a commit row — a
  // merge's against the parent its group is of — the whole range on the
  // target row.
  const openDiff = (path: string, base?: string): void => {
    if (multiSelected) return;
    if (selected !== null) void fileDiff.open(selected.sha, path, base);
    else if (headSha !== null) void fileDiff.open(headSha, path, rangeBase ?? undefined);
  };

  const confirm = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm(pushTags && tagsOffered ? tagsScope : null);
    } finally {
      setBusy(false);
      onClose();
    }
  };

  return (
    <>
      <Modal
        open={open}
        title={t('workbench.gitPush.title', { folder: folderNameOf(snapshot.rootDir) })}
        onCancel={busy ? undefined : onClose}
        width={900}
        centered
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* The footer aligns its text to the end: the dropdown's word starts at its box's start. */}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, textAlign: 'start' }}>
              <Checkbox
                checked={pushTags && tagsOffered}
                disabled={!tagsOffered || busy}
                onChange={(event) => setPushTags(event.target.checked)}
                style={{ flex: '0 0 auto' }}
                data-testid="git-push-tags"
              >
                <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{t('workbench.gitPush.tags.label')}</span>
              </Checkbox>
              <Select
                size="small"
                value={tagsScope}
                onChange={setTagsScope}
                disabled={!pushTags || !tagsOffered || busy}
                popupMatchSelectWidth={false}
                style={{ minWidth: 150, flexShrink: 0 }}
                options={PUSH_TAGS_SCOPES.map((scope) => ({ value: scope, label: t(TAGS_SCOPE_LABEL[scope]) }))}
                data-testid="git-push-tags-which"
              />
            </span>
            <div style={{ flex: 1 }} />
            <Button onClick={onClose} disabled={busy} data-testid="git-push-cancel">
              {t('workbench.gitPush.cancel')}
            </Button>
            <Button
              type="primary"
              onClick={() => void confirm()}
              loading={busy}
              disabled={loading || !canPush(target, entries.length)}
              data-testid="git-push-confirm"
            >
              {t('workbench.gitPush.push')}
            </Button>
          </div>
        }
        data-testid="git-push-window"
      >
        <div
          ref={layout.attachBody}
          style={{
            display: 'grid',
            gridTemplateColumns: layout.columns,
            gridTemplateRows: 'minmax(0, 1fr)',
            height: 460,
            minHeight: 0,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: token.borderRadiusSM,
            overflow: 'hidden',
          }}
          data-testid="git-push-body"
        >
          <div
            style={{
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRight: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            {error !== null && (
              <div
                style={{
                  flex: '0 0 auto',
                  padding: '4px 12px',
                  fontSize: 12,
                  color: token.colorError,
                  borderBottom: `1px solid ${token.colorBorderSecondary}`,
                }}
                data-testid="git-push-error"
              >
                {error}
              </div>
            )}
            <PushCommitList
              target={target}
              entries={entries}
              selection={selection}
              onSelect={(next) => {
                setSelection(next);
                selectFile(null);
              }}
              loading={loading}
              hourCycle={hourCycle}
            />
          </div>
          <div
            ref={filesCellRef}
            style={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}
            data-testid="git-push-files"
          >
            <Sash axis="x" edge="start" begin={layout.beginFiles} onReset={layout.resetFiles} />
            <GitDetailsToolbar
              canShowDiff={!multiSelected && selectedPath !== null}
              onShowDiff={() => {
                if (selectedPath !== null) openDiff(selectedPath, selectedBase);
              }}
              onJumpToSource={() => jumpToSource(selectedPath, selectedEntity ?? undefined)}
              canJumpToSource={selectedPath !== null || selectedEntity !== null}
              viewMode={viewMode}
              onViewModeChange={(mode) => setFilesViewMode(workspaceId, mode)}
              prefs={prefs}
              onPatchPrefs={(patch) => patchGitLogViewPrefs(workspaceId, patch)}
              hasFiles={(selection === 'all' && entries.length > 0) || selected !== null}
              onExpandAll={() => fileTreeRef.current?.expandAll()}
              onCollapseAll={() => fileTreeRef.current?.collapseAll()}
            />
            <div
              ref={filesBodyRef}
              style={{
                flex: '1 1 auto',
                minHeight: 0,
                display: 'grid',
                gridTemplateRows: layout.filesRows,
                gridTemplateColumns: 'minmax(0, 1fr)',
              }}
              data-testid="git-push-files-body"
            >
            {selection === 'all' && entries.length > 0 ? (
              <FileTreeView
                key="all"
                ref={fileTreeRef}
                files={allFiles}
                workspaceId={workspaceId}
                loadingPath={fileDiff.loadingPath}
                selectedPath={selectedPath}
                onSelectFile={selectFile}
                onOpenFile={(path) => openDiff(path)}
                viewMode={viewMode}
                groupByDirectory={prefs.groupFilesByDirectory}
              />
            ) : selected === null ? (
              <div
                style={{
                  flex: '1 1 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  color: token.colorTextSecondary,
                }}
                data-testid="git-push-detail-placeholder"
              >
                {t('workbench.gitLog.selectCommit')}
              </div>
            ) : (
              <>
                <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <CommitFilesView
                    key={multiSelected ? `multi:${selection.shas.join(',')}` : selected.sha}
                    ref={fileTreeRef}
                    files={multiSelected ? multiFiles : selected.files}
                    {...(multiSelected ? {} : { commit: selected })}
                    workspaceId={workspaceId}
                    sha={selected.sha}
                    loadingPath={fileDiff.loadingPath}
                    selectedPath={selectedPath}
                    onSelectFile={selectFile}
                    onOpenFile={(path, _entity, base) => openDiff(path, base)}
                    viewMode={viewMode}
                    groupByDirectory={prefs.groupFilesByDirectory}
                  />
                </div>
                {showInfo && (
                  <div
                    ref={infoCellRef}
                    style={{
                      position: 'relative',
                      minHeight: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      borderTop: `1px solid ${token.colorBorderSecondary}`,
                    }}
                    data-testid="git-push-detail-info"
                  >
                    <Sash axis="y" edge="start" begin={layout.beginInfo} onReset={layout.resetInfo} />
                    {multiSelected ? (
                      <div
                        style={{
                          flex: '1 1 auto',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12,
                          color: token.colorTextSecondary,
                        }}
                        data-testid="git-push-detail-multi"
                      >
                        {t('workbench.gitLog.commitsSelected', { count: selection.shas.length })}
                      </div>
                    ) : (
                      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
                        <CommitDetails
                          entry={selected}
                          refsAtCommit={refsBySha.get(selected.sha) ?? []}
                          isHead={selected.sha === headSha}
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
            </div>
          </div>
        </div>
      </Modal>
      <DiffModal
        diff={fileDiff.diff}
        sides={fileDiff.sides}
        onJumpToSource={(path) => jumpToSource(path)}
        onClose={fileDiff.close}
      />
    </>
  );
};

export default PushCommitsModal;
