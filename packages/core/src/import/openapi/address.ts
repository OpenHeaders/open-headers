/**
 * Where a document that lists no servers says it is served
 * (`openapi-servers`) → the `{{baseUrl}}` collection variable, and the
 * base URL of an operation that lists schemes of its own.
 *
 * One base URL imports: the address of the first scheme a request is
 * sent over. The other schemes are named in a transform, and so is
 * what the document leaves out — a host, or a scheme a request is sent
 * over — since the address then holds what the text does not say.
 */

import { openApiAddresses } from '../../openapi-servers';
import { type ImportReport, recordTransform } from '../report';

function schemeOf(url: string): string {
  return url.slice(0, url.indexOf(':'));
}

/** The `{{baseUrl}}` the document's host, base path and schemes give. */
export function readRootAddress(doc: Record<string, unknown>, report: ImportReport): string {
  const { urls, hostSaid, schemeSaid, otherSchemes } = openApiAddresses(doc);
  const [baseUrl, ...others] = urls;
  if (!hostSaid) {
    recordTransform(report, {
      path: 'host',
      from: 'document without a host',
      to: baseUrl === '' ? 'empty {{baseUrl}} collection variable' : `{{baseUrl}} = ${baseUrl}`,
      reason:
        baseUrl === ''
          ? 'The document says no host — set {{baseUrl}} in the collection variables before sending.'
          : 'The document says no host — {{baseUrl}} holds its base path alone; write the host before it in the collection variables before sending.',
    });
    return baseUrl;
  }
  if (!schemeSaid) {
    recordTransform(report, {
      path: 'schemes',
      from: 'document without an http or https scheme',
      to: `{{baseUrl}} = ${baseUrl}`,
      reason:
        'The document lists no scheme a request is sent over — {{baseUrl}} was written with https; change it in the collection variables if the API is served over http.',
    });
  }
  const alsoListed = [...others.map(schemeOf), ...otherSchemes];
  if (alsoListed.length > 0) {
    recordTransform(report, {
      path: 'schemes',
      from: `${alsoListed.length + 1} schemes`,
      to: `{{baseUrl}} = ${baseUrl}`,
      reason: `Only one base URL imports — the first scheme a request is sent over became {{baseUrl}}; also listed: ${alsoListed.join(', ')}.`,
    });
  }
  return baseUrl;
}

/**
 * The base URL of an operation that lists schemes of its own, where
 * their first address is another than the document's: it is pinned on
 * the request literally, recorded as a transform. Undefined for an
 * operation that is called at the document's address.
 */
export function readOperationAddress(
  doc: Record<string, unknown>,
  ownSchemes: unknown,
  jsonPath: string,
  report: ImportReport,
): string | undefined {
  if (!Array.isArray(ownSchemes)) return undefined;
  const own = openApiAddresses(doc, ownSchemes);
  if (!own.hostSaid || !own.schemeSaid || own.urls[0] === openApiAddresses(doc).urls[0]) return undefined;
  recordTransform(report, {
    path: `${jsonPath}.schemes`,
    from: 'operation-level schemes',
    to: own.urls[0],
    reason: 'This operation lists its own schemes — the first one a request is sent over became the request base URL.',
  });
  return own.urls[0];
}
