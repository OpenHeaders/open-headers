import type { StopOutlined } from '@ant-design/icons';
import type React from 'react';
import { createElement } from 'react';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { RequestKind } from '../../request-kind-menu';
import { NEUTRAL_FILL } from '../shared/code-badge';
import { ExampleChip } from '../shared/ExampleChip';

/** Every tree prefix tag is at most {@link TAG_CHARS} characters, so
 *  the shared right-aligned column can stay this narrow. */
export const TAG_CHARS = 4;
const TAG_WIDTH = 24;

/** Short forms for the verbs that overflow {@link TAG_CHARS}. */
const METHOD_TAGS: Record<string, string> = {
  DELETE: 'DEL',
  OPTIONS: 'OPT',
  PATCH: 'PTCH',
  QUERY: 'QRY',
  TRACE: 'TRCE',
  CONNECT: 'CONN',
};

export function methodTagText(method: string): string {
  return METHOD_TAGS[method] ?? method.slice(0, TAG_CHARS);
}

export function iconEl(Icon: typeof StopOutlined, color: string, size = 12): React.ReactNode {
  return createElement(Icon, { style: { color, fontSize: size } });
}

/**
 * Method tint per HTTP verb. CSS variables so the hue can flip per
 * theme: the fallbacks are the light-theme values — dark, saturated
 * hues that hold contrast on white — and `[data-theme='dark']` in
 * rules.less overrides them with brighter variants that read on dark.
 */
export const METHOD_COLORS: Record<string, string> = {
  GET: 'var(--oh-method-get, #0a7d33)',
  POST: 'var(--oh-method-post, #9c6f00)',
  PUT: 'var(--oh-method-put, #0b5cad)',
  PATCH: 'var(--oh-method-patch, #623497)',
  DELETE: 'var(--oh-method-delete, #a4271c)',
  HEAD: 'var(--oh-method-head, #0f766e)',
  OPTIONS: 'var(--oh-method-options, #a12363)',
  QUERY: 'var(--oh-method-query, #4d7c0f)',
};

/** Compact method tag used as the leaf "icon" in the API Requests
 *  tree — colored GET / POST / PUT label next to each request.
 *  `muted` greys the tag to signal an incomplete (draft) request. */
export function methodTag(method: string, muted = false): React.ReactNode {
  // Custom methods fall back to the full text color — NOT grey, which
  // would read as the muted draft/unresolved state.
  const color = muted
    ? 'var(--ant-color-text-tertiary, #999)'
    : (METHOD_COLORS[method] ?? 'var(--ant-color-text, #1a1a1a)');
  return createElement(
    'span',
    {
      key: 'method',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        opacity: muted ? 0.7 : 1,
        flexShrink: 0,
      },
    },
    methodTagText(method),
  );
}

/** A request kind's family tint — the tree tags' colors under one
 *  name so a kind badge elsewhere (the Scripts rail's group headers)
 *  matches the tree. HTTP takes GET's green: the method every new
 *  request starts as, the tint the tree shows most. */
export const REQUEST_KIND_COLORS: Record<RequestKind, string> = {
  http: 'var(--oh-method-get, #0a7d33)',
  grpc: 'var(--oh-method-grpc, #0b5cad)',
  websocket: 'var(--oh-method-ws, #c2410c)',
  socketio: 'var(--oh-method-ws, #c2410c)',
  mqtt: 'var(--oh-method-mqtt, #7c3aed)',
  graphql: 'var(--oh-method-graphql, #e10098)',
};

/** Compact gRPC tag used as the leaf "icon" for gRPC request rows —
 *  same footprint as {@link methodTag} so both kinds align in the tree.
 *  `muted` greys the tag to signal an incomplete (draft) request. */
export function grpcTag(muted = false): React.ReactNode {
  const color = muted ? 'var(--ant-color-text-tertiary, #999)' : REQUEST_KIND_COLORS.grpc;
  return createElement(
    'span',
    {
      key: 'grpc',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        opacity: muted ? 0.7 : 1,
        flexShrink: 0,
      },
    },
    'gRPC',
  );
}

/** Compact WebSocket tag used as the leaf "icon" for WebSocket request
 *  rows — same footprint as {@link methodTag} so all kinds align in
 *  the tree. The label follows the flavor (WS / S.IO — the vendor
 *  request-family anatomy). `muted` greys the tag to signal an
 *  incomplete (draft) request. */
export function websocketTag(flavor: 'raw' | 'socketio', muted = false): React.ReactNode {
  const color = muted ? 'var(--ant-color-text-tertiary, #999)' : REQUEST_KIND_COLORS.websocket;
  return createElement(
    'span',
    {
      key: 'websocket',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        opacity: muted ? 0.7 : 1,
        flexShrink: 0,
      },
    },
    flavor === 'socketio' ? 'S.IO' : 'WS',
  );
}

/** Compact MQTT tag used as the leaf "icon" for MQTT request rows —
 *  same footprint as {@link methodTag} so all kinds align in the tree.
 *  `muted` greys the tag to signal an incomplete (draft) request. */
export function mqttTag(muted = false): React.ReactNode {
  const color = muted ? 'var(--ant-color-text-tertiary, #999)' : REQUEST_KIND_COLORS.mqtt;
  return createElement(
    'span',
    {
      key: 'mqtt',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        opacity: muted ? 0.7 : 1,
        flexShrink: 0,
      },
    },
    'MQTT',
  );
}

/** Compact GraphQL tag used as the leaf "icon" for GraphQL request
 *  rows — same footprint as {@link methodTag} so all kinds align in
 *  the tree. `muted` greys the tag to signal an incomplete (draft)
 *  request. */
export function graphqlTag(muted = false): React.ReactNode {
  const color = muted ? 'var(--ant-color-text-tertiary, #999)' : REQUEST_KIND_COLORS.graphql;
  return createElement(
    'span',
    {
      key: 'graphql',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        opacity: muted ? 0.7 : 1,
        flexShrink: 0,
      },
    },
    'GQL',
  );
}

/** A mock's mark wherever a mock is listed — its sidebar row, its tab,
 *  its row in the Git window: the dot of something that runs, in the
 *  success tone while it does. */
export function mockDot(running = false): React.ReactNode {
  return createElement('span', {
    key: 'mock',
    'data-running': running ? 'true' : 'false',
    style: {
      display: 'inline-block',
      width: 8,
      height: 8,
      borderRadius: '50%',
      background: running ? 'var(--ant-color-success, #52c41a)' : 'var(--ant-color-text-tertiary, #999)',
      marginRight: 2,
      flexShrink: 0,
    },
  });
}

/** Compact tag used as the leaf "icon" of a mock's route that has no
 *  method of its own — same footprint as {@link methodTag} so every
 *  route aligns under its mock; an empty label keeps the footprint. */
export function routeTag(label: string): React.ReactNode {
  return createElement(
    'span',
    {
      key: 'route',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color: 'var(--ant-color-text-tertiary, #999)',
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        flexShrink: 0,
      },
    },
    label,
  );
}

/** Compact fidelity tag used as the leaf "icon" for archived traffic
 *  sessions — same footprint as {@link methodTag} so session leaves
 *  align with sibling trees. Vocabulary, like GET/POST — not localized. */
export function sessionFidelityTag(fidelity: 'cdp' | 'heuristic' | 'proxy'): React.ReactNode {
  const spec = {
    cdp: { label: 'CDP', color: 'var(--oh-method-get, #0a7d33)' },
    proxy: { label: 'PRXY', color: 'var(--oh-method-put, #0b5cad)' },
    heuristic: { label: 'BASE', color: 'var(--ant-color-text-tertiary, #999)' },
  }[fidelity];
  return createElement(
    'span',
    {
      key: 'fidelity',
      style: {
        display: 'inline-block',
        minWidth: TAG_WIDTH,
        fontSize: 9,
        fontWeight: 700,
        color: spec.color,
        fontFamily: "'SF Mono', monospace",
        textAlign: 'right',
        flexShrink: 0,
      },
    },
    spec.label,
  );
}

/** The shared "e.g." chip, right-aligned inside the {@link methodTag}
 *  footprint so example labels align with sibling request labels. */
export function exampleTag(): React.ReactNode {
  return createElement(
    'span',
    {
      key: 'example',
      style: {
        display: 'inline-flex',
        minWidth: TAG_WIDTH,
        justifyContent: 'flex-end',
        flexShrink: 0,
      },
    },
    createElement(ExampleChip),
  );
}

/** A folder glyph right-aligned inside the {@link methodTag} footprint
 *  so its label lines up with the sibling request labels. Root
 *  collections keep the bare glyph — nothing else lives at that level. */
export function folderTag(Icon: typeof StopOutlined): React.ReactNode {
  return createElement(
    'span',
    {
      key: 'folder',
      style: {
        display: 'inline-flex',
        minWidth: TAG_WIDTH,
        justifyContent: 'flex-end',
        flexShrink: 0,
      },
    },
    iconEl(Icon, 'var(--ant-color-text-tertiary, #999)'),
  );
}

/** The widest spec mark, `PROTO 2023`, at the tree tag's size in the code font. */
const SPEC_MARK_WIDTH = 52;

/**
 * A spec's mark, the leaf "icon" of its row: its format's word in the
 * create menus' hue-less fill — a request's tag is coloured, a
 * document's is not — and the format's version quiet beside it.
 * Right-aligned in a column of its own width so the specs' names line
 * up whatever each is written in; where it stands alone, on a spec's
 * tab, `inColumn` is false and it takes its own width. `title` is the
 * format's full name, said at a hover where one is given. `testId` names
 * the mark where it is not a spec's own.
 */
export function specFormatTag(
  word: string,
  version: string | null,
  title: string | null,
  inColumn = true,
  testId = 'spec-format-tag',
): React.ReactNode {
  const text = { fontSize: 9, fontFamily: "'SF Mono', monospace" };
  return createElement(
    'span',
    {
      key: 'spec-format',
      title: title ?? undefined,
      'data-testid': testId,
      style: {
        display: 'inline-flex',
        minWidth: inColumn ? SPEC_MARK_WIDTH : undefined,
        justifyContent: 'flex-end',
        alignItems: 'baseline',
        gap: 3,
        flexShrink: 0,
      },
    },
    createElement('span', { key: 'word', style: { ...text, ...NEUTRAL_FILL, fontWeight: 700 } }, word),
    version === null
      ? null
      : createElement(
          'span',
          { key: 'version', style: { ...text, color: 'var(--ant-color-text-tertiary, #999)' } },
          version,
        ),
  );
}

/** A glyph right-aligned inside the {@link specFormatTag} footprint, so
 *  a row with no format of its own lines up with the specs under it. */
export function specMarkSlot(icon: React.ReactNode): React.ReactNode {
  return createElement(
    'span',
    {
      key: 'spec-mark',
      style: { display: 'inline-flex', minWidth: SPEC_MARK_WIDTH, justifyContent: 'flex-end', flexShrink: 0 },
    },
    icon,
  );
}

/** Small dot in the variant's dirty tone (`useUiTheme().dirtyTone`,
 *  read by the node-builder hook) — visual twin of the tab-bar dirty
 *  indicator. */
export function dirtyDot(t: Translate, tone: string): React.ReactNode {
  return createElement('span', {
    key: 'dirty-dot',
    className: 'rules-sidebar-item-dot',
    style: { width: 6, height: 6, borderRadius: '50%', background: tone, flexShrink: 0 },
    'aria-label': t('workbench.sidebar.badge.dirtyAria'),
  });
}

/** The word at a row's end: in a colour of its own, or in a class's where the colour follows the theme. */
export type BadgeWord = { label: string } & ({ color: string } | { className: string });

/** Build a sidebar row badge that combines an optional text label
 *  (paused / draft / unresolved / off) with an optional dirty dot —
 *  `dirty` is the tone the dot paints (the variant's, read by the
 *  calling hook) or `null` when the entity matches its saved state.
 *  `extras` appends additional small text labels (a spec's kinds)
 *  before the dirty dot. */
export function composeBadge(
  text: BadgeWord | null,
  dirty: string | null,
  extras: ReadonlyArray<{ label: string; color: string; title?: string }> | undefined,
  t: Translate,
): React.ReactNode {
  const hasExtras = !!extras && extras.length > 0;
  if (!text && dirty === null && !hasExtras) return undefined;
  const children: React.ReactNode[] = [];
  if (text) {
    // The word gives way to the row's name (sidebar.less): cut short, it is said whole on hover.
    const word = { key: 'text', title: text.label };
    children.push(
      'className' in text
        ? createElement(
            'span',
            { ...word, className: `rules-sidebar-item-word ${text.className}`, style: { fontSize: 9 } },
            text.label,
          )
        : createElement(
            'span',
            { ...word, className: 'rules-sidebar-item-word', style: { fontSize: 9, color: text.color } },
            text.label,
          ),
    );
  }
  if (hasExtras) {
    for (const e of extras) {
      children.push(
        createElement(
          'span',
          { key: `extra-${e.label}`, title: e.title, style: { fontSize: 9, color: e.color } },
          e.label,
        ),
      );
    }
  }
  if (dirty !== null) children.push(dirtyDot(t, dirty));
  // The class lets the compact hover-chrome CSS collapse the badge
  // while the row's `+`/`⋯` cluster is up (sidebar.less).
  return createElement(
    'span',
    {
      className: 'rules-sidebar-item-badge',
      style: { marginLeft: 'auto', display: 'inline-flex', gap: 6, alignItems: 'center' },
    },
    ...children,
  );
}
