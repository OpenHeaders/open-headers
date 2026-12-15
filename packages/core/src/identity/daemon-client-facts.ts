/**
 * The three ways a client says what it is (`DaemonClientFacts`), each
 * read into the one shape the token ledger keeps:
 *
 *   - a HELLO — every client on the sync wire;
 *   - the `User-Agent` of our own command-line tool, which speaks the
 *     MCP surface one request at a time and so says it on each;
 *   - an agent's `clientInfo`, said once at MCP `initialize`.
 *
 * Pure over their input. Nothing here is guessed: a client that says
 * nothing yields nothing.
 */

import type { SyncHelloMessage } from '../protocol/handshake';
import type { SaidDaemonClientFacts } from '../types';
import { PLATFORM_KINDS, type PlatformKind } from '../utils/host-detect';

/** A said text is a display hint: trimmed, bounded, absent when empty. */
const FACT_TEXT_MAX_LENGTH = 64;

const CLI_USER_AGENT_PRODUCT = 'openheaders-cli';
const CLI_USER_AGENT = new RegExp(`^${CLI_USER_AGENT_PRODUCT}/(\\S+)(?: \\(([a-z]+)\\))?$`);

function boundedText(raw: string | undefined): string | undefined {
  const text = raw?.trim() ?? '';
  return text === '' ? undefined : text.slice(0, FACT_TEXT_MAX_LENGTH);
}

/** `@openheaders/extension@2026.11.3` → `2026.11.3`. */
function versionOfAgent(agent: string): string | undefined {
  const at = agent.lastIndexOf('@');
  return at > 0 ? boundedText(agent.slice(at + 1)) : undefined;
}

export function clientFactsFromHello(
  hello: Pick<SyncHelloMessage, 'role' | 'agent' | 'browser' | 'platform' | 'deviceName'>,
): SaidDaemonClientFacts {
  const version = versionOfAgent(hello.agent);
  const deviceName = boundedText(hello.deviceName);
  return {
    kind: hello.role,
    ...(version !== undefined ? { version } : {}),
    ...(hello.browser !== undefined ? { browser: hello.browser } : {}),
    ...(hello.platform !== undefined ? { platform: hello.platform } : {}),
    ...(deviceName !== undefined ? { deviceName } : {}),
  };
}

/** The command-line tool's `User-Agent`: `openheaders-cli/<version> (<platform>)`. */
export function formatCliUserAgent(input: { version: string; platform?: PlatformKind }): string {
  const product = `${CLI_USER_AGENT_PRODUCT}/${input.version}`;
  return input.platform !== undefined ? `${product} (${input.platform})` : product;
}

/** The facts a `User-Agent` says, or null when it is not our command-line tool's. */
export function clientFactsFromUserAgent(userAgent: string | undefined): SaidDaemonClientFacts | null {
  const match = CLI_USER_AGENT.exec(userAgent?.trim() ?? '');
  if (match === null) return null;
  const version = boundedText(match[1]);
  const said = match[2];
  const platform = said === undefined ? undefined : (PLATFORM_KINDS.find((kind) => kind === said) ?? 'unknown');
  return {
    kind: 'cli',
    ...(version !== undefined ? { version } : {}),
    ...(platform !== undefined ? { platform } : {}),
  };
}

/** The facts an agent's MCP `clientInfo` says, or null when it names nothing. */
export function clientFactsFromMcpClientInfo(clientInfo: {
  name?: string;
  version?: string;
}): SaidDaemonClientFacts | null {
  const name = boundedText(clientInfo.name);
  if (name === undefined) return null;
  const version = boundedText(clientInfo.version);
  return { kind: 'agent', name, ...(version !== undefined ? { version } : {}) };
}
