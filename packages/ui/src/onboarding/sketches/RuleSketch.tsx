import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { RuleMark, RuleSwitch } from './parts';

export const SAMPLE_HOST = 'app.openheaders.com';
export const LIVE_TOKEN = '{{live.token}}';
const HEADER_NAME = 'Authorization';

/**
 * A header rule's own window, to its name, its switch and what it sets.
 * `value` is what follows "Bearer"; a `{{reference}}` is drawn as one.
 * Compact, it leaves out where the rule applies.
 */
const RuleSketch: React.FC<{ value: string; compact?: boolean }> = ({ value, compact }) => {
  const t = useT();
  return (
    <div className={`onb-sk${compact ? ' is-flat' : ''}`} data-sketch="rule">
      <div className={`onb-row ${compact ? 'onb-mini-top' : 'onb-rule-top'}`}>
        <RuleMark />
        <b className="onb-grow">{t('onboarding.rules.ruleName')}</b>
        <RuleSwitch />
      </div>
      <div className={`onb-row ${compact ? 'onb-mini-fields' : 'onb-rule-fields'}`}>
        {!compact && <span className="onb-field">{t('onboarding.rules.addReplace')}</span>}
        <span className="onb-field onb-mono">{HEADER_NAME}</span>
        <span className="onb-field onb-mono onb-grow">
          Bearer {value.startsWith('{{') ? <span className="onb-ref">{value}</span> : value}
        </span>
      </div>
      {!compact && (
        <div className="onb-row onb-mid onb-rule-where">
          {t('onboarding.rules.urlPattern')}
          <span className="onb-mono" style={{ color: 'var(--onb-ink)' }}>
            {SAMPLE_HOST}
          </span>
        </div>
      )}
    </div>
  );
};

export default RuleSketch;
