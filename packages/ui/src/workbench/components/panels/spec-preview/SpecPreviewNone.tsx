/**
 * What the Spec Preview window shows while it has no card — the window's
 * own icon over a title and one sentence, as the Activity window's empty
 * list. With no spec's tab in front it then lists the workspace's specs,
 * each led by its mark: a press opens the spec's tab, as its sidebar row
 * does. Over a text that has not parsed there is a spec in front already,
 * so it says that alone.
 */

import { FileTextOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { theme } from 'antd';
import type React from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import { SpecTabMark } from '../../specs/SpecTabMark';

/** The most specs the window lists: a way to begin, not the sidebar's list again. */
const MAX_SPECS_LISTED = 5;
/** The specs' mark column, as the sidebar's rows keep it: the widest mark's own width. */
const MARK_COLUMN_PX = 47;

interface SpecPreviewNoneProps {
  /** `none` — no spec's tab is in front; `unread` — the spec in front has not parsed. */
  state: 'none' | 'unread';
  onOpenSpec: (uid: string, name: string) => void;
}

const SpecPreviewNone: React.FC<SpecPreviewNoneProps> = ({ state, onOpenSpec }) => {
  const { token } = theme.useToken();
  const t = useT();
  const specs = useSpecs(useWorkbenchEditingScopeWorkspaceId());
  const listed = state === 'none' ? specs.slice(0, MAX_SPECS_LISTED) : [];

  return (
    <div
      style={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: 16,
      }}
      data-testid={state === 'none' ? 'spec-preview-empty' : 'spec-preview-unread'}
    >
      <FileTextOutlined style={{ fontSize: 32, color: token.colorTextQuaternary }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'center' }}>
        <span style={{ color: token.colorTextSecondary }} data-testid="spec-preview-none-title">
          {t(
            state === 'none'
              ? 'workbench.editors.spec.preview.none.title'
              : 'workbench.editors.spec.preview.unread.title',
          )}
        </span>
        <span style={{ fontSize: 12, color: token.colorTextTertiary, maxWidth: 340 }}>
          {t(
            state === 'none'
              ? 'workbench.editors.spec.preview.none.hint'
              : 'workbench.editors.spec.preview.unread.hint',
          )}
        </span>
      </div>
      {listed.length > 0 && (
        <div className="oh-empty-actions" style={{ width: 300, marginTop: 4 }}>
          {listed.map((spec) => (
            <button
              type="button"
              key={spec.uid}
              className="oh-empty-action"
              style={{ padding: '5px 12px', gap: 8 }}
              onClick={() => onOpenSpec(spec.uid, spec.name)}
              data-testid="spec-preview-open-spec"
            >
              <span
                style={{ display: 'inline-flex', minWidth: MARK_COLUMN_PX, justifyContent: 'flex-end', flexShrink: 0 }}
              >
                <SpecTabMark specUid={spec.uid} whileUnknown={null} />
              </span>
              <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {spec.name}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SpecPreviewNone;
