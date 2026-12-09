import { RightOutlined } from '@ant-design/icons';
import type React from 'react';

interface CompanionRowProps {
  companion: 'devtools' | 'workflows';
  mark: React.ReactNode;
  name: string;
  /** What it holds, in a line; `null` while it is not known. */
  fact: string | null;
  /** Given, a press anywhere on the row opens it. */
  onOpen?: () => void;
  /** The row's own controls, at its end. */
  children?: React.ReactNode;
}

/** What rides with a pillar, as a quiet row under its card. */
const CompanionRow: React.FC<CompanionRowProps> = ({ companion, mark, name, fact, onOpen, children }) => (
  <div className="oh-home-companion" data-companion={companion}>
    {onOpen && <button type="button" className="oh-home-press" aria-label={name} onClick={onOpen} />}
    <span className="oh-home-tile oh-home-tile-small">{mark}</span>
    <div className="oh-home-text">
      <div className="oh-home-companion-name">{name}</div>
      <div className="oh-home-fact">{fact ?? ' '}</div>
    </div>
    {children}
    {onOpen && <RightOutlined className="oh-home-chevron" />}
  </div>
);

export default CompanionRow;
