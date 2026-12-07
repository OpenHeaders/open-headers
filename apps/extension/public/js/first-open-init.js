/**
 * Pre-mount first-open mark.
 *
 * Loaded as a classic (non-module) script in popup.html / sidepanel.html
 * BEFORE the React bundle, like `theme-init.js`. Asks storage whether the
 * tour was ever finished and, where it was not, leaves
 * `data-oh-first-open` on the document element. The answer comes back
 * while the bundle is still loading, so the tour is part of the first
 * frame — and the popup's stylesheet gives its window a dialog's height
 * from the start, where the window used to open at the home's height and
 * grow when the tour arrived.
 *
 * The tour takes the mark off when it is closed (`popup/tour/first-open`).
 * Where the answer is late or storage is unreachable, nothing is marked
 * and the tour asks for itself after it mounts.
 *
 * Written as hand-authored JS (not TS) so it is copied verbatim to the
 * extension bundle without module wrapping, which would turn it into a
 * deferred script that runs too late.
 */
(function () {
  try {
    chrome.storage.local.get('onboardingCompleted', function (stored) {
      if (chrome.runtime.lastError || !stored || stored.onboardingCompleted) return;
      document.documentElement.setAttribute('data-oh-first-open', '');
    });
  } catch (_) {
    // No storage here — the tour's own read decides.
  }
})();
