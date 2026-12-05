/**
 * The spec tab's Lint button — a header button that opens the Lint panel
 * (`SpecLintPanel`), which fills the popover edge to edge.
 *
 * The panel takes focus when it has opened and the button takes it back
 * when the panel closes with focus still inside it, so the keyboard
 * walks into the panel and out of it again; the panel's close mark
 * closes it the same way. A press inside the panel that opens the
 * workspace's rules file closes the panel first: its tab takes the place
 * of this one.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popover } from 'antd';
import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import { OpenRulesFileProvider, useOpenRulesFile } from '../../../hooks/OpenRulesFileContext';
import SpecLintPanel, { type SpecLintViewsProps } from './SpecLintPanel';

const SpecLintButton: React.FC<SpecLintViewsProps> = (views) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openRulesFile = useOpenRulesFile();

  const handleOpenChange = (next: boolean) => {
    if (!next && panelRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
    setOpen(next);
  };
  const handleOpened = (shown: boolean) => {
    if (shown) panelRef.current?.focus({ preventScroll: true });
  };
  const leaveForRulesFile = useCallback(() => {
    setOpen(false);
    openRulesFile?.();
  }, [openRulesFile]);

  const panel = <SpecLintPanel panelRef={panelRef} onClose={() => handleOpenChange(false)} {...views} />;

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={handleOpenChange}
      afterOpenChange={handleOpened}
      styles={{ container: { padding: 0 } }}
      content={
        openRulesFile === null ? (
          panel
        ) : (
          <OpenRulesFileProvider openRulesFile={leaveForRulesFile}>{panel}</OpenRulesFileProvider>
        )
      }
    >
      <Button
        ref={buttonRef}
        size="small"
        style={{ fontSize: 11 }}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="spec-lint"
      >
        {t('workbench.editors.spec.lint.button')}
      </Button>
    </Popover>
  );
};

export default SpecLintButton;
