/**
 * The question asked before a send that may change something: the panel's
 * small question, hung from the control that asked. "Send again" asks it
 * before a request that is anything but a GET or a HEAD; "Send message"
 * before a message goes to a socket's server. It is asked for the one send,
 * each time, until its tick stops it: the tick counts only with the yes,
 * stops both questions, and Settings → Network brings them back.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Checkbox } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import { type ReactNode, useState } from 'react';
import type { SendAgainQuestion } from '../data/send-again';
import { useSendAgainAsking } from '../data/send-again-asking';
import { ConfirmPopover } from './ConfirmPopover';

interface AskProps {
  onConfirm: () => void;
  /** The question is asked by the host's word, not by a press on the control. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The control that asks. */
  children: ReactNode;
}

interface Words {
  title: string;
  description: string;
  okText: string;
  placement: TooltipPlacement;
  /** The control cannot be pressed: nothing is asked. */
  disabled?: boolean;
}

function AskWithTick({
  title,
  description,
  okText,
  placement,
  disabled,
  onConfirm,
  open,
  onOpenChange,
  children,
}: AskProps & Words) {
  const t = useT();
  const { stopAsking } = useSendAgainAsking();
  const [ticked, setTicked] = useState(false);
  return (
    <ConfirmPopover
      title={title}
      description={description}
      footnote={
        <Checkbox checked={ticked} onChange={(event) => setTicked(event.target.checked)}>
          {t('panel.inspector.sendAgain.ask.dontShow')}
        </Checkbox>
      }
      okText={okText}
      className="dt-send-again-ask"
      plain
      placement={placement}
      disabled={disabled}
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

export function SendAgainAsk({ question, ...ask }: AskProps & { question: SendAgainQuestion }) {
  const t = useT();
  return (
    <AskWithTick
      title={t('panel.inspector.sendAgain.ask.title')}
      description={t('panel.inspector.sendAgain.ask.body', { method: question.method })}
      okText={t('panel.inspector.sendAgain.action')}
      placement="bottomLeft"
      {...ask}
    />
  );
}

export function SendMessageAsk({ disabled, ...ask }: AskProps & { disabled?: boolean }) {
  const t = useT();
  return (
    <AskWithTick
      title={t('panel.inspector.messages.send.ask.title')}
      description={t('panel.inspector.messages.send.ask.body')}
      okText={t('workbench.editors.request.send.label')}
      placement="topRight"
      disabled={disabled}
      {...ask}
    />
  );
}
