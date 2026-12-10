/**
 * The question "Send again" asks before a request that may change
 * something — anything but a GET or a HEAD: the panel's small question,
 * hung from the control that asked. It is asked for the one request, each
 * time, until its tick stops it: the tick counts only with the yes, and
 * Settings → Network brings the question back.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Checkbox } from 'antd';
import { type ReactNode, useState } from 'react';
import type { SendAgainQuestion } from '../data/send-again';
import { useSendAgainAsking } from '../data/send-again-asking';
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
  const { stopAsking } = useSendAgainAsking();
  const [ticked, setTicked] = useState(false);
  return (
    <ConfirmPopover
      title={t('panel.inspector.sendAgain.ask.title')}
      description={t('panel.inspector.sendAgain.ask.body', { method: question.method })}
      footnote={
        <Checkbox checked={ticked} onChange={(event) => setTicked(event.target.checked)}>
          {t('panel.inspector.sendAgain.ask.dontShow')}
        </Checkbox>
      }
      okText={t('panel.inspector.sendAgain.action')}
      className="dt-send-again-ask"
      plain
      placement="bottomLeft"
      open={open}
      onOpenChange={(next) => {
        // A tick left on a question that got no yes counts for nothing.
        if (!next) setTicked(false);
        onOpenChange?.(next);
      }}
      onConfirm={() => {
        if (ticked) stopAsking();
        onConfirm();
      }}
    >
      {children}
    </ConfirmPopover>
  );
}
