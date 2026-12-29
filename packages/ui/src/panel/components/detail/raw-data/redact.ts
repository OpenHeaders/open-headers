/**
 * Header-value redaction for the Raw Data export pipeline.
 *
 * The danger this guards against: a user pastes a generated curl/fetch
 * snippet into a Slack thread or a bug report and ships a bearer token
 * or session cookie to people who shouldn't see it. So we mask by
 * default; the user must opt-in to include real values.
 *
 * Which names are masked is the panel's one list of secret header names.
 */

import { isSecretHeaderName } from '../../../data/headers/secret-header-names';

const REDACTED = '<redacted>';

export function maybeRedactHeaderValue(name: string, value: string, redact: boolean): string {
  if (!redact) return value;
  return isSecretHeaderName(name) ? REDACTED : value;
}

export const REDACTED_PLACEHOLDER = REDACTED;
