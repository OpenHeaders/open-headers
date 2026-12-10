/**
 * What an item's sign-in leaves behind when the item leaves the app as
 * text: in an export, and in a copy of one item.
 *
 * Credential material goes; configuration stays. A secret in a required
 * field blanks instead of dropping, so the config stays schema-valid and
 * the completeness gate walks whoever takes the text to enter their own.
 */

import type { AuthConfig, AuthPoolEntry } from '../types/index';

function stripConfigSecrets<A extends AuthConfig>(auth: A): A {
  if (auth.type === 'oauth2') {
    // The secret and the assertion signing key — both credential
    // material; the rest of the assertion group is configuration.
    const { clientSecret: _omitted, assertionPrivateKey: _alsoOmitted, ...authWithoutSecret } = auth;
    return authWithoutSecret as A;
  }
  if (auth.type === 'aws-sigv4') {
    // `secretAccessKey` is a required field, so it blanks instead of
    // dropping — the imported config stays schema-valid and the
    // completeness gate walks the recipient to re-enter it. The
    // optional session token drops outright (short-lived anyway).
    const { sessionToken: _omitted, ...rest } = auth;
    return { ...rest, secretAccessKey: '' } as A;
  }
  if (auth.type === 'oauth1') {
    // Same shape as SigV4: the required `consumerSecret` blanks so the
    // config stays schema-valid; the optional `tokenSecret` and the RSA
    // `privateKey` — both key material — drop outright.
    const { tokenSecret: _omitted, privateKey: _alsoOmitted, ...rest } = auth;
    return { ...rest, consumerSecret: '' } as A;
  }
  if (auth.type === 'edgegrid') {
    // The required `clientSecret` is the signing-key material — blanks
    // so the config stays schema-valid; the two tokens are identifiers
    // that ride the wire anyway and survive.
    return { ...auth, clientSecret: '' } as A;
  }
  if (auth.type === 'asap') {
    // The required `privateKey` is the signing material — blanks so
    // the config stays schema-valid; the identifiers and claims
    // survive.
    return { ...auth, privateKey: '' } as A;
  }
  if (auth.type === 'hawk') {
    // The required `authKey` is the HMAC key material — blanks so the
    // config stays schema-valid and the completeness gate walks the
    // recipient to re-enter it.
    return { ...auth, authKey: '' } as A;
  }
  if (auth.type === 'jwt') {
    // Both signing-key fields are key material — blank whichever is
    // set; the claims/header JSON is configuration and survives.
    return { ...auth, secret: '', privateKey: '' } as A;
  }
  if (auth.type === 'http-signature') {
    // Both signing-key fields are key material — blank whichever is
    // set; the covered list, label and parameters are configuration
    // and survive.
    return { ...auth, secret: '', privateKey: '' } as A;
  }
  return auth;
}

/** A request of any kind: its own `auth`. */
export function stripAuthSecrets<E extends { auth?: AuthConfig }>(entity: E): E {
  return entity.auth === undefined ? entity : { ...entity, auth: stripConfigSecrets(entity.auth) };
}

/** A container's pool entries strip the same way as request auth;
 *  the pre-pool `auth` field too. */
export function stripPoolSecrets<E extends { auths?: AuthPoolEntry[]; auth?: AuthConfig }>(entity: E): E {
  const stripped = stripAuthSecrets(entity);
  if (entity.auths === undefined) return stripped;
  return { ...stripped, auths: entity.auths.map((e) => ({ ...e, config: stripConfigSecrets(e.config) })) };
}
