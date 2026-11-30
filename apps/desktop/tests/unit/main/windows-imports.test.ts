/**
 * Behavior of `scripts/check-windows-imports.mjs` — the release step
 * that holds every program file a Windows release ships to what a PC
 * has as Windows comes: which files it takes for PE images, which
 * libraries it reads in their import tables, and which of those fail
 * the run. Run as a child process against fixture trees, like the other
 * release script suites.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../../../../../scripts/check-windows-imports.mjs');

/** Where the fixture image's one section is loaded, and where it lies in the file. */
const SECTION_ADDRESS = 0x1000;
const SECTION_OFFSET = 0x400;

/**
 * A minimal PE image: its headers, and one section that holds an import
 * table naming `imports`. `tableAddress` puts the table's address
 * somewhere else than the section.
 */
function peImage(bits: 32 | 64, imports: string[] | null, tableAddress = SECTION_ADDRESS): Buffer {
  const peOffset = 64;
  const optionalHeader = peOffset + 24;
  const optionalHeaderSize = bits === 64 ? 240 : 224;
  const directories = optionalHeader + (bits === 64 ? 112 : 96);
  const sectionTable = optionalHeader + optionalHeaderSize;

  const entries = Buffer.alloc(((imports?.length ?? 0) + 1) * 20);
  const names: Buffer[] = [];
  let nameAt = entries.length;
  for (const [index, name] of (imports ?? []).entries()) {
    entries.writeUInt32LE(SECTION_ADDRESS + nameAt, index * 20 + 12);
    names.push(Buffer.from(`${name}\0`, 'latin1'));
    nameAt += name.length + 1;
  }
  const section = Buffer.concat([entries, ...names]);

  const image = Buffer.alloc(SECTION_OFFSET + section.length);
  image.write('MZ', 0, 'latin1');
  image.writeUInt32LE(peOffset, 0x3c);
  image.write('PE\0\0', peOffset, 'latin1');
  image.writeUInt16LE(1, peOffset + 4 + 2);
  image.writeUInt16LE(optionalHeaderSize, peOffset + 4 + 16);
  image.writeUInt16LE(bits === 64 ? 0x20b : 0x10b, optionalHeader);
  image.writeUInt32LE(16, directories - 4);
  if (imports !== null) {
    image.writeUInt32LE(tableAddress, directories + 8);
    image.writeUInt32LE(entries.length, directories + 8 + 4);
  }
  image.write('.rdata', sectionTable, 'latin1');
  image.writeUInt32LE(section.length, sectionTable + 8);
  image.writeUInt32LE(SECTION_ADDRESS, sectionTable + 12);
  image.writeUInt32LE(section.length, sectionTable + 16);
  image.writeUInt32LE(SECTION_OFFSET, sectionTable + 20);
  section.copy(image, SECTION_OFFSET);
  return image;
}

let workDir: string | null = null;

/** Writes `files` (relative path → bytes) under a fresh folder and returns it. */
function makeTree(files: Record<string, Buffer | string>): string {
  workDir = mkdtempSync(path.join(tmpdir(), 'oh-windows-imports-'));
  for (const [relative, bytes] of Object.entries(files)) {
    const file = path.join(workDir, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  return workDir;
}

function run(args: string[]) {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

afterEach(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  workDir = null;
});

describe('check-windows-imports — what a program may import', () => {
  it('passes libraries of Windows and API set contracts, however the table spells them', () => {
    const root = makeTree({
      'OpenHeaders-Installer-x64.exe': peImage(64, [
        'KERNEL32.dll',
        'ADVAPI32.dll',
        'bcryptprimitives.dll',
        'api-ms-win-core-synch-l1-2-0.dll',
        'API-MS-Win-Core-Winrt-l1-1-0.dll',
        'ext-ms-win-uiacore-l1-1-0.dll',
      ]),
      'resources/elevate.exe': peImage(32, ['kernel32.dll', 'SHELL32.dll', 'api-ms-win-crt-runtime-l1-1-0.dll']),
    });

    const result = run([root]);

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('2 PE file(s) import only what Windows carries');
  });

  it('fails on the Visual C++ runtime, naming the file and the library', () => {
    const root = makeTree({
      'OpenHeaders.exe': peImage(64, ['KERNEL32.dll']),
      'resources/installer/OpenHeaders-Installer-arm64.exe': peImage(64, ['KERNEL32.dll', 'VCRUNTIME140.dll']),
      'resources/h3-helper/oh-h3-helper.exe': peImage(64, ['VCRUNTIME140.dll', 'ws2_32.dll', 'MSVCP140.dll']),
    });
    const installer = path.join(root, 'resources', 'installer', 'OpenHeaders-Installer-arm64.exe');
    const helper = path.join(root, 'resources', 'h3-helper', 'oh-h3-helper.exe');

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${installer} imports VCRUNTIME140.dll: Windows does not carry it`);
    expect(result.stderr).toContain(`${helper} imports VCRUNTIME140.dll: Windows does not carry it`);
    expect(result.stderr).toContain(`${helper} imports MSVCP140.dll: Windows does not carry it`);
    expect(result.stderr).toContain('3 import(s) a PC lacks, 0 file(s) unread, in 3 PE file(s)');
    expect(result.stderr).not.toContain('OpenHeaders.exe imports');
  });

  it('fails on a library it has no source for', () => {
    const root = makeTree({ 'tool.exe': peImage(64, ['kernel32.dll', 'libcurl.dll']) });

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${path.join(root, 'tool.exe')} imports libcurl.dll`);
  });

  it("passes a library that lies in the importing file's own folder, and only there", () => {
    const root = makeTree({
      'node-pty/build/Release/pty.node': peImage(64, ['KERNEL32.dll', 'WinPTY.dll']),
      'node-pty/build/Release/winpty.dll': peImage(64, ['KERNEL32.dll']),
      'node-pty/prebuilds/pty.node': peImage(64, ['winpty.dll']),
    });

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${path.join(root, 'node-pty', 'prebuilds', 'pty.node')} imports winpty.dll`);
    expect(result.stderr).toContain('1 import(s) a PC lacks, 0 file(s) unread, in 3 PE file(s)');
  });

  it('passes an image that imports nothing', () => {
    const root = makeTree({ 'resources.dll': peImage(64, null), 'empty-table.dll': peImage(32, []) });

    const result = run([root]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('2 PE file(s)');
  });
});

describe('check-windows-imports — which files are read', () => {
  it('reads PE files by content, whatever their extension, at any depth', () => {
    const root = makeTree({
      'OpenHeaders.exe': peImage(64, ['KERNEL32.dll']),
      'resources/app.asar.unpacked/node_modules/better-sqlite3/build/Release/better_sqlite3.node': peImage(64, [
        'VCRUNTIME140.dll',
      ]),
      'resources/app.asar': 'not an image',
      'LICENSE.txt': 'MZ is how this text happens to start, and it is still text.'.padEnd(400, ' '),
    });

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('better_sqlite3.node imports VCRUNTIME140.dll');
    expect(result.stderr).toContain('in 2 PE file(s)');
  });

  it('takes files and folders together, each file held to its own folder', () => {
    const root = makeTree({
      'windows-package/OpenHeaders-Installer-x64.exe': peImage(64, ['KERNEL32.dll', 'winhttp.dll']),
      'win-unpacked/OpenHeaders.exe': peImage(64, ['KERNEL32.dll']),
    });

    const result = run([
      path.join(root, 'win-unpacked'),
      path.join(root, 'windows-package', 'OpenHeaders-Installer-x64.exe'),
    ]);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('2 PE file(s)');
  });

  it('fails on an image whose import table cannot be followed, naming the file', () => {
    const root = makeTree({ 'cut.exe': peImage(64, ['KERNEL32.dll'], 0x9000) });

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${path.join(root, 'cut.exe')}: its import table points outside its sections`);
    expect(result.stderr).toContain('0 import(s) a PC lacks, 1 file(s) unread');
  });

  it('fails on a folder that holds no PE file', () => {
    const root = makeTree({ 'notes.txt': 'nothing to read here' });

    const result = run([root]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no PE file under');
  });

  it('fails on a file that is not a PE file', () => {
    const root = makeTree({ 'OpenHeaders-Installer-x64.exe': 'a download that failed' });

    const result = run([path.join(root, 'OpenHeaders-Installer-x64.exe')]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is not a PE file');
  });

  it('fails on a path that is not there', () => {
    const root = makeTree({});

    const result = run([path.join(root, 'win-unpacked')]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('nothing at');
  });

  it('says how it is called when nothing is named', () => {
    const result = run([]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('usage: check-windows-imports.mjs <file or folder>...');
  });
});
