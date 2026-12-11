/**
 * MessageComposer — a message written by hand for one listed socket: the
 * workbench's own editor over a bar with where the message goes, how it is
 * read while written, and Send.
 *
 * "To the server" has the page's socket send it; "To the page" hands it to
 * the page as if the server had sent it. A message to the server asks first,
 * as "Send again" does and under the same tick; one handed to the page
 * changes nothing outside the page and asks nothing.
 *
 * Send is grey where nothing can be passed on now, and the sentence beside
 * it says why. After a press that passed nothing on, the sentence is the
 * host's answer and Send stays: the next press may pass. What was typed
 * stays as typed after a send.
 */

import { CaretRightOutlined } from '@ant-design/icons';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isMac } from '@openheaders/ui/shared/platform';
import { EditorSizesProvider } from '@openheaders/ui/workbench/components/editor-sizes/EditorSizesProvider';
import CodeEditor from '@openheaders/ui/workbench/components/shared/CodeEditor';
import { EncodingPicker } from '@openheaders/ui/workbench/components/shared/EncodingPicker';
import { Tooltip } from 'antd';
import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useSendAgainAsking } from '../../../data/send-again-asking';
import {
  type ComposerFormat,
  type MessageDraft,
  type StreamSendRefusalReason,
  sendStreamMessage,
  streamSendSentence,
} from '../../../data/stream-send';
import { SendMessageAsk } from '../../SendAgainAsk';

const SEND_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

const FORMATS: readonly ComposerFormat[] = ['text', 'json', 'xml', 'html'];

export interface MessageComposerProps {
  /** The socket's row. */
  requestId: string;
  draft: MessageDraft;
  /** Takes what changed of the draft. */
  onDraftChange: (changed: Partial<MessageDraft>) => void;
  /** Why nothing can be passed on the socket now; `null` where a message can. */
  cannot: StreamSendRefusalReason | null;
  /** Counts the asks to write: each puts the cursor in the editor. */
  focusAt: number;
}

export default function MessageComposer({ requestId, draft, onDraftChange, cannot, focusAt }: MessageComposerProps) {
  const t = useT();
  const { asks } = useSendAgainAsking();
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const [refusal, setRefusal] = useState<StreamSendRefusalReason | null>(null);
  const editor = useRef<{ focus(): void } | null>(null);

  useEffect(() => {
    if (focusAt > 0) editor.current?.focus();
  }, [focusAt]);

  const toServer = draft.to === 'server';
  const send = useCallback(
    (confirmed: boolean) => {
      setSending(true);
      setRefusal(null);
      void sendStreamMessage(requestId, { to: draft.to, text: draft.text }, confirmed).then((answer) => {
        setSending(false);
        setRefusal(answer.ok ? null : answer.reason);
      });
    },
    [requestId, draft.to, draft.text],
  );

  // A message to the server goes on the person's yes: given at the question, or once for all by its tick.
  const question = asks && toServer;
  const press = useCallback(() => {
    if (sending || cannot !== null) return;
    if (question) setAsking(true);
    else send(toServer);
  }, [sending, cannot, question, send, toServer]);

  // ⌘/Ctrl+Enter sends from anywhere in the composer: captured, so the editor does not take the chord for a new line.
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    event.stopPropagation();
    press();
  };

  const formatLabel: Record<ComposerFormat, string> = {
    text: t('workbench.editors.websocket.message.formatText'),
    json: t('workbench.editors.websocket.message.formatJson'),
    xml: t('workbench.editors.websocket.message.formatXml'),
    html: t('workbench.editors.websocket.message.formatHtml'),
  };

  const why = cannot ?? refusal;
  const sendLabel = t('workbench.editors.request.send.label');
  const sendButton = (
    <button
      type="button"
      className="dt-btn dt-btn-primary"
      data-testid="stream-send-button"
      disabled={sending || cannot !== null}
      onClick={question ? undefined : press}
    >
      <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
      {sendLabel}
    </button>
  );

  return (
    <div className="dt-stream-send" data-testid="stream-send" onKeyDownCapture={handleKeyDown}>
      <div className="dt-stream-send-editor">
        <div className="dt-stream-send-editor-fill">
          <EditorSizesProvider step="dense">
            <CodeEditor
              value={draft.text}
              onChange={(text) => onDraftChange({ text })}
              language={draft.format}
              fill
              variableAutoComplete={false}
              placeholder={t('panel.inspector.messages.send.placeholder')}
              onEditorMount={(mounted) => {
                editor.current = mounted;
                if (focusAt > 0) mounted.focus();
              }}
              onLanguageDetected={(language) => {
                const format = FORMATS.find((known) => known === language);
                if (format !== undefined) onDraftChange({ format });
              }}
            />
          </EditorSizesProvider>
        </div>
      </div>
      <div className="dt-stream-toolbar dt-stream-send-bar">
        <select
          className="dt-stream-toolbar-select"
          data-testid="stream-send-to"
          value={draft.to}
          title={t('panel.inspector.messages.send.toTitle')}
          onChange={(event) => onDraftChange({ to: event.target.value === 'page' ? 'page' : 'server' })}
        >
          <option value="server">⬆ {t('panel.inspector.messages.send.toServer')}</option>
          <option value="page">⬇ {t('panel.inspector.messages.send.toPage')}</option>
        </select>
        <EncodingPicker<ComposerFormat>
          value={draft.format}
          onChange={(format) => onDraftChange({ format })}
          options={FORMATS.map((format) => ({ value: format, label: formatLabel[format], icon: format }))}
          testId="stream-send-format"
        />
        <span className="dt-stream-send-end">
          {why !== null && (
            <span className="dt-col-muted dt-stream-send-why" data-testid="stream-send-why">
              {t(streamSendSentence(why))}
            </span>
          )}
          {question ? (
            <SendMessageAsk
              open={asking}
              onOpenChange={setAsking}
              onConfirm={() => send(true)}
              disabled={cannot !== null}
            >
              {sendButton}
            </SendMessageAsk>
          ) : (
            <Tooltip placement="top" title={<ShortcutHintTitle label={SEND_SHORTCUT}>{sendLabel}</ShortcutHintTitle>}>
              {sendButton}
            </Tooltip>
          )}
        </span>
      </div>
    </div>
  );
}
