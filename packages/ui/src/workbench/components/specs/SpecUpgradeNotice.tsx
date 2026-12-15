/**
 * What an upgrade's confirm says before the text is rewritten: that the
 * whole text is written anew and Undo brings it back, then each thing
 * the new text has no place for, a line of a list. Words in, nothing
 * read here: the confirm is drawn outside the tab.
 */

import type React from 'react';

interface SpecUpgradeNoticeProps {
  lead: string;
  /** What stands over the list. */
  leftLead: string;
  /** What is left out, a line each. */
  lines: readonly string[];
}

const SpecUpgradeNotice: React.FC<SpecUpgradeNoticeProps> = ({ lead, leftLead, lines }) => (
  <div data-testid="spec-upgrade-notice">
    <div>{lead}</div>
    <div style={{ marginTop: 8 }}>{leftLead}</div>
    <ul style={{ margin: '4px 0 0', paddingInlineStart: 18 }} data-testid="spec-upgrade-left">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  </div>
);

export default SpecUpgradeNotice;
