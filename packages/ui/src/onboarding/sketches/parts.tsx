/**
 * The small marks the sketches share, each drawn as the product draws it:
 * a request's method, the dot of a request a rule changed, a rule's
 * switch, a passed step's tick, a line of the Network list.
 */

import { CaretRightFilled, CheckOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

/** A good answer's status line, as the wire writes it. */
export const STATUS_OK = '200 OK';

const RULE_MARK = 'HEAD ↑';

/** The mark of a header rule that changes a request, as a rule's row carries it. */
export const RuleMark: React.FC = () => <span className="onb-hd">{RULE_MARK}</span>;

export const Method: React.FC<{ name: 'POST' | 'GET' | 'HTTP' | 'MQTT' }> = ({ name }) => (
  <span className={`onb-meth is-${name.toLowerCase()}`}>{name}</span>
);

/** A rule's switch, on, with its word inside it. */
export const RuleSwitch: React.FC = () => {
  const t = useT();
  return (
    <span className="onb-switch">
      <i />
      <span>{t('panel.quickEditor.enabledOn')}</span>
    </span>
  );
};

export const Tick: React.FC = () => (
  <span className="onb-tick">
    <CheckOutlined />
  </span>
);

/** The filled button a request is sent with, or a workflow run. */
export const ActionButton: React.FC<{ children: string }> = ({ children }) => (
  <span className="onb-send">
    <CaretRightFilled />
    {children}
  </span>
);

export interface NetworkLine {
  name: string;
  status: number;
  type: string;
  time: string;
  /** The square mark of a document, a stylesheet or an image; a request's is round. */
  kind?: 'doc' | 'css' | 'img';
  selected?: boolean;
}

/** A line of the Network list: refused in red, or with the dot of a request a rule changed. */
export const NetworkRow: React.FC<{ line: NetworkLine }> = ({ line }) => {
  const refused = line.status >= 400;
  const classes = ['onb-net-row', refused ? 'is-bad' : '', line.selected ? 'is-sel' : ''].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      <i className="onb-dot" />
      <span className="onb-net-name">
        <i className={`onb-ric${line.kind ? ` is-${line.kind}` : ''}`} />
        {line.name}
      </span>
      <span>{line.status}</span>
      <span className="onb-mid">{line.type}</span>
      <span className="onb-net-time">{line.time}</span>
    </div>
  );
};

/** A body of JSON, a line a row; `"key"` and `"value"` take the editor's two colours. */
export const Json: React.FC<{ lines: readonly string[]; last?: boolean }> = ({ lines, last }) => (
  <div className={`onb-code${last ? ' is-last' : ''}`}>
    {lines.map((line) => (
      <div key={line}>
        {line.split(/("[^"]*")/).map((part, at) => {
          if (!part.startsWith('"')) return part;
          const isKey = line.slice(line.indexOf(part) + part.length).startsWith(':');
          // The parts of a line stand in their order and never move.
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed drawing
          return <span key={at} className={isKey ? 'onb-k' : 'onb-v'}>{part}</span>;
        })}
      </div>
    ))}
  </div>
);
