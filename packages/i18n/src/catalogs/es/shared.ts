/**
 * Shared namespace — Spanish. Mirrors `catalogs/en/shared.ts` key for
 * key; see that file for the namespace rules. Register contract for the
 * es catalogs (pattern-setter, S53 idiom): informal `tú` imperative
 * (`copia`, `actualiza`), sentence-case labels, inverted marks `¿¡`
 * with no space before closing `?!`, `«»` without inner spaces when
 * quoting, en's `{percent}%` figure style kept unspaced. Loanwords
 * ride raw as in fr: `back-end` (m.), `handshake` (m.), `token` (m.),
 * `popup` (m.), `WebSocket`, `vault` (lowercase). Header = encabezado;
 * request = solicitud; workspace = espacio de trabajo; pair =
 * emparejar.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const shared = {
  'shared.action.save': 'Guardar',
  'shared.action.cancel': 'Cancelar',
  'shared.action.close': 'Cerrar',
  'shared.action.copy': 'Copiar',
  'shared.action.remove': 'Quitar',
  'shared.action.openWindowsSettings': 'Abrir Configuración de Windows',
  'shared.permissions.readOnlyLine':
    'Solo puedes leer este espacio de trabajo. Los cambios que hagas aquí no se guardan.',
  'shared.toast.copiedToClipboard': 'Copiado al portapapeles',
  'shared.toast.copyFailed': 'Acceso al portapapeles denegado — copia el valor manualmente',
  'shared.count.rules': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} regla', many: '{count} reglas', other: '{count} reglas' }),

  // ── Top-level error boundary ─────────────────────────────────────────
  'shared.errorBoundary.title': 'Algo salió mal',
  'shared.errorBoundary.reload': 'Recargar',
  'shared.errorBoundary.rootSubtitle':
    'Open Headers encontró un error del que no pudo recuperarse. Recarga para continuar; tus datos están a salvo.',
  'shared.errorBoundary.reportIssue': 'Informar de un problema',
  'shared.errorBoundary.communityChat': 'Chatea con nosotros en Discord',
  'shared.errorBoundary.unit.tabTitle': 'Esta pestaña encontró un error',
  'shared.errorBoundary.unit.windowTitle': 'Esta ventana de herramientas encontró un error',
  'shared.errorBoundary.unit.hint': 'El resto de la aplicación sigue funcionando. Recargar la vuelve a montar.',
  'shared.errorBoundary.unit.closeTab': 'Cerrar pestaña',
  'shared.errorBoundary.unit.hideWindow': 'Ocultar ventana',

  // ── Invalidated-context notice (DevTools panel orphan watch) ────────
  'shared.contextInvalidated.title': 'Open Headers se ha actualizado o recargado',
  'shared.contextInvalidated.body': 'Cierra y vuelve a abrir DevTools para continuar.',
} as const satisfies Catalog;
