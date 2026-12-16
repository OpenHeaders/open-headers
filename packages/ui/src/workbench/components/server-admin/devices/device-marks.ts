/**
 * The marks a line is drawn with. The round mark says what a thing is —
 * a browser's own logo for a browser, a laptop for the desktop app, the
 * app's terminal for the command line, a robot for an agent, a key where
 * nothing was said; a person's sign-in is their initials. A browser
 * that its own machine handed a token (`nmSession`) is a browser even
 * before it says which. The small brand mark at the head of the line
 * under the name is what it runs on: the machine's OS, or for a sign-in
 * the browser first, since its round mark is the person.
 */

import { CloudServerOutlined, GlobalOutlined, KeyOutlined, LaptopOutlined, RobotOutlined } from '@ant-design/icons';
import type { DaemonClientFacts } from '@openheaders/core/types';
import type React from 'react';
import { browserGlyph, platformGlyph } from '../../../../shared/host-glyph';
import { CliIcon } from '../../../../shared/icons';
import type { DeviceEntry } from './device-entry';
import { isPersonLine } from './device-line';

export type MarkComponent = React.ComponentType<{ style?: React.CSSProperties }>;

/** The round mark of a line, and whether it is a full-colour logo, drawn larger than a glyph. */
export interface LineMark {
  readonly Mark: MarkComponent;
  readonly logo: boolean;
}

/** The mark of a kind of client, where the kind is known before any client said it. */
export function markOfKind(kind: DaemonClientFacts['kind']): MarkComponent {
  if (kind === 'cli') return CliIcon;
  if (kind === 'agent') return RobotOutlined;
  if (kind === 'daemon') return CloudServerOutlined;
  if (kind === 'desktop') return LaptopOutlined;
  return GlobalOutlined;
}

/** The logo of the browser a client runs in, where it said one that has a logo. */
function browserLogo(client: DaemonClientFacts): MarkComponent | null {
  const inBrowser = client.kind === 'extension' || client.kind === 'web';
  return inBrowser && client.browser ? browserGlyph(client.browser) : null;
}

export function lineMark(entry: DeviceEntry): LineMark {
  const { client } = entry;
  if (client === null) return { Mark: entry.tokenKind === 'nmSession' ? GlobalOutlined : KeyOutlined, logo: false };
  const logo = browserLogo(client);
  return logo === null ? { Mark: markOfKind(client.kind), logo: false } : { Mark: logo, logo: true };
}

export function brandMark(entry: DeviceEntry): MarkComponent | null {
  const { client } = entry;
  if (client === null) return null;
  const os = client.platform ? platformGlyph(client.platform) : null;
  return isPersonLine(entry) ? (browserLogo(client) ?? os) : os;
}
