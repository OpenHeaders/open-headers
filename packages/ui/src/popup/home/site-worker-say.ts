import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { TabSiteWorker } from './useTabSiteWorker';

/** What the home says of a site's service worker on the tab, in its short form, with the one act that answers it. */
export interface SiteWorkerSay {
  text: string;
  /** A rule is held back: said in the ring's colour. */
  heldBack: boolean;
  /** The act, named as the panel's line names it. */
  act: string;
  onAct: () => void;
}

export function siteWorkerSay(
  t: Translate,
  { state, setStopped, reload, reloadPastWorker, clearCopies }: TabSiteWorker,
): SiteWorkerSay | null {
  const count = state.count ?? state.addresses.length;
  switch (state.handling) {
    case 'none':
      return null;
    case 'bypassed':
      return {
        text: t('popup.home.siteWorker.bypassed'),
        heldBack: false,
        act: t('panel.siteWorker.stopBypassing'),
        onAct: () => setStopped(true),
      };
    case 'held':
      return {
        text: t('popup.home.siteWorker.answered', { count }),
        heldBack: true,
        act: t('panel.siteWorker.bypass'),
        onAct: () => setStopped(false),
      };
    case 'cleared':
      return {
        text: t('popup.home.siteWorker.cleared', { count }),
        heldBack: true,
        act: t('panel.siteWorker.reloadTab'),
        onAct: reload,
      };
    case 'kept':
      return {
        text: t('popup.home.siteWorker.kept', { count }),
        heldBack: true,
        act: t('panel.siteWorker.clear'),
        onAct: clearCopies,
      };
    case 'made':
      return {
        text: t('popup.home.siteWorker.answered', { count }),
        heldBack: true,
        act: t('panel.siteWorker.reloadWithoutIt'),
        onAct: reloadPastWorker,
      };
  }
}
