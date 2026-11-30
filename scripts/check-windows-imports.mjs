/**
 * Holds the program files a Windows release ships to what a PC has as
 * Windows comes: a program that imports a library the PC lacks does not
 * start there — Windows ends it before its first line (`0xC0000135`) —
 * and no machine that builds or tests a release shows it, because each
 * of them has the Visual C++ runtime added.
 *
 *   node scripts/check-windows-imports.mjs <file or folder>...
 *
 * A folder is read whole: every PE file under it, whatever its name. A
 * file must be a PE file. Each library a file's import table names
 * must be one of
 *
 *   an API set contract   a name that begins `api-` or `ext-`: the
 *                         loader resolves it through its own schema,
 *                         not as a file. The Universal C runtime
 *                         (`api-ms-win-crt-*`) is among them, a part of
 *                         Windows since Windows 10. Which contracts a
 *                         Windows maps is not read here.
 *   a library of Windows  `WINDOWS_LIBRARIES` below
 *   a file beside it      in the importing file's own folder, where the
 *                         loader looks first
 *
 * Anything else fails the run, named with the file that imports it —
 * the Visual C++ runtime's libraries (`VCRUNTIME140.dll`,
 * `MSVCP140.dll`, …) first among them: Windows does not carry those.
 *
 * Only the import table is read: what Windows resolves before the
 * program starts. A delay-loaded library is asked for when it is first
 * used, and is not this check's.
 */

import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

// A tree is read here as files on disk. Under the desktop's own
// runtime `fs` opens an .asar as an archive instead; plain Node has no
// such switch and ignores this one.
process.noAsar = true;

/**
 * The libraries of Windows a shipped file may import by name: the ones
 * the files of 2026.11.3-beta.17 import, each read in a source that
 * says it is Windows' own. A new name is added with its source.
 *
 * All but two are named by the import libraries of the Windows SDK
 * (10.0.26100, `Lib/um`), which holds no library of the Visual C++
 * runtime. `bcryptprimitives.dll` and `combase.dll` are named on
 * Microsoft Learn as the DLL of `ProcessPrng` and of
 * `RoGetActivationFactory`.
 */
const WINDOWS_LIBRARIES = new Set([
  'advapi32.dll',
  'bcrypt.dll',
  'bcryptprimitives.dll',
  'cfgmgr32.dll',
  'combase.dll',
  'comctl32.dll',
  'crypt32.dll',
  'd2d1.dll',
  'd3d11.dll',
  'd3dcompiler_47.dll',
  'dwmapi.dll',
  'dwrite.dll',
  'dxgi.dll',
  'gdi32.dll',
  'gdiplus.dll',
  'imm32.dll',
  'kernel32.dll',
  'ntdll.dll',
  'ole32.dll',
  'oleaut32.dll',
  'propsys.dll',
  'rpcrt4.dll',
  'shell32.dll',
  'shlwapi.dll',
  'user32.dll',
  'userenv.dll',
  'usp10.dll',
  'version.dll',
  'winhttp.dll',
  'winmm.dll',
  'wintrust.dll',
  'ws2_32.dll',
]);

function bytesAt(fd, offset, length) {
  const bytes = Buffer.alloc(length);
  return bytes.subarray(0, readSync(fd, bytes, 0, length, offset));
}

/**
 * The libraries a PE image's import table names, as the table spells
 * them; null for a file that is no PE image. An image whose table
 * cannot be followed throws: a file that cannot be read must not pass.
 */
function importedLibraries(file) {
  const fd = openSync(file, 'r');
  try {
    const dos = bytesAt(fd, 0, 64);
    if (dos.length < 64 || dos.readUInt16LE(0) !== 0x5a4d) return null;
    const peOffset = dos.readUInt32LE(0x3c);
    // The PE signature (4 bytes), the COFF header (20), then the
    // optional header as far as the import table's entry.
    const head = bytesAt(fd, peOffset, 24 + 112 + 2 * 8);
    if (head.length < 26 || head.readUInt32LE(0) !== 0x00004550) return null;
    const magic = head.readUInt16LE(24);
    // The directories start 96 bytes into a 32-bit optional header, 112 into a 64-bit one.
    const directories = magic === 0x20b ? 24 + 112 : magic === 0x10b ? 24 + 96 : null;
    if (directories === null || head.length < directories + 2 * 8) return null;
    // The import table is the second data directory; an image may have none.
    const importTable = head.readUInt32LE(directories + 8);
    if (head.readUInt32LE(directories - 4) < 2 || importTable === 0) return [];

    const sectionCount = head.readUInt16LE(4 + 2);
    const sections = bytesAt(fd, peOffset + 24 + head.readUInt16LE(4 + 16), sectionCount * 40);
    if (sections.length < sectionCount * 40) throw new Error('its section table is cut short');
    /** Where an address of the loaded image lies in the file. */
    const fileOffset = (address) => {
      for (let at = 0; at < sections.length; at += 40) {
        const start = sections.readUInt32LE(at + 12);
        const size = Math.max(sections.readUInt32LE(at + 8), sections.readUInt32LE(at + 16));
        if (address >= start && address < start + size) return address - start + sections.readUInt32LE(at + 20);
      }
      throw new Error('its import table points outside its sections');
    };

    const libraries = [];
    // One entry of 20 bytes per library, the name's address 12 bytes in; an empty entry ends the table.
    for (let at = fileOffset(importTable); ; at += 20) {
      const entry = bytesAt(fd, at, 20);
      if (entry.length < 20) throw new Error('its import table is cut short');
      const nameAddress = entry.readUInt32LE(12);
      if (nameAddress === 0) return libraries;
      const name = bytesAt(fd, fileOffset(nameAddress), 260);
      const end = name.indexOf(0);
      if (end <= 0) throw new Error('its import table names a library that cannot be read');
      libraries.push(name.toString('latin1', 0, end));
    }
  } finally {
    closeSync(fd);
  }
}

/** Every file under `dir`, sorted by path. */
function filesUnder(dir) {
  const found = [];
  const pending = [dir];
  while (pending.length > 0) {
    const current = pending.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile()) found.push(entryPath);
    }
  }
  return found.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function fail(message) {
  console.error(`check-windows-imports: ${message}`);
  process.exit(1);
}

function main(targets) {
  if (targets.length === 0) fail('usage: check-windows-imports.mjs <file or folder>...');

  /** Each PE file with the libraries it imports. */
  const programs = [];
  const unreadable = [];
  const read = (file) => {
    try {
      const libraries = importedLibraries(file);
      if (libraries !== null) programs.push({ file, libraries });
      return libraries !== null;
    } catch (error) {
      unreadable.push(`${file}: ${error.message}`);
      return true;
    }
  };
  for (const target of targets) {
    const resolved = path.resolve(target);
    if (!existsSync(resolved)) fail(`nothing at ${resolved}`);
    if (statSync(resolved).isDirectory()) {
      // A wrong folder must not pass as a tree that imports nothing.
      if (filesUnder(resolved).filter(read).length === 0) fail(`no PE file under ${resolved}`);
    } else if (!read(resolved)) {
      fail(`${resolved} is not a PE file`);
    }
  }

  /** The names in a folder, as Windows compares them. */
  const besides = new Map();
  const liesBeside = (file, library) => {
    const dir = path.dirname(file);
    if (!besides.has(dir)) besides.set(dir, new Set(readdirSync(dir).map((name) => name.toLowerCase())));
    return besides.get(dir).has(library);
  };

  const missing = [];
  for (const { file, libraries } of programs) {
    for (const spelled of libraries) {
      const library = spelled.toLowerCase();
      if (library.startsWith('api-') || library.startsWith('ext-')) continue;
      if (WINDOWS_LIBRARIES.has(library) || liesBeside(file, library)) continue;
      missing.push(`${file} imports ${spelled}: Windows does not carry it, and it is not beside the file`);
    }
  }

  for (const line of unreadable) console.error(`check-windows-imports: ${line}`);
  for (const line of missing) console.error(`check-windows-imports: ${line}`);
  if (unreadable.length + missing.length > 0) {
    fail(`${missing.length} import(s) a PC lacks, ${unreadable.length} file(s) unread, in ${programs.length} PE file(s)`);
  }
  console.log(`check-windows-imports: ${programs.length} PE file(s) import only what Windows carries or what lies beside them`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
