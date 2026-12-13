import { CheckOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import type { WorkspaceIntent } from '@openheaders/core/workspace-intent';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EVERY_POPUP_OFFER, type PopupOffers } from '@openheaders/ui/popup/offers/popup-offers';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';
import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { ONBOARDING_STEP_TOTAL, ONBOARDING_STEPS, ONBOARDING_STEPS_ALLOW_FIRST, type OnboardingStepId } from './flow';
import { STAGES } from './stages';
import type { OnboardingToolbar } from './toolbar';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

/** What the person may be offered to make from this page. */
export type OnboardingOffers = Pick<PopupOffers, 'newRule' | 'newRequest' | 'importDoor'>;

interface CreateAction {
  offer: 'newRule' | 'newRequest';
  intent: WorkspaceIntent;
  labelKey: 'onboarding.rules.create' | 'onboarding.requests.create';
}

/** The workbench's own way in for the thing a step shows, where the step has one. */
const CREATE: Partial<Record<OnboardingStepId, CreateAction>> = {
  rules: { offer: 'newRule', intent: { kind: 'create-rule', ruleType: 'header' }, labelKey: 'onboarding.rules.create' },
  requests: { offer: 'newRequest', intent: { kind: 'create-api-request' }, labelKey: 'onboarding.requests.create' },
};

/**
 * What the first card is told. It is the pin, with the toolbar it draws —
 * or, where the browser asks before an extension may work on a site, the
 * allowing of it.
 */
type FirstCardProps =
  | {
      /** Whether the toolbar holds the button; null where the browser cannot say. */
      pinned: boolean | null;
      /** The browser whose toolbar step 1 draws; Chrome's where nothing is handed in. */
      toolbar?: OnboardingToolbar;
      allowed?: undefined;
    }
  | {
      /** Whether the extension is allowed on every website; null where the browser cannot say. */
      allowed: boolean | null;
      pinned?: undefined;
      toolbar?: undefined;
    };

export type OnboardingProps = FirstCardProps & {
  /** Every offer where nothing is handed in. */
  offers?: OnboardingOffers;
  /** Whether "Inspect this tab" opens the panel in a window of its own; it does where nothing is handed in. */
  inspectsInWindow?: boolean;
};

/**
 * The page a new install opens on: a rail of four steps beside one card.
 * It makes nothing itself — each way out is a jump into the workspace.
 */
const Onboarding: React.FC<OnboardingProps> = ({
  pinned = null,
  toolbar = 'chrome',
  allowed,
  offers = EVERY_POPUP_OFFER,
  inspectsInWindow = true,
}) => {
  const t = useT();
  const [at, setAt] = useState(0);
  const steps = allowed === undefined ? ONBOARDING_STEPS : ONBOARDING_STEPS_ALLOW_FIRST;
  const last = steps.length - 1;
  const step = steps[at]!;
  const Stage = STAGES[step.id];
  const create = CREATE[step.id];

  const go = useCallback((intent: WorkspaceIntent) => () => void openWorkspace(intent, 'onboarding'), []);
  const next = useCallback(() => setAt((current) => Math.min(last, current + 1)), [last]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'ArrowRight') setAt((current) => Math.min(last, current + 1));
      if (event.key === 'ArrowLeft') setAt((current) => Math.max(0, current - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);

  return (
    <div className="oh-onb">
      <div className="onb-wrap">
        <nav className="onb-rail">
          <div className="onb-lock">
            <img src={logoUrl} alt="" />
            <span>Open Headers</span>
          </div>
          <h1 className="onb-serif">{t('onboarding.rail.heading')}</h1>
          <p className="onb-lead">{t('onboarding.rail.lead')}</p>
          <ol className="onb-steps">
            {steps.map((each, index) => {
              const state = `${each.followUp ? ' is-sub' : ''}${index === at ? ' is-on' : ''}${index < at ? ' is-done' : ''}`;
              return (
                <li key={each.id} className={each.followUp ? 'is-sub' : undefined}>
                  <button
                    type="button"
                    className={`onb-step${state}`}
                    aria-current={index === at ? 'step' : undefined}
                    onClick={() => setAt(index)}
                  >
                    <span className="onb-num">{each.followUp ? null : index < at ? <CheckOutlined /> : each.number}</span>
                    {t(each.nameKey)}
                  </button>
                </li>
              );
            })}
          </ol>
          {at !== last && (
            <div className="onb-skip">
              <button type="button" className="onb-link" onClick={go({ kind: 'open-workspace' })}>
                {t('onboarding.rail.skip')}
              </button>
            </div>
          )}
          {offers.importDoor && (
            <div className="onb-foot">
              {t('onboarding.rail.migrateAsk')}
              <br />
              <button type="button" className="onb-link" onClick={go({ kind: 'open-migrate-modal' })}>
                {t('workbench.shell.empty.migrate')}
              </button>
            </div>
          )}
        </nav>
        <main className="onb-card" data-step={step.id}>
          <Stage pinned={pinned} toolbar={toolbar} allowed={allowed ?? null} inspectsInWindow={inspectsInWindow} />
          <div className="onb-go">
            {at === last ? (
              <button type="button" className="onb-btn" onClick={go({ kind: 'open-workspace' })}>
                {t('popup.home.openWorkspace')}
              </button>
            ) : (
              <button type="button" className="onb-btn" onClick={next}>
                {t('onboarding.next')}
              </button>
            )}
            {create && offers[create.offer] && (
              <button type="button" className="onb-btn is-ghost" onClick={go(create.intent)}>
                {t(create.labelKey)}
              </button>
            )}
            <span className="onb-count">
              {t('onboarding.stepCount', { current: step.number, total: ONBOARDING_STEP_TOTAL })}
            </span>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Onboarding;
