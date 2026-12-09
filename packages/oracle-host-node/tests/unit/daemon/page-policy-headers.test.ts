/**
 * The page policy's headers, read off a bundle's root: the one header
 * when the bundle holds the policy's file, none when it holds none or a
 * text no header can carry, and the file read again once it changed — a
 * bundle rebuilt under a running host names a new script.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SERVED_PAGE_POLICY_FILE } from '@openheaders/core/scripts/page-policy';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pagePolicyHeaders } from '../../../src/daemon/page-policy-headers';

const POLICY = "default-src 'none'; script-src 'self' 'sha256-first'";
const REBUILT = "default-src 'none'; script-src 'self' 'sha256-of-the-rebuilt-bundle'";

let rootDir: string;
let policyFile: string;

beforeEach(() => {
  rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-page-policy-'));
  policyFile = path.join(rootDir, SERVED_PAGE_POLICY_FILE);
});

afterEach(() => {
  fs.rmSync(rootDir, { recursive: true, force: true });
});

describe('pagePolicyHeaders', () => {
  it('is no header for a bundle that holds no policy', () => {
    expect(pagePolicyHeaders(rootDir)()).toEqual({});
  });

  it('is the one header, the file’s text its value', () => {
    fs.writeFileSync(policyFile, POLICY);
    expect(pagePolicyHeaders(rootDir)()).toEqual({ 'content-security-policy': POLICY });
  });

  it('takes the text without the line ending a tool left after it', () => {
    fs.writeFileSync(policyFile, `${POLICY}\r\n`);
    expect(pagePolicyHeaders(rootDir)()).toEqual({ 'content-security-policy': POLICY });
  });

  it.each([
    ['empty', ''],
    ['blank', ' \n'],
    ['two lines', `${POLICY}\nx-injected: yes`],
    ['a text with a control character', `${POLICY}\u0000`],
    ['a text outside ASCII', `${POLICY}; img-src https://openheaders.io/ö`],
  ])('is no header for a file that is %s', (_what, text) => {
    fs.writeFileSync(policyFile, text);
    expect(pagePolicyHeaders(rootDir)()).toEqual({});
  });

  it('reads the file again once it changed, and not while it has not', () => {
    const headers = pagePolicyHeaders(rootDir);
    expect(headers()).toEqual({});

    fs.writeFileSync(policyFile, POLICY);
    const first = headers();
    expect(first).toEqual({ 'content-security-policy': POLICY });
    expect(headers()).toBe(first);

    fs.writeFileSync(policyFile, REBUILT);
    expect(headers()).toEqual({ 'content-security-policy': REBUILT });

    fs.rmSync(policyFile);
    expect(headers()).toEqual({});

    fs.writeFileSync(policyFile, POLICY);
    expect(headers()).toEqual({ 'content-security-policy': POLICY });
  });

  it('is no header where the policy’s name is a folder', () => {
    fs.mkdirSync(policyFile);
    expect(pagePolicyHeaders(rootDir)()).toEqual({});
  });
});
