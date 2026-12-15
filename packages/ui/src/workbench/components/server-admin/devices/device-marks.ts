/**
 * The marks a line is drawn with. The round mark says what a thing is —
 * a laptop for the desktop app, the app's terminal for the command line,
 * a globe for a browser page, a robot for an agent, a key where nothing
 * was said. What it runs on is the small brand mark at the head of the
 * line under its name: a browser page's browser, else the machine's OS.
 */

import { CloudServerOutlined, GlobalOutlined, KeyOutlined, LaptopOutlined, RobotOutlined } from '@ant-design/icons';
import type { DaemonClientFacts } from '@openheaders/core/types';
import type React from 'react';
import { browserGlyph, platformGlyph } from '../../../../shared/host-glyph';
import { CliIcon } from '../../../../shared/icons';

export type MarkComponent = React.ComponentType<{ style?: React.CSSProperties }>;

/** The mark of a kind of client, where the kind is known before any client said it. */
export function markOfKind(kind: DaemonClientFacts['kind']): MarkComponent {
  if (kind === 'cli') return CliIcon;
  if (kind === 'agent') return RobotOutlined;
  if (kind === 'daemon') return CloudServerOutlined;
  if (kind === 'desktop') return LaptopOutlined;
  return GlobalOutlined;
}

export function kindMark(client: DaemonClientFacts | null): MarkComponent {
  return client === null ? KeyOutlined : markOfKind(client.kind);
}

export function brandMark(client: DaemonClientFacts | null): MarkComponent | null {
  if (client === null) return null;
  const inBrowser = client.kind === 'extension' || client.kind === 'web';
  const browser = inBrowser && client.browser ? browserGlyph(client.browser) : null;
  return browser ?? (client.platform ? platformGlyph(client.platform) : null);
}
