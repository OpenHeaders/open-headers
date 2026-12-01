/**
 * The identity fake, recording: which keys were read, which keys are
 * listened to, and a write told to the listeners of its key — what a
 * suite needs to hold a reader against a listener.
 */

import type { HostStorage } from '../../../src/storage/host-storage';
import { createHostStorageFake } from '../_host-storage-fake';

export interface RecordingHostStorage {
  readonly storage: HostStorage;
  /** The keys read since the last {@link RecordingHostStorage.forgetReads}. */
  keysRead(): ReadonlySet<string>;
  forgetReads(): void;
  /** The keys that hold a listener right now. */
  keysListenedTo(): ReadonlySet<string>;
}

export function createRecordingHostStorage(): RecordingHostStorage {
  const fake = createHostStorageFake();
  const read = new Set<string>();
  const tellers = new Map<string, Set<() => Promise<void>>>();

  async function tell(keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      for (const teller of [...(tellers.get(key) ?? [])]) await teller();
    }
  }

  const storage: HostStorage = {
    ...fake,
    get(spec) {
      read.add(spec.key);
      return fake.get(spec);
    },
    getMany(specs) {
      for (const spec of Object.values(specs)) read.add(spec.key);
      return fake.getMany(specs);
    },
    getValidated(spec, schema, options) {
      read.add(spec.key);
      return fake.getValidated(spec, schema, options);
    },
    getValidatedArray(spec, schema, options) {
      read.add(spec.key);
      return fake.getValidatedArray(spec, schema, options);
    },
    async set(spec, value) {
      await fake.set(spec, value);
      await tell([spec.key]);
    },
    async setMany(writes) {
      await fake.setMany(writes);
      await tell(writes.map(([spec]) => spec.key));
    },
    subscribe(spec, fn) {
      const teller = async (): Promise<void> => fn(await fake.get(spec));
      const own = tellers.get(spec.key) ?? new Set<() => Promise<void>>();
      own.add(teller);
      tellers.set(spec.key, own);
      return () => {
        own.delete(teller);
        if (own.size === 0) tellers.delete(spec.key);
      };
    },
  };

  return {
    storage,
    keysRead: () => new Set(read),
    forgetReads: () => read.clear(),
    keysListenedTo: () => new Set(tellers.keys()),
  };
}
