/** The storage types the tool window's navigation rail offers. Local
 *  and Session are the two DOM storage areas; Cookies rides the jar
 *  plane; IndexedDB, Cache Storage and Usage have their own hooks
 *  (`use-idb-browser` / `use-cache-browser` / `use-storage-usage`). */
export type StorageSection = 'local' | 'session' | 'cookies' | 'indexeddb' | 'cachestorage' | 'quota';
