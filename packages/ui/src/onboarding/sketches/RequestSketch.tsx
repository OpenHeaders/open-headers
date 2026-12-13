import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { ActionButton, Json, Method, STATUS_OK } from './parts';

export const LOGIN_ADDRESS = 'http://api.openheaders.com/login';
export const LOGIN_BODY = ['{', '  "user": "john.doe@openheaders.io",', '  "pass": "correct-horse-battery"', '}'];
const LOGIN_ANSWER = ['{', '  "token": "oh_live_4f1c9a27d0",', '  "user": { "name": "John Doe" }', '}'];
const ANSWER_FACTS = '8 ms · 395 B';

/** The line a request is sent from: its method, its address, Send. */
export const RequestLine: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-row onb-req-top">
      <span className="onb-field">
        <Method name="POST" />
      </span>
      <span className="onb-field onb-mono onb-grow">{LOGIN_ADDRESS}</span>
      <ActionButton>{t('workbench.editors.request.send.label')}</ActionButton>
    </div>
  );
};

/** The line over an answer: that it is the response, its status, and how long and large it was. */
export const AnswerLine: React.FC<{ facts?: boolean }> = ({ facts }) => {
  const t = useT();
  return (
    <div className="onb-row onb-answer">
      <b>{t('panel.inspector.sections.response')}</b>
      <span className="onb-okchip">{STATUS_OK}</span>
      {facts && <span className="onb-dim">{ANSWER_FACTS}</span>}
    </div>
  );
};

/** A request and its answer. */
const RequestSketch: React.FC = () => (
  <div className="onb-sk" data-sketch="request">
    <RequestLine />
    <Json lines={LOGIN_BODY} />
    <AnswerLine facts />
    <Json lines={LOGIN_ANSWER} last />
  </div>
);

export default RequestSketch;
