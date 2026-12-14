/**
 * The version a spec says: the one its text declares, read from the
 * text its surfaces follow — its open tab's while it has one, as the
 * tab last read it, and its saved root file's otherwise.
 *
 * A saved text is read once per file row — a row is replaced, never
 * changed — so a list of specs never reads a saved text twice.
 */

import { readDeclaredSpecVersion, type SpecVersion, specFamilyOf } from '@openheaders/core/spec-version';
import type { Spec, SpecFile, SpecFormat } from '@openheaders/core/types';
import { specFormatLabel } from './spec-format-labels';
import type { SpecLiveOutline } from './spec-live-outline';
import { specRootFile } from './spec-root-file';

const savedVersions = new WeakMap<SpecFile, { format: SpecFormat; version: SpecVersion | null }>();

function specFileVersion(file: SpecFile, format: SpecFormat): SpecVersion | null {
  const held = savedVersions.get(file);
  if (held !== undefined && held.format === format) return held.version;
  const version = readDeclaredSpecVersion(file.content, specFamilyOf(format));
  savedVersions.set(file, { format, version });
  return version;
}

/** The version a spec's saved text declares; null where it declares none or the spec has no file. */
export function specSavedVersion(spec: Spec): SpecVersion | null {
  const root = specRootFile(spec);
  return root === null ? null : specFileVersion(root, spec.format);
}

/** The version a spec says where its open tab is followed: `live` is what that tab last published, if it has one. */
export function specSaidVersion(spec: Spec, live: SpecLiveOutline | undefined): SpecVersion | null {
  return live !== undefined ? live.version : specSavedVersion(spec);
}

/** A spec's format as its saved text says it — for a surface that reads the saved spec, not its open tab. */
export function specSavedLabel(spec: Spec): string {
  return specFormatLabel(spec.format, specSavedVersion(spec));
}

/** A format as one text says it — for a text read on its own: one being imported, one a tab last parsed. */
export function specTextLabel(content: string, format: SpecFormat): string {
  return specFormatLabel(format, readDeclaredSpecVersion(content, specFamilyOf(format)));
}
