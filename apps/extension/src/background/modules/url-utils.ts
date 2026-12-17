/**
 * URL Utilities — extension-side URL helpers: normalization for consistent
 * tracking keys and the trackable-scheme filter. Rule matching lives in
 * `@openheaders/core/utils` (rule-matcher).
 */

/**
 * Normalize a URL for consistent tracking
 * Removes fragments, normalizes case, handles IDN domains
 */
export function normalizeUrlForTracking(url: string): string {
  try {
    const urlObj = new URL(url);

    // Remove fragment
    urlObj.hash = '';

    // Normalize hostname to lowercase
    urlObj.hostname = urlObj.hostname.toLowerCase();

    // Remove default ports
    if (
      (urlObj.protocol === 'http:' && urlObj.port === '80') ||
      (urlObj.protocol === 'https:' && urlObj.port === '443')
    ) {
      urlObj.port = '';
    }

    // Remove trailing slash from pathname if it's just /
    if (urlObj.pathname === '/') {
      urlObj.pathname = '';
    }

    return urlObj.toString();
  } catch (_e) {
    // If URL parsing fails, return original
    return url.toLowerCase();
  }
}

// Non-trackable schemes as a Set for O(1) prefix checks
const NON_TRACKABLE_SCHEMES: readonly string[] = [
  'about:',
  'chrome:',
  'chrome-extension:',
  'edge:',
  'extension:',
  'moz-extension:',
  'opera:',
  'vivaldi:',
  'brave:',
  'data:',
  'blob:',
  'javascript:',
  'view-source:',
  'ws:',
  'wss:',
  'ftp:',
  'sftp:',
  'chrome-devtools:',
  'devtools:',
];

/**
 * Check if a URL should be tracked at all
 */
export function isTrackableUrl(url: string): boolean {
  if (!url) return false;

  const lowerUrl = url.toLowerCase();
  for (const scheme of NON_TRACKABLE_SCHEMES) {
    if (lowerUrl.startsWith(scheme)) {
      return false;
    }
  }

  return true;
}
