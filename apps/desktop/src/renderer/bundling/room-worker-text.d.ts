/**
 * The `virtual:room-worker-text` module is provided at build time by the
 * room-worker-text plugin (see `electron.vite.config.ts`): the script
 * rooms' worker, bundled with the engine into one text. The rooms'
 * page's script is its one importer.
 */
declare module 'virtual:room-worker-text' {
  const text: string;
  export default text;
}
