import { describe, expect, it } from 'vitest';
import { detectNodeHostOs, hostDisplayLabel } from '../../../src/daemon/host-os';

describe('detectNodeHostOs', () => {
  it('classifies the running platform to a PlatformKind', () => {
    const kind = detectNodeHostOs();
    // The test process runs on macOS (dev) or Linux (CI) — both must
    // resolve to a concrete mark, never the undefined fallthrough.
    expect(['macos', 'windows', 'ubuntu', 'debian', 'fedora', 'linux']).toContain(kind);
  });
});

describe('hostDisplayLabel', () => {
  it('yields the lower-cased first hostname label, never empty', () => {
    const label = hostDisplayLabel();
    expect(label.length).toBeGreaterThan(0);
    expect(label).not.toContain('.');
    expect(label).toBe(label.toLowerCase());
  });
});
