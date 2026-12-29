/**
 * API Requests settings group — pins the split of the API Requests page
 * into a group node with two children on every host: Defaults, which
 * holds every request setting under the page's seven sections, and
 * Files, which is the workspace's files list alone.
 */

import '@openheaders/ui/workbench/settings/schema';
import { allCategories, byCategory, getCategory, requireDef } from '@openheaders/ui/workbench/settings/registry';
import { describe, expect, it } from 'vitest';

describe('API Requests settings group', () => {
  it('is an ungated group node with no settings and no sections of its own', () => {
    const group = getCategory('requests');
    expect(group?.parent).toBeUndefined();
    expect(group?.renderPane).toBeDefined();
    expect(group?.subcategories).toBeUndefined();
    expect(group?.when).toBeUndefined();
    expect(byCategory('requests')).toHaveLength(0);
  });

  it('Defaults and Files are its children, in that order, on every host', () => {
    const children = allCategories().filter((c) => c.parent === 'requests');
    expect(children.map((c) => c.id)).toEqual(['requestDefaults', 'requestFiles']);
    for (const child of children) {
      expect(child.labelKey).toBeTruthy();
      expect(child.icon).toBeTruthy();
      expect(child.when).toBeUndefined();
      expect(child.renderPane).toBeUndefined();
    }
  });

  it('Defaults holds every request setting, each under a section the page declares', () => {
    const sections = getCategory('requestDefaults')?.subcategories ?? [];
    expect(sections.map((s) => s.id)).toEqual(['execution', 'tls', 'http', 'sse', 'grpc', 'websocket', 'mqtt']);
    const declared = new Set(sections.map((s) => s.id));
    const defs = byCategory('requestDefaults');
    expect(defs.length).toBeGreaterThan(0);
    for (const def of defs) {
      expect(def.key.startsWith('requests.'), def.key).toBe(true);
      expect(declared.has(def.subcategory ?? ''), def.key).toBe(true);
    }
  });

  it("Files is the workspace's files list alone, under the key every link to it goes by", () => {
    expect(getCategory('requestFiles')?.subcategories).toBeUndefined();
    expect(byCategory('requestFiles').map((def) => def.key)).toEqual(['data.filesBrowser']);
    expect(requireDef('data.filesBrowser').subcategory).toBeUndefined();
    expect(byCategory('data').map((def) => def.key)).not.toContain('data.filesBrowser');
    expect(getCategory('data')?.subcategories?.map((s) => s.id)).toEqual([
      'settings',
      'diagnostics',
      'importReports',
      'removal',
    ]);
  });
});
