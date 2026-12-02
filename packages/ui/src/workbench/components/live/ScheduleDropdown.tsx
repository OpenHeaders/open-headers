/**
 * ScheduleDropdown — when a workflow runs, said and set in its header
 * (the workflow runs plan, Decisions log, S42): the schedule in a word,
 * and under a press the kinds of schedule with a check on the one in
 * force, then that kind's own fields. Run by hand has no fields, and
 * picking it closes the list; a kind with fields keeps the list open so
 * they can be set.
 *
 * `expires-in` and `expires-at` look similar but drive different math —
 * one reads a RELATIVE duration (seconds until expiry, like OAuth's
 * `expires_in`), the other an ABSOLUTE timestamp (epoch milliseconds,
 * like a JWT `exp` claim). Their words say which, and the example under
 * their fields shows it, one run with each kind a slice of it.
 *
 * A workflow that holds a session step runs by hand: the word stays, the
 * list is off, and an (i) beside it says why. A policy that is not
 * manual yet stays open so it can be set.
 *
 * A saved workflow's list opens with one row of another kind, above a
 * divider (Decisions log, S58): Pause schedule, or Resume schedule with
 * when it was paused. That row acts at once and closes the list; the
 * kinds under it still edit the draft.
 */

import { DownOutlined, PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { type DraftWorkflow, isSessionStep } from '@openheaders/core/live';
import type { RefreshPolicy } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { Button, ConfigProvider, Dropdown, type MenuProps } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import CappedMenuPopup from '../shared/CappedMenuPopup';
import { menuCheckIcon } from '../shared/menu-check';
import { describeSchedule, describeSchedulePause } from './live-display';
import RefreshPolicyEditor, { captureTargetsOf, defaultPolicyFor } from './RefreshPolicyEditor';
import { usePanelSizes } from './use-panel-sizes';

const KINDS: { kind: RefreshPolicy['kind']; labelKey: MessageKey }[] = [
  { kind: 'manual', labelKey: 'workbench.editors.live.refreshPolicy.manual' },
  { kind: 'interval', labelKey: 'workbench.editors.live.refreshPolicy.interval' },
  { kind: 'expires-in', labelKey: 'workbench.editors.live.refreshPolicy.expiresIn' },
  { kind: 'expires-at', labelKey: 'workbench.editors.live.refreshPolicy.expiresAt' },
];

const isKind = (key: string): key is RefreshPolicy['kind'] => KINDS.some((each) => each.kind === key);

const POPUP_WIDTH = 330;

const PAUSE_KEY = 'pause';

/** The saved workflow's pause, as its header holds it. */
export interface SchedulePauseRow {
  paused: boolean;
  /** When it was paused: said at the row's right. */
  pausedAt: number | undefined;
  /** Who paused it, by name — absent where the pause names nobody this surface can name. */
  pausedBy?: string;
  /** Between a press and its answer: the row is off. */
  pressing: boolean;
  /** Pause the schedule, or resume it — applied at once. */
  onPress: () => void;
}

interface Props {
  draft: DraftWorkflow;
  onChange: (next: RefreshPolicy) => void;
  /** The workflow is read-only here: the word stays and the list is off. */
  readOnly?: boolean;
  /** A saved workflow's pause; a draft never saved has none. */
  pause?: SchedulePauseRow;
}

const ScheduleDropdown: React.FC<Props> = ({ draft, onChange, readOnly = false, pause }) => {
  const t = useT();
  const { fontSize, theme: sizes } = usePanelSizes();
  const [open, setOpen] = useState(false);
  const { refresh } = draft;
  const captures = useMemo(() => captureTargetsOf(draft), [draft]);
  const runsByHand = draft.steps.some(isSessionStep) && refresh.kind === 'manual';

  const pick = (kind: RefreshPolicy['kind']) => {
    if (kind !== refresh.kind) onChange(defaultPolicyFor(kind, captures));
    if (kind === 'manual') setOpen(false);
  };

  const pauseItems: NonNullable<MenuProps['items']> =
    pause === undefined
      ? []
      : [
          {
            key: PAUSE_KEY,
            icon: pause.paused ? <PlayCircleOutlined /> : <PauseCircleOutlined />,
            disabled: pause.pressing,
            label: (
              <span
                data-testid="wf-schedule-pause"
                data-paused={pause.paused}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}
              >
                {t(
                  pause.paused
                    ? 'workbench.editors.live.workflow.resumeSchedule'
                    : 'workbench.editors.live.workflow.pauseSchedule',
                )}
                {pause.pausedAt !== undefined && (
                  <span data-testid="wf-schedule-pause-when" style={{ color: 'var(--ant-color-text-secondary)' }}>
                    {describeSchedulePause({ at: pause.pausedAt, by: pause.pausedBy }, t)}
                  </span>
                )}
              </span>
            ),
          },
          { type: 'divider' },
        ];

  return (
    <>
      <Dropdown
        open={open}
        disabled={readOnly || runsByHand}
        trigger={['click']}
        placement="bottomRight"
        // A row pressed leaves the list open for its fields; `pick` closes it where there are none.
        onOpenChange={(next, info) => {
          if (info.source === 'trigger') setOpen(next);
        }}
        menu={{
          items: [
            ...pauseItems,
            ...KINDS.map(({ kind, labelKey }) => ({
              key: kind,
              icon: menuCheckIcon(refresh.kind === kind),
              label: (
                <span data-testid={`wf-schedule-kind-${kind}`} data-checked={refresh.kind === kind}>
                  {t(labelKey)}
                </span>
              ),
            })),
          ],
          onClick: ({ key }) => {
            if (isKind(key)) pick(key);
            else if (key === PAUSE_KEY && pause !== undefined) {
              pause.onPress();
              setOpen(false);
            }
          },
        }}
        popupRender={(menu) => (
          <ConfigProvider componentSize="small" theme={sizes}>
            <div data-testid="wf-schedule-menu" style={{ width: POPUP_WIDTH, fontSize }}>
              <CappedMenuPopup
                menu={menu}
                maxHeight={undefined}
                footer={
                  refresh.kind === 'manual' ? undefined : (
                    <div className="oh-wf-schedule-fields" data-field-path={LIVE_WORKFLOW_FIELD.refresh}>
                      <RefreshPolicyEditor value={refresh} onChange={onChange} availableCaptures={captures} />
                    </div>
                  )
                }
              />
            </div>
          </ConfigProvider>
        )}
      >
        <Button size="small" type="text" data-testid="wf-header-schedule">
          {describeSchedule(refresh, t)}
          <DownOutlined style={{ fontSize: 9 }} />
        </Button>
      </Dropdown>
      {runsByHand && (
        <InfoTrigger
          content={{
            title: t('workbench.editors.live.form.runsSection'),
            summary: t('workbench.editors.live.form.sessionPolicyInfo'),
          }}
        />
      )}
    </>
  );
};

export default ScheduleDropdown;
