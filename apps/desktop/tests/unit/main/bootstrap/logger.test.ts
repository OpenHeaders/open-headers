/**
 * The main process's log level follows `data.logLevel` in the settings
 * blob the renderer writes: the stored value once the storage read
 * lands, every change after, Info where the blob holds none.
 */

import type { HostStorage, StorageKey } from '@openheaders/core/storage';
import { OH } from '@openheaders/core/storage';
import log from 'electron-log/main';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger, installLogLevelSubscription, setGlobalLogLevel } from '@/main/bootstrap/logger';

function makeStorage(settings: Record<string, unknown> | undefined) {
  const listeners: Array<(next: Record<string, unknown> | undefined) => void> = [];
  const storage: Pick<HostStorage, 'get' | 'subscribe'> = {
    get: async <T>(spec: StorageKey<T>) => (spec.key === OH.settingsUser.key ? settings : undefined) as T | undefined,
    subscribe: <T>(_spec: StorageKey<T>, fn: (next: T | undefined) => void) => {
      listeners.push(fn as (next: Record<string, unknown> | undefined) => void);
      return () => undefined;
    },
  };
  const write = (next: Record<string, unknown> | undefined): void => {
    for (const fn of listeners) fn(next);
  };
  return { storage, write };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Which of a debug, an info and a warn line reach the log, each written once. */
function linesThatReachTheLog(): string[] {
  const reached: string[] = [];
  const spies = (['debug', 'info', 'warn'] as const).map((level) =>
    vi.spyOn(log, level).mockImplementation(() => {
      reached.push(level);
    }),
  );
  const probe = createLogger('Probe');
  probe.debug('a line');
  probe.info('a line');
  probe.warn('a line');
  for (const spy of spies) spy.mockRestore();
  return reached;
}

afterEach(() => {
  setGlobalLogLevel('info');
});

describe('the main process log level', () => {
  it('is Info until a setting says otherwise', () => {
    expect(linesThatReachTheLog()).toEqual(['info', 'warn']);
  });

  it('takes the stored level once the storage read lands, for its own lines and the file', async () => {
    const { storage } = makeStorage({ 'data.logLevel': 'debug' });

    installLogLevelSubscription(storage);
    await settle();

    expect(linesThatReachTheLog()).toEqual(['debug', 'info', 'warn']);
    expect(log.transports.file.level).toBe('debug');
  });

  it('follows a live change', async () => {
    const { storage, write } = makeStorage({ 'data.logLevel': 'debug' });
    installLogLevelSubscription(storage);
    await settle();

    write({ 'data.logLevel': 'warn' });

    expect(linesThatReachTheLog()).toEqual(['warn']);
    expect(log.transports.file.level).toBe('warn');
  });

  it.each([
    ['a blob with no level', {}],
    ['no blob', undefined],
  ])('is Info again for %s', async (_said, next) => {
    const { storage, write } = makeStorage({ 'data.logLevel': 'debug' });
    installLogLevelSubscription(storage);
    await settle();

    write(next);

    expect(linesThatReachTheLog()).toEqual(['info', 'warn']);
  });

  it('keeps the level it has when the stored value is no level', async () => {
    const { storage, write } = makeStorage({ 'data.logLevel': 'warn' });
    installLogLevelSubscription(storage);
    await settle();

    write({ 'data.logLevel': 'loudest' });

    expect(linesThatReachTheLog()).toEqual(['warn']);
  });
});
