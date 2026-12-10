/**
 * The panel's question before an act that cannot be taken back — a small
 * popover hung from the control that asked, never a dialog over the panel
 * and never a second click on a button that changed its word: a jar
 * cookie's bin, a Storage section's Clear, Usage's Clear everything, a
 * request sent again that may change something. Drawn in the panel's own
 * text size (`.dt-confirm-popover`).
 *
 * The confirming button says the act's own name; Cancel, a click
 * outside or Escape leaves everything as it was.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Popconfirm } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import type { ReactNode } from 'react';

interface Props {
  /** The question. */
  title: string;
  /** What the act does, in a sentence. */
  description: string;
  /** A choice that goes with the yes, drawn under the sentence. */
  footnote?: ReactNode;
  /** The confirming button's word — the act's own name. */
  okText: string;
  onConfirm: () => void;
  /** Hears the question open and close — for a host that keeps
   *  something drawn while it is asked. */
  onOpenChange?: (open: boolean) => void;
  /** The control cannot be pressed: nothing is asked. */
  disabled?: boolean;
  /** A class of the use's own on the popover's root. */
  className?: string;
  /** The act removes nothing: its button is the filled one, not the red. */
  plain?: boolean;
  /** Where the question hangs from its control. */
  placement?: TooltipPlacement;
  /** The question is asked by the host's word, not by a press on the control. */
  open?: boolean;
  /** The control that asks. */
  children: ReactNode;
}

export function ConfirmPopover({
  title,
  description,
  footnote,
  okText,
  onConfirm,
  onOpenChange,
  disabled,
  className,
  plain,
  placement = 'bottomRight',
  open,
  children,
}: Props) {
  const t = useT();
  return (
    <Popconfirm
      title={title}
      description={
        footnote ? (
          <>
            {description}
            <div className="dt-confirm-popover-footnote">{footnote}</div>
          </>
        ) : (
          description
        )
      }
      okText={okText}
      okButtonProps={{ danger: !plain }}
      cancelText={t('shared.action.cancel')}
      placement={placement}
      classNames={{ root: className ? `dt-confirm-popover ${className}` : 'dt-confirm-popover' }}
      disabled={disabled}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    >
      {children}
    </Popconfirm>
  );
}
