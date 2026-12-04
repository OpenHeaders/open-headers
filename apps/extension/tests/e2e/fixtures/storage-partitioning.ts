/**
 * A browser switch that leaves storage partitioning ON for a spec.
 *
 * The runner starts Chromium with partitioning off, so a frame embedded
 * by another site shares its origin's own stores — which no shipped
 * browser does. A later `--disable-features` replaces the runner's
 * whole list, so this one names the runner's other features again and
 * leaves partitioning out.
 */
export const STORAGE_PARTITIONING_ON = `--disable-features=${[
  'AvoidUnnecessaryBeforeUnloadCheckSync',
  'BoundaryEventDispatchTracksNodeRemoval',
  'DestroyProfileOnBrowserClose',
  'DialMediaRouteProvider',
  'GlobalMediaControls',
  'HttpsUpgrades',
  'LensOverlay',
  'MediaRouter',
  'PaintHolding',
  'BlockOriginHeaderModificationOnRedirect',
  'Translate',
  'AutoDeElevate',
  'OptimizationHints',
].join(',')}`;
