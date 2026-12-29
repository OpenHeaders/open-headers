/**
 * CompareBranchModal — the Commit window's "Compare with Branch or
 * Tag…" picker: the `listRefs` tree flattened to a searchable list
 * (locals, remotes, tags; the checked-out branch omitted — comparing a
 * ref with itself is the empty answer). Picking a ref opens the Git
 * window's Compare-with-Current tab via the shared registry; the modal
 * centers on the window.
 */

import { hostBridge, type WorkspaceTreeRefWire } from '@openheaders/core/bridge';
import { Input, Modal, theme } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import RefPickerRow from '../RefPickerRow';

export interface CompareBranchModalProps {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
  onPick: (ref: string) => void;
}

const CompareBranchModal: React.FC<CompareBranchModalProps> = ({ workspaceId, open, onClose, onPick }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [refs, setRefs] = useState<WorkspaceTreeRefWire[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setSearch('');
    void hostBridge
      .call('oh.workspaceTree.listRefs', { workspaceId })
      .then((result) => {
        if (result.ok) {
          setRefs(result.refs);
          setCurrent(result.current);
        }
      })
      .catch(() => undefined);
  }, [open, workspaceId]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return refs.filter(
      (ref) => ref.name !== current && (needle.length === 0 || ref.name.toLowerCase().includes(needle)),
    );
  }, [refs, current, search]);

  return (
    <Modal
      open={open}
      title={t('workbench.commitTool.menu.comparePickerTitle')}
      footer={null}
      onCancel={onClose}
      width={420}
      centered
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('workbench.commitTool.menu.comparePickerSearch')}
          autoFocus
          data-testid="commit-tool-compare-search"
        />
        <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {visible.length === 0 && (
            <span style={{ fontSize: 12, color: token.colorTextTertiary, padding: '4px 2px' }}>
              {t('workbench.commitTool.menu.comparePickerEmpty')}
            </span>
          )}
          {visible.map((ref) => (
            <RefPickerRow
              key={`${ref.kind}:${ref.name}`}
              kind={ref.kind}
              name={ref.name}
              onPick={() => onPick(ref.name)}
              testid="commit-tool-compare-ref"
            />
          ))}
        </div>
      </div>
    </Modal>
  );
};

export default CompareBranchModal;
