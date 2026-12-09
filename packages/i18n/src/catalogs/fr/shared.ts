/**
 * Shared namespace — French. Mirrors `catalogs/en/shared.ts` key for
 * key; see that file for the namespace rules.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const shared = {
  'shared.action.save': 'Enregistrer',
  'shared.action.cancel': 'Annuler',
  'shared.action.close': 'Fermer',
  'shared.action.copy': 'Copier',
  'shared.action.remove': 'Retirer',
  'shared.action.openWindowsSettings': 'Ouvrir les paramètres Windows',
  'shared.permissions.readOnlyLine':
    'Vous pouvez seulement lire cet espace de travail. Les modifications faites ici ne sont pas enregistrées.',
  'shared.toast.copiedToClipboard': 'Copié dans le presse-papiers',
  'shared.toast.copyFailed': 'Accès au presse-papiers refusé — copiez la valeur manuellement',
  'shared.count.rules': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} règle', many: '{count} règles', other: '{count} règles' }),

  // ── Top-level error boundary ─────────────────────────────────────────
  'shared.errorBoundary.title': 'Une erreur est survenue',
  'shared.errorBoundary.reload': 'Recharger',
  'shared.errorBoundary.rootSubtitle':
    'Open Headers a rencontré une erreur dont il n’a pas pu se remettre. Rechargez pour continuer : vos données sont en sécurité.',
  'shared.errorBoundary.reportIssue': 'Signaler un problème',
  'shared.errorBoundary.communityChat': 'Discuter avec nous sur Discord',
  'shared.errorBoundary.unit.tabTitle': 'Cet onglet a rencontré une erreur',
  'shared.errorBoundary.unit.windowTitle': 'Cette fenêtre d’outils a rencontré une erreur',
  'shared.errorBoundary.unit.hint': 'Le reste de l’application continue de fonctionner. Recharger le remonte.',
  'shared.errorBoundary.unit.closeTab': 'Fermer l’onglet',
  'shared.errorBoundary.unit.hideWindow': 'Masquer la fenêtre',

  // ── Invalidated-context notice (DevTools panel orphan watch) ────────
  'shared.contextInvalidated.title': 'Open Headers a été mis à jour ou rechargé',
  'shared.contextInvalidated.body': 'Fermez puis rouvrez DevTools pour continuer.',
} as const satisfies Catalog;
