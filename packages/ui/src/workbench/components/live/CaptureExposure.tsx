/**
 * A capture's exposure line: the switch that makes it a
 * `{{live.<name>}}`, and the name it is read by. One line for every
 * step that captures — a call's response and a send's or an expect's
 * message alike (the workflow runs plan, Decisions log, S86).
 *
 * Switching it on makes a live variable at the save; a capture no live
 * variable reads yet starts off, a new one starts on. The name is the
 * capture's own until another is typed.
 */

import type { DraftCapture } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { ConfigProvider, Input, Switch } from 'antd';
import type React from 'react';
import { scopeBadge } from '../shared/scope-colors';

interface Props {
  capture: DraftCapture;
  rowIndex: number;
  onChange: (next: DraftCapture) => void;
}

const CaptureExposure: React.FC<Props> = ({ capture, rowIndex, onChange }) => {
  const t = useT();
  // A read-only form switches every control off through the provider;
  // the input below sets its own `disabled` and must agree with it.
  const readOnly = ConfigProvider.useConfig().componentDisabled === true;
  const exposeLabel = t('workbench.editors.live.step.exposeAs');

  return (
    <div className="oh-wf-expose">
      <Switch
        size="small"
        checked={capture.exposed}
        onChange={(exposed) => {
          const next: DraftCapture = { ...capture, exposed };
          if (exposed && !capture.liveName.trim()) next.liveName = capture.name;
          onChange(next);
        }}
        aria-label={t('workbench.editors.live.step.exposeAria', { name: capture.name || rowIndex + 1 })}
      />
      <span className="oh-wf-quiet oh-wf-expose-label">
        {scopeBadge('live', 13)} {exposeLabel}
      </span>
      <span className="oh-wf-code oh-wf-quiet">{'{{'}live.</span>
      <Input
        className="oh-wf-code"
        disabled={readOnly || !capture.exposed}
        style={{ flex: '0 1 150px', minWidth: 60 }}
        placeholder={capture.name}
        aria-label={exposeLabel}
        value={capture.liveName}
        onChange={(e) => onChange({ ...capture, liveName: e.target.value })}
      />
      <span className="oh-wf-code oh-wf-quiet">{'}}'}</span>
      <InfoTrigger content={{ title: exposeLabel, summary: t('workbench.editors.live.step.exposeTooltip') }} />
    </div>
  );
};

export default CaptureExposure;
