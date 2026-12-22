/**
 * Who can see the workspace: every choice with the sentence of what it
 * means, so a choice is read before it is pressed. A reader who may not
 * change it, and a stored word this host does not know, get the fact
 * alone. A press is written at once.
 */

import { Radio, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import NamedLine from '../NamedLine';
import OpenCard from '../OpenCard';
import { VISIBILITY_LABELS, VISIBILITY_SAYS, type Visibility } from './visibility';

export interface VisibilityChoice {
  readonly value: Visibility;
  /** Said under the choice's name in place of its own sentence: why it cannot be chosen. */
  readonly refused?: string;
}

const VisibilityCard: React.FC<{
  /** The stored word, as it stands. */
  stored: string | undefined;
  /** The stored word as a choice of this host; null where it is none. */
  chosen: Visibility | null;
  choices: readonly VisibilityChoice[];
  canChange: boolean;
  writing: boolean;
  onChoose: (next: Visibility) => void;
}> = ({ stored, chosen, choices, canChange, writing, onChoose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const rule = `1px solid ${token.colorBorderSecondary}`;
  return (
    <OpenCard title={t('workbench.serverAdmin.access.whoTitle')}>
      {canChange && chosen !== null ? (
        <Radio.Group
          value={chosen}
          disabled={writing}
          onChange={(event) => {
            const next = choices.find((choice) => choice.value === event.target.value);
            if (next !== undefined && next.value !== chosen) onChoose(next.value);
          }}
          style={{ display: 'flex', flexDirection: 'column' }}
          data-testid="workspace-access-choices"
        >
          {choices.map((choice, at) => (
            <Radio
              key={choice.value}
              value={choice.value}
              disabled={choice.refused !== undefined}
              style={{
                alignItems: 'flex-start',
                width: '100%',
                marginInlineEnd: 0,
                padding: '6px 0',
                borderTop: at === 0 ? undefined : rule,
              }}
              data-testid={`workspace-access-choice-${choice.value}`}
            >
              <div style={{ color: choice.refused === undefined ? token.colorText : token.colorTextDisabled }}>
                {t(VISIBILITY_LABELS[choice.value])}
              </div>
              <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                {choice.refused ?? t(VISIBILITY_SAYS[choice.value])}
              </div>
            </Radio>
          ))}
        </Radio.Group>
      ) : (
        <div data-testid="workspace-access-fact">
          <NamedLine
            name={chosen === null ? (stored ?? '') : t(VISIBILITY_LABELS[chosen])}
            says={chosen === null ? '' : t(VISIBILITY_SAYS[chosen])}
          >
            {null}
          </NamedLine>
        </div>
      )}
    </OpenCard>
  );
};

export default VisibilityCard;
