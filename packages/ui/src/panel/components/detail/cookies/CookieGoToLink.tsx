/**
 * The link a sentence ends in when it names cookies the jar holds — the
 * one a new cookie would replace, the Secure one that holds a write
 * back, the one already at the place a move asks for. It shows those
 * cookies' rows in Storage's Cookies, highlighted and scrolled to, their
 * host among the listed ones: the seam a header row's "Show in Storage"
 * uses. Drawn only where the host can show a jar row and the sentence
 * names one.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { jarUrlOrigin } from '../../../data/cookies/cookie-hosts';
import { type JarCookiePlace, jarCookieRowKey } from '../../../data/cookies/cookie-jar-cache';
import { useRevealCookiesInStorage } from '../../../data/storage-reveal-intent';

interface CookieGoToLinkProps {
  /** The cookies the sentence names. */
  cookies: readonly JarCookiePlace[];
  /** The address their jar was read through — its host joins the listed ones. */
  jarUrl: string | undefined;
  /** Runs once the rows are shown. */
  onShown?: () => void;
}

export function CookieGoToLink({ cookies, jarUrl, onShown }: CookieGoToLinkProps) {
  const t = useT();
  const revealCookies = useRevealCookiesInStorage();
  const origin = jarUrl === undefined ? null : jarUrlOrigin(jarUrl);
  if (revealCookies === null || origin === null || cookies.length === 0) return null;
  const show = (): void => {
    revealCookies({ rows: cookies.map(jarCookieRowKey), origin });
    onShown?.();
  };
  const words = t(
    cookies.length === 1 ? 'panel.inspector.cookies.edit.goToCookie' : 'panel.inspector.cookies.edit.goToCookies',
  );
  return (
    <button type="button" className="dt-cookie-edit-goto" onClick={show}>
      {words} →
    </button>
  );
}
