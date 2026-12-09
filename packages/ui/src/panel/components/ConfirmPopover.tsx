/**
 * The panel's question before a destructive act — a small popover hung
 * from the control that asked, never a dialog over the panel and never
 * a second click on a button that changed its word: a jar cookie's bin,
 * a Storage section's Clear, Usage's Clear everything. Drawn in the
 * panel's own text size (`.dt-confirm-popover`).
 *
 * The confirming button says the act's own name; Cancel, a click
 * outside or Escape leaves everything as it was.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Popconfirm } from 'antd';
import type { ReactNode } from 'react';

interface Props {
  /** The question. */
  title: string;
  /** What the act does, in a sentence. */
  description: string;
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
  /** The control that asks. */
  children: ReactNode;
}

export function ConfirmPopover({
  title,
  description,
  okText,
  onConfirm,
  onOpenChange,
  disabled,
  className,
  children,
}: Props) {
  const t = useT();
  return (
    <Popconfirm
      title={title}
      description={description}
      okText={okText}
      okButtonProps={{ danger: true }}
      cancelText={t('shared.action.cancel')}
      placement="bottomRight"
      classNames={{ root: className ? `dt-confirm-popover ${className}` : 'dt-confirm-popover' }}
      disabled={disabled}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    >
      {children}
    </Popconfirm>
  );
}
