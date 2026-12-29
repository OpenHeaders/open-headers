import { openExternalLink } from '../open-external';
import { noteFeatureUsed } from '../product-telemetry';
import { DESKTOP_DOWNLOAD_URL } from './update-feed';

/**
 * Open a desktop installer, or the website's install section when none
 * is named. Download intent — the extension→desktop funnel signal
 * (plan §3, S16).
 */
export function openDesktopDownload(url: string = DESKTOP_DOWNLOAD_URL): void {
  noteFeatureUsed('desktop-download');
  openExternalLink(url);
}
