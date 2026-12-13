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
 * A draft that carries an event is an event stream's: a stream only hears
 * its server, so the event goes to the page and the bar says so where the
 * choice would stand. Its type and its id are two fields over its data,
 * named as their columns of the list are.
 *
 * A socket's message may be bytes: "Binary", under the divider of the
 * format's list, with the spelling they are written in beside it. What is
 * typed is then the spelling, what is sent the bytes; while it spells none
 * Send is grey and the sentence says which spelling it is not.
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
import { MESSAGE_FORMAT_LANGUAGE } from '@openheaders/ui/workbench/components/websocket-request-editor/compose';
import {
  BinaryEncodingSelect,
  MessageFormatSelect,
  rawMessagePlaceholder,
} from '@openheaders/ui/workbench/components/websocket-request-editor/ws-format-parts';
import { Tooltip } from 'antd';
import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSendAgainAsking } from '../../../data/send-again-asking';
import {
  type ComposerFormat,
  draftMessage,
  type MessageDraft,
  type StreamSendRefusalReason,
  sendStreamMessage,
  streamSendSentence,
} from '../../../data/stream-send';
import { SendMessageAsk } from '../../SendAgainAsk';
import { sseColumnLabel } from './sse-grid';

const SEND_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

/** The type an event has where none is written, by the format's own rule. */
const DEFAULT_EVENT_TYPE = 'message';

/** The formats an event's data is read in: text all four. */
const TEXT_FORMATS = ['text', 'json', 'xml', 'html'] as const satisfies readonly ComposerFormat[];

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
  const event = draft.event;
  const binary = event === undefined && draft.format === 'binary';
  // What is typed spells the bytes of a binary message: `null` while it spells none.
  const message = useMemo(() => draftMessage(draft), [draft]);
  const send = useCallback(
    (confirmed: boolean) => {
      if (message === null) return;
      setSending(true);
      setRefusal(null);
      void sendStreamMessage(requestId, message, confirmed).then((answer) => {
        setSending(false);
        setRefusal(answer.ok ? null : answer.reason);
      });
    },
    [requestId, message],
  );

  // A message to the server goes on the person's yes: given at the question, or once for all by its tick.
  const question = asks && toServer;
  const blocked = cannot !== null || message === null;
  const press = useCallback(() => {
    if (sending || blocked) return;
    if (question) setAsking(true);
    else send(toServer);
  }, [sending, blocked, question, send, toServer]);

  // ⌘/Ctrl+Enter sends from anywhere in the composer: captured, so the editor does not take the chord for a new line.
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    event.stopPropagation();
    press();
  };

  const formatLabel: Record<(typeof TEXT_FORMATS)[number], string> = {
    text: t('workbench.editors.websocket.message.formatText'),
    json: t('workbench.editors.websocket.message.formatJson'),
    xml: t('workbench.editors.websocket.message.formatXml'),
    html: t('workbench.editors.websocket.message.formatHtml'),
  };

  // Why Send is grey comes first; then what the last press was answered.
  const why =
    cannot !== null
      ? t(streamSendSentence(cannot, event !== undefined ? 'event-stream' : 'socket'))
      : message === null
        ? draft.binaryEncoding === 'hex'
          ? t('panel.inspector.messages.send.notHex')
          : t('panel.inspector.messages.send.notBase64')
        : refusal !== null
          ? t(streamSendSentence(refusal, event !== undefined ? 'event-stream' : 'socket'))
          : null;
  const sendLabel = t('workbench.editors.request.send.label');
  const sendButton = (
    <button
      type="button"
      className="dt-btn dt-btn-primary"
      data-testid="stream-send-button"
      disabled={sending || blocked}
      onClick={question ? undefined : press}
    >
      <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
      {sendLabel}
    </button>
  );

  return (
    <div className="dt-stream-send" data-testid="stream-send" onKeyDownCapture={handleKeyDown}>
      {event !== undefined && (
        <div className="dt-stream-toolbar dt-stream-send-fields">
          <label className="dt-stream-send-field">
            <span className="dt-col-muted">{sseColumnLabel('type')}</span>
            <input
              className="dt-filter-input dt-stream-send-type"
              data-testid="stream-send-event-type"
              value={event.type}
              placeholder={DEFAULT_EVENT_TYPE}
              spellCheck={false}
              onChange={(e) => onDraftChange({ event: { ...event, type: e.target.value } })}
            />
          </label>
          <label className="dt-stream-send-field">
            <span className="dt-col-muted">{sseColumnLabel('id')}</span>
            <input
              className="dt-filter-input dt-stream-send-id"
              data-testid="stream-send-event-id"
              value={event.id}
              placeholder={t('panel.inspector.sse.send.idNone')}
              spellCheck={false}
              onChange={(e) => onDraftChange({ event: { ...event, id: e.target.value } })}
            />
          </label>
        </div>
      )}
      <div className="dt-stream-send-editor">
        <div className="dt-stream-send-editor-fill">
          <EditorSizesProvider step="dense">
            <CodeEditor
              value={draft.text}
              onChange={(text) => onDraftChange({ text })}
              language={MESSAGE_FORMAT_LANGUAGE[draft.format]}
              fill
              variableAutoComplete={false}
              placeholder={
                event !== undefined
                  ? t('panel.inspector.sse.send.placeholder')
                  : binary
                    ? rawMessagePlaceholder(t, draft.format, draft.binaryEncoding)
                    : t('panel.inspector.messages.send.placeholder')
              }
              onEditorMount={(mounted) => {
                editor.current = mounted;
                if (focusAt > 0) mounted.focus();
              }}
              onLanguageDetected={(language) => {
                const format = TEXT_FORMATS.find((known) => known === language);
                if (format !== undefined) onDraftChange({ format });
              }}
            />
          </EditorSizesProvider>
        </div>
      </div>
      <div className="dt-stream-toolbar dt-stream-send-bar">
        {event !== undefined ? (
          <span className="dt-col-muted dt-stream-send-to">⬇ {t('panel.inspector.messages.send.toPage')}</span>
        ) : (
          <select
            className="dt-stream-toolbar-select"
            data-testid="stream-send-to"
            value={draft.to}
            title={t('panel.inspector.messages.send.toTitle')}
            onChange={(e) => onDraftChange({ to: e.target.value === 'page' ? 'page' : 'server' })}
          >
            <option value="server">⬆ {t('panel.inspector.messages.send.toServer')}</option>
            <option value="page">⬇ {t('panel.inspector.messages.send.toPage')}</option>
          </select>
        )}
        {event !== undefined ? (
          <EncodingPicker<ComposerFormat>
            value={draft.format}
            onChange={(format) => onDraftChange({ format })}
            options={TEXT_FORMATS.map((format) => ({ value: format, label: formatLabel[format], icon: format }))}
            testId="stream-send-format"
          />
        ) : (
          <MessageFormatSelect
            value={draft.format}
            onChange={(format) => onDraftChange({ format })}
            testId="stream-send-format"
          />
        )}
        {binary && (
          <BinaryEncodingSelect
            value={draft.binaryEncoding}
            onChange={(binaryEncoding) => onDraftChange({ binaryEncoding })}
            testId="stream-send-binary-encoding"
          />
        )}
        <span className="dt-stream-send-end">
          {why !== null && (
            <span className="dt-col-muted dt-stream-send-why" data-testid="stream-send-why">
              {why}
            </span>
          )}
          {question ? (
            <SendMessageAsk open={asking} onOpenChange={setAsking} onConfirm={() => send(true)} disabled={blocked}>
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
