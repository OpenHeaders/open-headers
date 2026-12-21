/**
 * RequestEditForm — a listed request's copy in the request editor's own
 * request half: its URL bar, its Params, Headers and Body tabs, its Send.
 * Below it, in a half of its own, the details of the request its last send
 * made (`RequestEditAnswer`): the page sends the request, so its answer is
 * read as every request of the page is, from the list's own row.
 *
 * Narrowed to what a page's own code sends: no Authorization, Scripts or
 * Settings tab; no list of headers a sender adds by itself, since the
 * browser writes its own on the page's request; no form-data, since the
 * body goes out as a text.
 *
 * Send hands the copy to the page that made the request. One that may
 * change something — anything but a GET or a HEAD, read from the method as
 * it stands now — asks first, as "Send again" does. The copy stays as typed
 * after a send.
 *
 * A `{{reference}}` in the copy is filled in at the send, as a Send fills
 * one. Its fields and tabs read their references as the request editor's
 * do: one nothing answers is marked before the send, and goes out as written.
 *
 * The copy is drawn at the size of the pane it stands in (`editor-sizes`);
 * the details below it at their own, as in a request's own tab.
 *
 * Nothing of a copy is saved. Its mark says it holds changes that were not
 * sent: it differs from the request as read, or as last sent from here.
 */

import { CaretRightOutlined } from '@ant-design/icons';
import type { EditedRequest, SendAgainRequest } from '@openheaders/core/request-lifecycle';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isMac } from '@openheaders/ui/shared/platform';
import { EditorSizesProvider } from '@openheaders/ui/workbench/components/editor-sizes/EditorSizesProvider';
import BodyTab from '@openheaders/ui/workbench/components/request-editor/BodyTab';
import { buildRequestUpdates, type Draft } from '@openheaders/ui/workbench/components/request-editor/draft';
import HeadersTab from '@openheaders/ui/workbench/components/request-editor/HeadersTab';
import ParamsTab from '@openheaders/ui/workbench/components/request-editor/ParamsTab';
import {
  buildRequestTabItems,
  type TabKey,
} from '@openheaders/ui/workbench/components/request-editor/request-tab-items';
import RequestUrlBar from '@openheaders/ui/workbench/components/request-editor/RequestUrlBar';
import { useSectionUnresolved } from '@openheaders/ui/workbench/components/request-editor/useSectionUnresolved';
import { Button, Tabs, Tooltip } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { sendEditedRequest } from '../../data/edit-and-send';
import { useSendAgainAsking } from '../../data/send-again-asking';
import { refusedSendWhenListed, type SentRequest, useListedRequests } from '../../data/sent-request';
import { SendAgainAsk } from '../SendAgainAsk';
import { StackedSplit } from '../StackedSplit';
import { type DrawRequestDetails, RequestEditAnswer, type SendOutcome } from './RequestEditAnswer';
import { copyToEdit, editedRequestOf, sameEditedRequest } from './request-copy';

const SEND_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

/** The request-editor tabs a copy carries content for. */
const EDIT_TAB_KEYS: readonly TabKey[] = ['params', 'headers', 'body'];

export interface RequestEditFormProps {
  /** The row the copy was read from, and whose page sends it. */
  requestId: string;
  /** The request that row would be sent again as. */
  request: SendAgainRequest;
  /** Mirrors whether the copy holds changes that were not sent. */
  onDirtyChange?: (dirty: boolean) => void;
  /** The listed request a send made; `null` while the list holds none. */
  findSentRequest: (sent: SentRequest) => string | null;
  /** Draws a listed request's details: those of the request a send made. */
  drawRequestDetails: DrawRequestDetails;
}

const RequestEditForm: React.FC<RequestEditFormProps> = ({
  requestId,
  request,
  onDirtyChange,
  findSentRequest,
  drawRequestDetails,
}) => {
  const t = useT();
  const { asks } = useSendAgainAsking();
  const listed = useListedRequests();
  const copy = useMemo(() => copyToEdit(request), [request]);
  const [draft, setDraft] = useState<Draft>(copy.draft);
  const [activeTab, setActiveTab] = useState<TabKey>('params');
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const [lastSent, setLastSent] = useState<EditedRequest | null>(null);

  const asRead = useMemo(() => editedRequestOf(copy.draft, copy), [copy]);
  const edited = useMemo(() => editedRequestOf(draft, copy), [draft, copy]);
  const dirty = !sameEditedRequest(edited, lastSent ?? asRead);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // The copy belongs to no collection: its references are read against the workspace alone.
  const draftUpdates = useMemo(() => buildRequestUpdates(draft), [draft]);
  const { sectionUnresolved } = useSectionUnresolved(draftUpdates, undefined);

  const method = edited.method.toUpperCase();
  const mayChange = method !== 'GET' && method !== 'HEAD';

  const send = useCallback(
    (confirmed: boolean) => {
      setSending(true);
      setOutcome(null);
      const sinceMs = Date.now();
      void sendEditedRequest(requestId, edited, confirmed).then(async (answer) => {
        if (!answer.ok) {
          // Where the page's own `fetch` failed, the row of the request it made says how: it is waited for.
          const made =
            'url' in answer ? await refusedSendWhenListed(listed, { method, url: answer.url, sinceMs }) : null;
          setSending(false);
          setOutcome({ ok: false, refusal: answer, made });
          return;
        }
        setSending(false);
        setLastSent(edited);
        // The address is the one that went out, its references filled in: the list holds the row under it.
        setOutcome({ ok: true, sent: { method, url: answer.url, sinceMs } });
      });
    },
    [requestId, edited, method, listed],
  );

  // A request that may change something goes on the person's yes: given at
  // the question, or once for all by its tick.
  const question = asks && mayChange ? { method } : undefined;
  const press = useCallback(() => {
    if (sending) return;
    if (question) setAsking(true);
    else send(mayChange);
  }, [sending, question, send, mayChange]);

  // ⌘/Ctrl+Enter sends from anywhere in the copy, as in the request editor:
  // captured, so the body editor does not take the chord for a new line.
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      event.stopPropagation();
      press();
    },
    [press],
  );

  const sendButton = (
    <Button
      type="primary"
      icon={<CaretRightOutlined />}
      size="small"
      loading={sending}
      data-testid="oh-request-edit-send"
      onClick={question ? undefined : press}
      style={{ fontSize: 11, flexShrink: 0 }}
    >
      {t('workbench.editors.request.send.label')}
    </Button>
  );

  const tabItems = buildRequestTabItems(draft, sectionUnresolved, t).filter((item) => EDIT_TAB_KEYS.includes(item.key));

  const fields = (
    <EditorSizesProvider step="dense">
      <div style={{ flex: '0 0 auto', padding: '4px 12px 0' }}>
        <Tabs
          size="small"
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as TabKey)}
          items={tabItems}
          className="rules-request-tabs"
          tabBarStyle={{ marginBottom: 0 }}
        />
      </div>
      <div
        className="dt-storagedoc-source dt-scrollbar"
        style={{ overflow: 'auto', overscrollBehavior: 'none', padding: '0 12px' }}
      >
        <div style={{ padding: '10px 0', flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
          {activeTab === 'params' && (
            <ParamsTab
              rows={draft.params}
              onChange={(params) => setDraft((d) => ({ ...d, params }))}
              pathRows={draft.pathParams}
              onPathChange={(pathParams) => setDraft((d) => ({ ...d, pathParams }))}
              url={draft.url}
              auth={draft.auth}
            />
          )}
          {activeTab === 'headers' && (
            <HeadersTab
              rows={draft.headers}
              onChange={(headers) => setDraft((d) => ({ ...d, headers }))}
              body={draft.body}
              auth={draft.auth}
              listsAutoHeaders={false}
            />
          )}
          {activeTab === 'body' &&
            (copy.bodyIsBytes ? (
              <span className="dt-col-muted" data-testid="oh-request-edit-body-bytes">
                {t('panel.inspector.requestEdit.bodyNotText')}
              </span>
            ) : (
              <BodyTab
                body={draft.body}
                onChange={(body) => setDraft((d) => ({ ...d, body }))}
                offersFormData={false}
              />
            ))}
        </div>
      </div>
    </EditorSizesProvider>
  );

  return (
    <div
      className="dt-storagedoc"
      data-testid="oh-request-edit"
      tabIndex={-1}
      style={{ outline: 'none' }}
      onKeyDownCapture={handleKeyDown}
    >
      <EditorSizesProvider step="dense">
        <div className="dt-storagedoc-toolbar">
          <RequestUrlBar draft={draft} setDraft={setDraft} onSend={press} />
          {question ? (
            <SendAgainAsk question={question} open={asking} onOpenChange={setAsking} onConfirm={() => send(true)}>
              {sendButton}
            </SendAgainAsk>
          ) : (
            <Tooltip
              placement="bottom"
              title={
                <ShortcutHintTitle label={SEND_SHORTCUT}>{t('workbench.editors.request.send.label')}</ShortcutHintTitle>
              }
            >
              {sendButton}
            </Tooltip>
          )}
        </div>
      </EditorSizesProvider>
      <StackedSplit
        top={fields}
        bottom={
          <RequestEditAnswer
            sending={sending}
            outcome={outcome}
            findSentRequest={findSentRequest}
            drawRequestDetails={drawRequestDetails}
          />
        }
      />
    </div>
  );
};

export default RequestEditForm;
