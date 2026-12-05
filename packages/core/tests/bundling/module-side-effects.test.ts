/**
 * The rule an app's bundler is handed: the compile check's two modules
 * may be left out where nothing of theirs is used, and nothing else may.
 */

import { describe, expect, it } from 'vitest';
import { isCompileCheckModule, moduleHasSideEffects } from '../../src/bundling/module-side-effects';

const STORE = '/Users/john.doe/open-headers/node_modules/.pnpm';

describe('moduleHasSideEffects', () => {
  it('says the parser has none, as the package manager lays it out', () => {
    expect(moduleHasSideEffects(`${STORE}/acorn@8.18.0/node_modules/acorn/dist/acorn.mjs`)).toBe(false);
  });

  it("says the check's own module has none", () => {
    expect(moduleHasSideEffects('/Users/john.doe/open-headers/packages/core/src/import/postman/compile-check.ts')).toBe(
      false,
    );
  });

  it('says so of a Windows path too', () => {
    expect(
      moduleHasSideEffects(
        'C:\\Users\\john.doe\\open-headers\\node_modules\\.pnpm\\acorn@8.18.0\\node_modules\\acorn\\dist\\acorn.mjs',
      ),
    ).toBe(false);
  });

  it('leaves every other module as its own package says', () => {
    expect(moduleHasSideEffects(`${STORE}/acorn-walk@8.3.4/node_modules/acorn-walk/dist/walk.mjs`)).toBe(true);
    expect(moduleHasSideEffects(`${STORE}/reflect-metadata@0.2.2/node_modules/reflect-metadata/Reflect.js`)).toBe(true);
    expect(moduleHasSideEffects('/Users/john.doe/open-headers/packages/core/src/import/postman/scripts.ts')).toBe(true);
    expect(moduleHasSideEffects('\0vite/preload-helper.js')).toBe(true);
  });
});

describe('isCompileCheckModule', () => {
  it("names the check's two modules and no other", () => {
    expect(isCompileCheckModule(`${STORE}/acorn@8.18.0/node_modules/acorn/dist/acorn.mjs`)).toBe(true);
    expect(isCompileCheckModule('/Users/john.doe/open-headers/packages/core/src/import/postman/compile-check.ts')).toBe(
      true,
    );
    expect(isCompileCheckModule('/Users/john.doe/open-headers/packages/core/src/import/postman/scripts.ts')).toBe(
      false,
    );
  });
});
