/**
 * Vault reach — the same-device law as a send holds it. A vault entry
 * never leaves the device it was entered on (`@openheaders/core/sync`,
 * `reach-scope.ts`: the sync planes send none to a peer on another
 * device), so a send asked from another device reads none, at its
 * three seats:
 *
 *   - The resolver's seat: the resolver is built with no TOTP code and
 *     no secret manager asked (`buildResolver`'s `vaultUnread`), and the
 *     send resolves through {@link withholdVault} — a reference the
 *     vault would answer is a miss that rides as written, under this
 *     module's line.
 *   - The settings' seat: the context's vault is empty, so a setting
 *     that names an entry (a client certificate, a proxy credential)
 *     finds none and its name rides bare — the transport refuses the
 *     send, as it does for an entry this device does not hold.
 *   - The script's seat: the scope a script of the send reads is built
 *     over the same lookups and the same empty vault, so `oh.vault.get`
 *     answers no entry.
 *
 * Who asks is the door's word (`request-route/host.ts`), never the
 * frame's. An OAuth token and a live value are not the vault's: their
 * boundary is the person's paired devices, and a send reads them as
 * ever.
 */

import type { TemplateLookups } from '@openheaders/core/arrival-trust';
import type { ResolvedVariable } from '@openheaders/core/types';
import type { ResolutionError } from '@openheaders/core/variables';

/** The line a reference carries when the vault would have answered it and the asker sits on another device. */
export const OFF_DEVICE_VAULT_HINT =
  'Not read: a vault entry is read only for a send asked from the device that holds it.';

export interface VaultWithheldLookups extends TemplateLookups {
  /** The errors of a resolution through these lookups, each reference the vault would have answered under this module's line. */
  named(errors: readonly ResolutionError[]): ResolutionError[];
}

/** A namespace is never empty, so a flat name and a scoped one never share a key. */
function referenceKey(namespace: string | null, name: string): string {
  return `${namespace ?? ''}:${name}`;
}

function isOfVault(resolved: ResolvedVariable | null): boolean {
  return resolved !== null && resolved.scope === 'vault';
}

/**
 * The lookups of a send asked from another device: what the vault
 * would answer — a string, a TOTP entry, a secret manager's — comes
 * back as a miss, and no lower scope answers in its place.
 */
export function withholdVault(lookups: TemplateLookups): VaultWithheldLookups {
  const withheld = new Set<string>();
  return {
    flat: (name) => {
      const resolved = lookups.flat(name);
      if (!isOfVault(resolved)) return resolved;
      withheld.add(referenceKey(null, name));
      return null;
    },
    scoped: (name, namespace) => {
      const resolution = lookups.scoped(name, namespace);
      if (!isOfVault(resolution.resolved)) return resolution;
      withheld.add(referenceKey(namespace, name));
      return { resolved: null };
    },
    named: (errors) =>
      errors.map((error) =>
        withheld.has(referenceKey(error.namespace, error.variableName))
          ? { ...error, hint: OFF_DEVICE_VAULT_HINT }
          : error,
      ),
  };
}
