// @vitest-environment jsdom
/**
 * Request editor tab badge counts. The Headers / Params badges count the
 * rows the user owns — their own enabled rows PLUS any auth-derived row
 * (the locked `Authorization` header / URL credential shown at the top of
 * the table). Browser-managed auto-headers are deliberately NOT counted:
 * they live behind the "N hidden" toggle. Regression guard for the badge
 * silently undercounting an auth contribution (tab said 6, inner section
 * said 7).
 */

import type { AuthConfig } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import type { KeyValueRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';
import {
  buildRequestTabItems,
  type TabKey,
} from '@openheaders/ui/workbench/components/request-editor/request-tab-items';
import {
  NO_UNSAVED_SECTIONS,
  type UnsavedSections,
} from '@openheaders/ui/workbench/components/request-editor/section-unsaved';
import type { SettingsKnobKey } from '@openheaders/ui/workbench/components/request-editor/settings-unsaved';
import type { SectionUnresolved } from '@openheaders/ui/workbench/components/request-editor/useSectionUnresolved';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
});

const NONE: SectionUnresolved = {
  url: false,
  params: false,
  headers: false,
  auth: false,
  body: false,
  settings: false,
};

const t = getTranslator(DEFAULT_LOCALE);

function kvRow(key: string, value: string, enabled = true): KeyValueRow {
  return { uid: `uid-${key}`, key, value, description: '', enabled };
}

/** Render a tab's label and return the trimmed visible text (e.g.
 *  "Headers 3"). Lets us read the badge number without reaching into the
 *  JSX structure. */
function labelText(tab: TabKey, draft = emptyDraft()): string {
  const items = buildRequestTabItems(draft, NONE, t);
  const item = items.find((i) => i.key === tab);
  const { container } = render(<div>{item?.label}</div>);
  return (container.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Render a tab's label with unsaved-section flags and return its
 *  container for tone assertions. */
function labelWithUnsaved(tab: TabKey, unsaved: Partial<UnsavedSections>, draft = emptyDraft()): HTMLElement {
  const items = buildRequestTabItems(draft, NONE, t, undefined, undefined, { ...NO_UNSAVED_SECTIONS, ...unsaved });
  const item = items.find((i) => i.key === tab);
  const { container } = render(<div>{item?.label}</div>);
  return container;
}

describe('request editor tab badge counts', () => {
  it('shows no Headers badge for an empty request (browser autos are not counted)', () => {
    expect(labelText('headers')).toBe('Headers');
  });

  it('counts the auth-derived Authorization header in the Headers badge', () => {
    const draft = { ...emptyDraft(), auth: { type: 'basic', username: 'u', password: 'p' } as AuthConfig };
    expect(labelText('headers', draft)).toBe('Headers 1');
  });

  it('adds user headers to the auth-derived count', () => {
    const draft = {
      ...emptyDraft(),
      auth: { type: 'bearer', token: 't' } as AuthConfig,
      headers: [kvRow('X-A', '1'), kvRow('X-B', '2'), kvRow('X-Off', '3', false)],
    };
    // 1 auth + 2 enabled user headers (the disabled one is excluded).
    expect(labelText('headers', draft)).toBe('Headers 3');
  });

  it('counts an api-key-in-query credential in the Params badge', () => {
    const draft = {
      ...emptyDraft(),
      auth: { type: 'api-key', key: 'api_key', value: 's', in: 'query' } as AuthConfig,
    };
    expect(labelText('params', draft)).toBe('Params 1');
  });

  it('counts the path parameter rows in the Params badge — always sent, so always counted', () => {
    const draft = {
      ...emptyDraft(),
      params: [kvRow('page', '2')],
      pathParams: [kvRow('userId', ''), kvRow('fileId', '7')],
    };
    expect(labelText('params', draft)).toBe('Params 3');
  });

  it('does not count an api-key-in-header credential in the Params badge', () => {
    const draft = {
      ...emptyDraft(),
      auth: { type: 'api-key', key: 'X-Api-Key', value: 's', in: 'header' } as AuthConfig,
    };
    expect(labelText('params')).toBe('Params');
    expect(labelText('headers', draft)).toBe('Headers 1');
  });
});

describe('request editor tab unsaved (salmon) tones', () => {
  it('keeps the Headers/Params count badge neutral and dots the unsaved section beside it', () => {
    const draft = { ...emptyDraft(), headers: [kvRow('X-A', '1')] };
    const on = labelWithUnsaved('headers', { headers: true }, draft);
    expect(on.querySelector('[data-testid="oh-section-count"]')?.textContent).toBe('1');
    expect(on.querySelector('[data-testid="oh-section-unsaved"]')).toBeTruthy();
    cleanup();
    const off = labelWithUnsaved('headers', {}, draft);
    expect(off.querySelector('[data-testid="oh-section-count"]')?.textContent).toBe('1');
    expect(off.querySelector('[data-testid="oh-section-unsaved"]')).toBeNull();
    expect(off.textContent?.trim()).toBe('Headers 1');
  });

  it('falls back to a bare unsaved dot when an unsaved section has no badge rows', () => {
    // All rows removed but not yet saved: no count badge, dot stands in.
    const container = labelWithUnsaved('params', { params: true });
    expect(container.querySelector('[data-testid="oh-section-unsaved"]')).toBeTruthy();
  });

  it('gives Docs, Authorization, Body, and Scripts labels the unsaved dot', () => {
    for (const [tab, unsaved] of [
      ['docs', { docs: true }],
      ['authorization', { auth: true }],
      ['body', { body: true }],
      ['scripts', { preRequestScript: true }],
      ['scripts', { postResponseScript: true }],
    ] as Array<[TabKey, Partial<UnsavedSections>]>) {
      const container = labelWithUnsaved(tab, unsaved);
      expect(container.querySelector('[data-testid="oh-section-unsaved"]')).toBeTruthy();
      cleanup();
    }
    expect(labelWithUnsaved('docs', {}).querySelector('[data-testid="oh-section-unsaved"]')).toBeNull();
  });

  it('puts the chip it is handed on the Scripts label alone, between its text and its dot', () => {
    const chip = <span data-testid="scripts-chip" />;
    const unsaved = { ...NO_UNSAVED_SECTIONS, preRequestScript: true };
    const items = buildRequestTabItems(emptyDraft(), NONE, t, chip, undefined, unsaved);
    const { container } = render(<div>{items.find((i) => i.key === 'scripts')?.label}</div>);
    const marks = Array.from(container.querySelectorAll('[data-testid]')).map((el) => el.getAttribute('data-testid'));
    expect(marks).toEqual(['scripts-chip', 'oh-section-unsaved']);
    // The chip keeps its own lead: the label's text runs straight up to it.
    expect(container.querySelector('[data-testid="scripts-chip"]')?.previousSibling?.textContent).toBe('Scripts');
    cleanup();
    for (const item of items.filter((i) => i.key !== 'scripts')) {
      const other = render(<div>{item.label}</div>);
      expect(other.container.querySelector('[data-testid="scripts-chip"]'), item.key).toBeNull();
      cleanup();
    }
  });

  it.each([
    ['params', { ...NO_UNSAVED_SECTIONS, params: true }, undefined],
    ['authorization', { ...NO_UNSAVED_SECTIONS, auth: true }, undefined],
    ['body', { ...NO_UNSAVED_SECTIONS, body: true }, undefined],
    ['settings', NO_UNSAVED_SECTIONS, new Set<SettingsKnobKey>(['timeoutMs'])],
  ] as const)('shows the one red unresolved dot over the unsaved dot on %s', (key, unsaved, knobs) => {
    const section = key === 'authorization' ? 'auth' : key;
    const items = buildRequestTabItems(emptyDraft(), { ...NONE, [section]: true }, t, undefined, knobs, unsaved);
    const item = items.find((i) => i.key === key);
    const { container } = render(<div>{item?.label}</div>);
    expect(container.querySelectorAll('span[style*="border-radius: 50%"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="oh-section-unresolved"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="oh-section-unsaved"]')).toBeNull();
  });
});

describe('request editor tab order', () => {
  it('lists the Spec tab last behind its divider class', () => {
    const items = buildRequestTabItems(emptyDraft(), NONE, t);
    expect(items.at(-1)?.key).toBe('spec');
    expect(items.at(-2)?.key).toBe('settings');
    const { container } = render(<div>{items.at(-1)?.label}</div>);
    const label = container.querySelector('.oh-spec-tab');
    expect(label?.textContent).toBe('Spec');
  });
});

describe('request editor tab has-content (blue) tones', () => {
  it('Docs dots blue once a description is written, salmon outranking it', () => {
    expect(labelWithUnsaved('docs', {}).querySelector('[data-testid="oh-section-content"]')).toBeNull();
    cleanup();
    const draft = { ...emptyDraft(), description: 'Lists the lamps.' };
    expect(labelWithUnsaved('docs', {}, draft).querySelector('[data-testid="oh-section-content"]')).toBeTruthy();
    cleanup();
    const unsaved = labelWithUnsaved('docs', { docs: true }, draft);
    expect(unsaved.querySelector('[data-testid="oh-section-unsaved"]')).toBeTruthy();
    expect(unsaved.querySelector('[data-testid="oh-section-content"]')).toBeNull();
  });

  it('Authorization dots blue while the request holds its own auth — any type but Inherit, an explicit None included', () => {
    expect(labelWithUnsaved('authorization', {}).querySelector('[data-testid="oh-section-content"]')).toBeNull();
    cleanup();
    const bearer = { ...emptyDraft(), auth: { type: 'bearer', token: 't' } as AuthConfig };
    expect(
      labelWithUnsaved('authorization', {}, bearer).querySelector('[data-testid="oh-section-content"]'),
    ).toBeTruthy();
    cleanup();
    const none = { ...emptyDraft(), auth: { type: 'none' } as AuthConfig };
    expect(
      labelWithUnsaved('authorization', {}, none).querySelector('[data-testid="oh-section-content"]'),
    ).toBeTruthy();
    cleanup();
    const unsaved = labelWithUnsaved('authorization', { auth: true }, bearer);
    expect(unsaved.querySelector('[data-testid="oh-section-unsaved"]')).toBeTruthy();
    expect(unsaved.querySelector('[data-testid="oh-section-content"]')).toBeNull();
  });
});
