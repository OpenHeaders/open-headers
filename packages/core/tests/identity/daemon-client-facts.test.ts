import { describe, expect, it } from 'vitest';
import {
  clientFactsFromHello,
  clientFactsFromMcpClientInfo,
  clientFactsFromUserAgent,
  formatCliUserAgent,
} from '../../src/identity';

describe('clientFactsFromHello', () => {
  it('reads the kind from the role and the version from the agent', () => {
    expect(
      clientFactsFromHello({
        role: 'extension',
        agent: '@openheaders/extension@2026.11.3',
        browser: 'chrome',
        platform: 'macos',
      }),
    ).toEqual({ kind: 'extension', version: '2026.11.3', browser: 'chrome', platform: 'macos' });
  });

  it('carries a machine name trimmed and bounded, and none when it is blank', () => {
    const named = clientFactsFromHello({
      role: 'desktop',
      agent: '@openheaders/desktop@2026.11.3',
      deviceName: `  ${'n'.repeat(80)}  `,
    });
    expect(named.deviceName).toBe('n'.repeat(64));
    expect(clientFactsFromHello({ role: 'desktop', agent: 'x@1', deviceName: '   ' })).toEqual({
      kind: 'desktop',
      version: '1',
    });
  });

  it('says only the kind for a client that says nothing else', () => {
    expect(clientFactsFromHello({ role: 'web', agent: '' })).toEqual({ kind: 'web' });
    expect(clientFactsFromHello({ role: 'web', agent: 'no-version-here' })).toEqual({ kind: 'web' });
  });
});

describe('the command-line tool’s User-Agent', () => {
  it('is read back as it was written, with and without an operating system', () => {
    expect(clientFactsFromUserAgent(formatCliUserAgent({ version: '2026.11.3', platform: 'ubuntu' }))).toEqual({
      kind: 'cli',
      version: '2026.11.3',
      platform: 'ubuntu',
    });
    expect(clientFactsFromUserAgent(formatCliUserAgent({ version: '2026.12.0-beta.2' }))).toEqual({
      kind: 'cli',
      version: '2026.12.0-beta.2',
    });
  });

  it('is written as a product and a comment', () => {
    expect(formatCliUserAgent({ version: '2026.11.3', platform: 'macos' })).toBe('openheaders-cli/2026.11.3 (macos)');
    expect(formatCliUserAgent({ version: 'dev' })).toBe('openheaders-cli/dev');
  });

  it('reads an operating system this build does not know as unknown', () => {
    expect(clientFactsFromUserAgent('openheaders-cli/2027.1.0 (haiku)')).toEqual({
      kind: 'cli',
      version: '2027.1.0',
      platform: 'unknown',
    });
  });

  it('reads nothing from any other client’s User-Agent, or from none', () => {
    expect(clientFactsFromUserAgent(undefined)).toBeNull();
    expect(clientFactsFromUserAgent('')).toBeNull();
    expect(clientFactsFromUserAgent('node')).toBeNull();
    expect(clientFactsFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBeNull();
    expect(clientFactsFromUserAgent('not-openheaders-cli/1.0 (macos)')).toBeNull();
  });
});

describe('clientFactsFromMcpClientInfo', () => {
  it('names an agent by what it calls itself', () => {
    expect(clientFactsFromMcpClientInfo({ name: 'openheaders-test-client', version: '0.0.0' })).toEqual({
      kind: 'agent',
      name: 'openheaders-test-client',
      version: '0.0.0',
    });
    expect(clientFactsFromMcpClientInfo({ name: ` ${'a'.repeat(100)} ` })).toEqual({
      kind: 'agent',
      name: 'a'.repeat(64),
    });
  });

  it('reads nothing from a client that names nothing', () => {
    expect(clientFactsFromMcpClientInfo({})).toBeNull();
    expect(clientFactsFromMcpClientInfo({ name: '  ', version: '1.0.0' })).toBeNull();
  });
});
