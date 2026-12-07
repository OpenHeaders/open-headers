import { AppstoreOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { hostStorage, UI } from '@openheaders/core/storage';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ApiRequestsIcon, RequestRulesIcon } from '@openheaders/ui/shared/icons';
import { isFirefox } from '@openheaders/ui/shared/platform';
import { useSurface } from '@openheaders/ui/shared/surface';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';
import { Button, Tour, type TourProps } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePopupOffers } from '../offers/PopupOffersContext';
import { usePopupDialogRoom } from '../room/PopupRoom';
import { useKeyboardNav } from '../shortcuts/KeyboardNavContext';
import { clearFirstOpenMark, isFirstOpenMarked } from '../tour/first-open';
import { openSiteRule } from '../tour/open-site-rule';
import { PanelExample, RequestExample, RuleExample, WorkflowExample } from '../tour/TourExamples';
import { useTourSite } from '../tour/useTourSite';
import WorkspaceSketch from '../tour/WorkspaceSketch';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

/** A step's card is as wide as it asks, and never wider than the surface. */
const cardWidth = (px: number): string => `min(${px}px, calc(100vw - 16px))`;
/** The welcome's two tiles side by side: the widest step. */
const WELCOME_WIDTH = 760;

interface OnboardingTourProps {
  open: boolean | null;
  onClose: () => void;
}

function getTarget(selector: string): HTMLElement | null {
  return document.querySelector(selector);
}

const Kbd: React.FC<{ children: string }> = ({ children }) => (
  <span className="kbd-key oh-tour-key">{children}</span>
);

const StepTitle: React.FC<{ mark: React.ReactNode; children: string }> = ({ mark, children }) => (
  <span className="oh-tour-title">
    {mark}
    <span>{children}</span>
  </span>
);

const PillarTile: React.FC<{ mark: React.ReactNode; name: string; says: string; children: React.ReactNode }> = ({
  mark,
  name,
  says,
  children,
}) => (
  <div className="oh-tour-tile">
    <div className="oh-tour-tile-head">
      <span className="oh-home-tile">{mark}</span>
      <div>
        <div className="oh-tour-name">{name}</div>
        <div className="oh-tour-says">{says}</div>
      </div>
    </div>
    {children}
  </div>
);

/**
 * The popup's and the side panel's tour: four steps over the home — the
 * two pillars, each pillar with what rides with it, and the workspace
 * they live in. It comes up on the first open and again by its key.
 */
const OnboardingTour: React.FC<OnboardingTourProps> = ({ open, onClose }) => {
  const t = useT();
  const surface = useSurface();
  const { newRule, newRequest, importDoor } = usePopupOffers();
  const { setIsTourOpen } = useKeyboardNav();
  // A first open the host has already marked is drawn with the tour in
  // its first frame.
  const [isVisible, setIsVisible] = useState(() => open === null && isFirstOpenMarked());
  const [currentStep, setCurrentStep] = useState(0);
  const site = useTourSite(isVisible);
  usePopupDialogRoom(isVisible);

  // Where no mark was left, ask whether the tour was ever finished.
  useEffect(() => {
    if (open !== null || isFirstOpenMarked()) return;
    void hostStorage.get(UI.onboardingCompleted).then((done) => {
      if (!done) setIsVisible(true);
    });
  }, [open]);

  // Controlled mode: open prop overrides
  useEffect(() => {
    if (open !== null) {
      setIsVisible(open);
      if (open) setCurrentStep(0);
    }
  }, [open]);

  // Sync tour visibility to keyboard nav context
  useEffect(() => {
    setIsTourOpen(isVisible);
  }, [isVisible, setIsTourOpen]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    setCurrentStep(0);
    clearFirstOpenMark();
    void hostStorage.set(UI.onboardingCompleted, true);
    onClose();
  }, [onClose]);

  /** A way out of the tour into the workspace: the tour is finished by taking it. */
  const leaveFor = useCallback(
    (go: () => Promise<unknown>) => () => {
      handleClose();
      void go();
    },
    [handleClose],
  );

  const migrate = useMemo(
    () =>
      importDoor ? (
        <Button
          type="link"
          size="small"
          className="oh-tour-migrate"
          onClick={leaveFor(() => openWorkspace({ kind: 'open-migrate-modal' }, surface.mode))}
        >
          {t('popup.tour.migrateButton')}
        </Button>
      ) : null,
    [importDoor, leaveFor, surface.mode, t],
  );

  const indicatorsRender: TourProps['indicatorsRender'] = useCallback(
    (current: number, total: number) => (
      <span className="oh-tour-foot">
        {current === 0 && migrate}
        <span className="oh-tour-count">{t('popup.tour.stepIndicator', { current: current + 1, total })}</span>
      </span>
    ),
    [migrate, t],
  );

  const actionsRender: TourProps['actionsRender'] = useCallback(
    (originNode: React.ReactNode, { current, total }: { current: number; total: number }) => {
      if (current !== total - 1) return originNode;
      // The last step ends in the workspace: Finish is the quiet way out.
      return (
        <>
          <Button size="small" className="ant-tour-prev-btn" onClick={() => setCurrentStep(current - 1)}>
            <span className="oh-tour-button">
              <Kbd>{'←'}</Kbd>
              <span>{t('popup.tour.previous')}</span>
            </span>
          </Button>
          <Button size="small" onClick={handleClose}>
            <span className="oh-tour-button">
              <span>{t('popup.tour.finish')}</span>
              {!isFirefox && <Kbd>Esc</Kbd>}
            </span>
          </Button>
          <Button
            size="small"
            type="primary"
            className="ant-tour-next-btn"
            icon={<AppstoreOutlined />}
            onClick={leaveFor(() => openWorkspace({ kind: 'open-workspace' }, surface.mode))}
          >
            {t('popup.home.openWorkspace')}
          </Button>
        </>
      );
    },
    [handleClose, leaveFor, surface.mode, t],
  );

  const sharedStepProps = useMemo(
    () => ({
      prevButtonProps: {
        children: (
          <span className="oh-tour-button">
            <Kbd>{'←'}</Kbd>
            <span>{t('popup.tour.previous')}</span>
          </span>
        ),
      },
      nextButtonProps: {
        children: (
          <span className="oh-tour-button">
            <span>{t('popup.tour.next')}</span>
            <Kbd>{'→'}</Kbd>
          </span>
        ),
      },
      closable: {
        // Firefox dismisses the popup/side panel on Esc before the page sees
        // the key, so the Esc hint would be a lie there — show a plain X.
        closeIcon: isFirefox ? (
          <CloseOutlined style={{ fontSize: 14 }} />
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <kbd className="kbd-key" style={{ fontSize: 13, height: 24, minWidth: 32, padding: '0 6px' }}>
              Esc
            </kbd>
            <span style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)' }}>{t('popup.tour.migrateOr')}</span>
            <CloseOutlined style={{ fontSize: 14 }} />
          </span>
        ),
      },
    }),
    [t],
  );

  const beside = surface.mode === 'sidepanel' ? ('bottom' as const) : null;

  const steps: TourProps['steps'] = useMemo(
    () => [
      {
        title: (
          <StepTitle mark={<img src={logoUrl} alt="" className="oh-tour-logo" />}>
            {t('popup.tour.welcomeTitle')}
          </StepTitle>
        ),
        styles: { section: { width: cardWidth(WELCOME_WIDTH) } },
        description: (
          <div data-tour-step="welcome">
            <div className="oh-tour-lead">
              {t('popup.tour.lead')} <span className="oh-tour-lead-time">{t('popup.tour.leadTime')}</span>
            </div>
            <div className="oh-tour-pair">
              <PillarTile
                mark={<RequestRulesIcon />}
                name={t('workbench.toolWindows.httpRules')}
                says={t('popup.tour.interceptorSays')}
              >
                <RuleExample site={site?.host ?? null} />
              </PillarTile>
              <PillarTile
                mark={<ApiRequestsIcon />}
                name={t('workbench.toolWindows.apiRequests')}
                says={t('popup.tour.requestsSays')}
              >
                <RequestExample />
              </PillarTile>
            </div>
          </div>
        ),
        ...sharedStepProps,
      },
      {
        title: (
          <StepTitle
            mark={
              <span className="oh-home-tile oh-home-tile-small">
                <RequestRulesIcon />
              </span>
            }
          >
            {t('workbench.toolWindows.httpRules')}
          </StepTitle>
        ),
        styles: { section: { width: cardWidth(380) } },
        description: (
          <div data-tour-step="interceptor">
            <div className="oh-tour-text">{t('popup.tour.interceptorText')}</div>
            <RuleExample site={site?.host ?? null} withEffect />
            <PanelExample />
            {newRule && (
              <Button
                size="small"
                className="oh-tour-try"
                icon={<PlusOutlined />}
                onClick={leaveFor(() => openSiteRule(site?.urlFilter ?? null, surface.mode))}
              >
                {t(site ? 'popup.tour.tryRuleHere' : 'popup.tour.tryRule')}
              </Button>
            )}
          </div>
        ),
        target: () => getTarget('.oh-home-card[data-pillar="interceptor"]')!,
        placement: beside ?? ('rightTop' as const),
        ...sharedStepProps,
      },
      {
        title: (
          <StepTitle
            mark={
              <span className="oh-home-tile oh-home-tile-small">
                <ApiRequestsIcon />
              </span>
            }
          >
            {t('workbench.toolWindows.apiRequests')}
          </StepTitle>
        ),
        styles: { section: { width: cardWidth(380) } },
        description: (
          <div data-tour-step="api-requests">
            <div className="oh-tour-text">{t('popup.tour.requestsText')}</div>
            <RequestExample withBody />
            <WorkflowExample />
            <div className="oh-tour-ways">
              {newRequest && (
                <Button
                  size="small"
                  className="oh-tour-try"
                  icon={<PlusOutlined />}
                  onClick={leaveFor(() => openWorkspace({ kind: 'create-api-request' }, surface.mode))}
                >
                  {t('popup.tour.tryRequest')}
                </Button>
              )}
              {migrate}
            </div>
          </div>
        ),
        target: () => getTarget('.oh-home-card[data-pillar="api-requests"]')!,
        placement: beside ?? ('leftTop' as const),
        ...sharedStepProps,
      },
      {
        title: (
          <StepTitle
            mark={
              <span className="oh-home-tile oh-home-tile-small">
                <AppstoreOutlined />
              </span>
            }
          >
            {t('popup.tour.workspaceTitle')}
          </StepTitle>
        ),
        styles: { section: { width: cardWidth(460) } },
        description: (
          <div data-tour-step="workspace">
            <div className="oh-tour-text">{t('popup.tour.workspaceText')}</div>
            <WorkspaceSketch site={site?.host ?? null} />
          </div>
        ),
        target: () => getTarget('.oh-home-open-workspace')!,
        placement: 'bottomLeft' as const,
        ...sharedStepProps,
      },
    ],
    [sharedStepProps, t, site, newRule, newRequest, migrate, leaveFor, surface.mode, beside],
  );

  // Unmounted while hidden: a mounted Tour subscribes to window resize
  // and measures its target on every event, which the popup surface
  // fires on ordinary hover.
  if (!isVisible) return null;

  return (
    <Tour
      open={isVisible}
      current={currentStep}
      onChange={setCurrentStep}
      onClose={handleClose}
      steps={steps}
      indicatorsRender={indicatorsRender}
      actionsRender={actionsRender}
      disabledInteraction
      mask={{ color: 'rgba(0, 0, 0, 0.6)' }}
      scrollIntoViewOptions={false}
      getPopupContainer={() => document.getElementById('root') || document.body}
      rootClassName="oh-tour"
      zIndex={3000}
    />
  );
};

export default OnboardingTour;
