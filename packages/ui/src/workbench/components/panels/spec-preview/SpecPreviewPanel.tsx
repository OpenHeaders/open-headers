/**
 * SpecPreviewPanel — the right dock's "Spec Preview" window: the part
 * of the focused spec tab the caret is in, or the one a row's press
 * last opened on its page, read as documentation.
 *
 * It follows the focused editor's tab as Variable Scope does, and with
 * two specs side by side the one with the focus. With no spec tab, and
 * over a text that has never parsed, it says so (`SpecPreviewNone`); over
 * a text that no longer parses it keeps the last card and says so. A name in a card that is a part of the same
 * text is a link: it sends the tab the sidebar rows' own command, by
 * outline key. Layout only: what is shown comes from
 * `useSpecPreview`, the card's drawing from `SpecCardView`, and its
 * sizes from the step every spec surface is drawn at (`spec-card-sizes`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import type { WorkbenchTab } from '../../../types';
import { EditorSizesProvider } from '../../editor-sizes';
import { postSpecEditorCommand } from '../../specs/spec-editor-commands';
import SpecCardView from './SpecCardView';
import SpecPreviewNone from './SpecPreviewNone';
import { SPEC_SIZE_STEP, SPEC_SMALL, useSpecSizeVars } from './spec-card-sizes';
import { type SpecPreview, useSpecPreview } from './use-spec-preview';

interface SpecPreviewPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  onClose: () => void;
  /** The focused editor's tab — a spec's tab is what the window follows. */
  activeTab: WorkbenchTab | null;
  /** Whether the window shows; hidden, it reads nothing. */
  active: boolean;
  /** A spec listed where no spec is in front was pressed. */
  onOpenSpec: (uid: string, name: string) => void;
}

/** What the window shows under its title, at the sizes of the step mounted around it. */
const SpecPreviewBody: React.FC<{
  preview: SpecPreview;
  fallbackTitle: string;
  onOpenSpec: (uid: string, name: string) => void;
}> = ({ preview, fallbackTitle, onOpenSpec }) => {
  const { token } = theme.useToken();
  const t = useT();
  const sizeVars = useSpecSizeVars();
  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'none', padding: '8px 14px 14px', ...sizeVars }}>
      {preview.state !== 'card' && <SpecPreviewNone state={preview.state} onOpenSpec={onOpenSpec} />}
      {preview.state === 'card' && (
        <>
          {preview.behind && (
            <div
              style={{ color: token.colorWarningText, fontSize: SPEC_SMALL, marginBottom: 8 }}
              data-testid="spec-preview-behind"
            >
              {t('workbench.editors.spec.preview.behind')}
            </div>
          )}
          <SpecCardView
            card={preview.card}
            fallbackTitle={fallbackTitle}
            onReveal={(outlineKey) => postSpecEditorCommand(preview.specUid, { kind: 'reveal', outlineKey })}
          />
        </>
      )}
    </div>
  );
};

const SpecPreviewPanel: React.FC<SpecPreviewPanelProps> = ({ info, onClose, activeTab, active, onOpenSpec }) => {
  const t = useT();
  const headerWiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  const preview = useSpecPreview(activeTab, active);

  return (
    <div
      className="rules-right-panel rules-right-panel--spec-preview"
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
      data-testid="spec-preview"
    >
      <PanelHeader
        wiring={headerWiring}
        title={<strong>{t('workbench.toolWindows.specPreview')}</strong>}
        info={info}
      />
      <EditorSizesProvider step={SPEC_SIZE_STEP}>
        <SpecPreviewBody preview={preview} fallbackTitle={activeTab?.label ?? ''} onOpenSpec={onOpenSpec} />
      </EditorSizesProvider>
    </div>
  );
};

export default SpecPreviewPanel;
