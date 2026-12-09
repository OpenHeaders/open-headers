/**
 * The question "Send again" asks before a request that may change
 * something — anything but a GET or a HEAD: the panel's small question,
 * hung from the control that asked. It is asked for the one request, each
 * time: nothing remembers the yes.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { ReactNode } from 'react';
import type { SendAgainQuestion } from '../data/send-again';
import { ConfirmPopover } from './ConfirmPopover';

interface Props {
  question: SendAgainQuestion;
  onConfirm: () => void;
  /** The question is asked by the host's word, not by a press on the control. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The control that asks. */
  children: ReactNode;
}

export function SendAgainAsk({ question, onConfirm, open, onOpenChange, children }: Props) {
  const t = useT();
  return (
    <ConfirmPopover
      title={t('panel.inspector.sendAgain.ask.title')}
      description={t('panel.inspector.sendAgain.ask.body', { method: question.method })}
      okText={t('panel.inspector.sendAgain.action')}
      className="dt-send-again-ask"
      plain
      placement="bottomLeft"
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    >
      {children}
    </ConfirmPopover>
  );
}
