/**
 * Where an AsyncAPI text writes a message, by the rule its version
 * writes its parts by: said in keys and names, for the reader of a
 * text's syntax and the reader of what the text says alike.
 *
 * A reusable message is written under its name. A channel that lists
 * its messages writes each under a name of its own; a channel that
 * writes its operations itself has each write the message it is of,
 * under `message`: one, or each of a list under `oneOf`
 * (`channel-operations`). The channel is the document's own or a
 * reusable one.
 */

import { ASYNCAPI_MESSAGE_CHOICE, ASYNCAPI_OPERATION_MESSAGE, asyncApiChannelOperation } from './channel-operations';
import type { AsyncApiRule } from './rule';

const REUSABLE = 'components';

/** The names that lead on from a message a channel writes, after the channel's own. */
function inChannelMessage(rule: AsyncApiRule, inner: readonly string[]): readonly string[] | null {
  if (!rule.inChannels) return inner[0] === 'messages' && inner.length >= 2 ? inner.slice(2) : null;
  if (asyncApiChannelOperation(rule, inner[0] ?? '') === null || inner[1] !== ASYNCAPI_OPERATION_MESSAGE) return null;
  const said = inner.slice(2);
  // One of a list: the message is the item, and what holds the list is none.
  if (said[0] !== ASYNCAPI_MESSAGE_CHOICE) return said;
  return said.length >= 2 && /^\d+$/.test(said[1]) ? said.slice(2) : null;
}

/**
 * The names that lead on from a message to a place inside it — none for
 * the message itself. Null for a place that is in no message.
 */
export function asyncApiInMessage(rule: AsyncApiRule, path: readonly string[]): readonly string[] | null {
  const reusable = path[0] === REUSABLE;
  const [section, name, ...inner] = reusable ? path.slice(1) : path;
  if (name === undefined) return null;
  if (section === 'messages') return reusable ? inner : null;
  return section === 'channels' ? inChannelMessage(rule, inner) : null;
}
