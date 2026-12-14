/**
 * Spec text analysis — the editor's parse-on-idle plane.
 *
 * `useSpecAnalysis` debounces the pure reads behind an idle delay so
 * typing never parses per keystroke (performance law); each idle tick
 * produces the text's problems (`@openheaders/core/spec-problems`) AND the
 * derived outline groups in one pass. The last problems stay on screen
 * while the next parse is pending; the outline keeps the last GOOD
 * tree when the buffer stops parsing (a half-typed edit shouldn't
 * blank the structure pane), and says with it the text that tree was
 * read from and whether the text on screen has moved past it. The
 * pause is typing's: a text changed by one whole act — a part added,
 * named or taken out, a step of undo — is read at once where its tab
 * says so (`readNext`).
 *
 * A Protobuf or GraphQL root's syntax derives from the file extension
 * (invariant #15) — the `specFileLanguage` / `specFileSyntaxLabel`
 * pair. An OpenAPI or AsyncAPI text says its own (`spec-text-syntax`),
 * told with the same idle tick — as is the version the text declares
 * (`@openheaders/core/spec-version`), kept through a text that declares
 * none so a line being rewritten never flips what the spec says.
 */

import { isGraphqlSdlFileName } from '@openheaders/core/graphql';
import { readSpecProblems, type SpecProblem } from '@openheaders/core/spec-problems';
import { readDeclaredSpecVersion, type SpecVersion, specFamilyOf } from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LanguageId } from '../../languages/registry';
import { buildAsyncApiOutline } from './asyncapi-outline';
import { buildGraphqlOutline } from './graphql-outline';
import { buildOpenApiOutline } from './openapi-outline';
import { buildProtoOutline } from './proto-outline';
import type { SpecOutlineNode } from './spec-outline';
import {
  SPEC_TEXT_SYNTAX_LABELS,
  type SpecTextSyntax,
  specFileNameSyntax,
  specFormatHasTextSyntax,
  specTextSyntax,
} from './spec-text-syntax';
import { TEXT_PAUSE_MS } from './text-pause';

/** Monaco language for a spec source file, from its extension. */
export function specFileLanguage(fileName: string): LanguageId {
  if (fileName.endsWith('.proto')) return 'protobuf';
  if (isGraphqlSdlFileName(fileName)) return 'graphql';
  return specFileNameSyntax(fileName);
}

/** The syntax mark's label for a spec source file, from its extension. */
export function specFileSyntaxLabel(fileName: string): string {
  if (fileName.endsWith('.proto')) return 'PROTO';
  if (isGraphqlSdlFileName(fileName)) return 'SDL';
  return SPEC_TEXT_SYNTAX_LABELS[specFileNameSyntax(fileName)];
}

/** Outline groups for the structure pane, format-dispatched. Null when
 *  the buffer does not parse (caller keeps the last good tree). */
export function buildSpecOutlineGroups(content: string, format: SpecFormat): SpecOutlineNode[] | null {
  if (format === 'graphql') return buildGraphqlOutline(content);
  if (format === 'asyncapi') return buildAsyncApiOutline(content);
  if (format === 'protobuf') return buildProtoOutline(content);
  return buildOpenApiOutline(content);
}

export interface SpecAnalysis {
  /** The problems of the latest text read, null until the first parse lands. */
  problems: SpecProblem[] | null;
  /** The text those problems were read from — what a problem's place is
   *  a place in, and the text a host's rules are asked about. Null with
   *  no problems yet. */
  text: string | null;
  /** Last GOOD outline groups — held through parse failures so a
   *  half-typed edit doesn't blank the structure pane; null until the
   *  buffer has parsed once. */
  outline: SpecOutlineNode[] | null;
  /** The text the outline was read from — what a place in the outline
   *  is a place in. Null with no outline. */
  outlineText: string | null;
  /** The text as it stands does not parse: the outline is that of the
   *  last text that did. */
  outlineBehind: boolean;
  /** What the text is written in — the root file name's syntax until a
   *  text says its own. Read only for a format written in YAML or JSON. */
  syntax: SpecTextSyntax;
  /** The version the text declares — the last one a text declared; null until one has. */
  version: SpecVersion | null;
}

export interface SpecAnalysisReader extends SpecAnalysis {
  /** The next text is read with no pause — said right before an act that changes the text whole. */
  readNext: () => void;
}

function tellSyntax(content: string, format: SpecFormat, held: SpecTextSyntax): SpecTextSyntax {
  return specFormatHasTextSyntax(format) ? specTextSyntax(content, held) : held;
}

function tellVersion(content: string, format: SpecFormat, held: SpecVersion | null): SpecVersion | null {
  return readDeclaredSpecVersion(content, specFamilyOf(format)) ?? held;
}

/**
 * Debounced analysis of the live buffer — problems, outline, the
 * text's syntax and the version it declares from one idle tick, never
 * per keystroke.
 */
export function useSpecAnalysis(
  content: string | null,
  format: SpecFormat,
  nameSyntax: SpecTextSyntax,
): SpecAnalysisReader {
  // `content` is null while the tab has no real document yet (the
  // entity is still loading from storage). The FIRST real content
  // analyzes with no delay — synchronously with the render when it's
  // there at mount (a reopened tab paints outlined), immediately in
  // the effect when it arrives later. The idle delay exists to keep
  // TYPING from parsing per keystroke, so it governs edits only.
  const [analysis, setAnalysis] = useState<SpecAnalysis>(() => {
    if (content === null) {
      return {
        problems: null,
        text: null,
        outline: null,
        outlineText: null,
        outlineBehind: false,
        syntax: nameSyntax,
        version: null,
      };
    }
    const outline = buildSpecOutlineGroups(content, format);
    return {
      problems: readSpecProblems(content, format),
      text: content,
      outline,
      outlineText: outline !== null ? content : null,
      outlineBehind: false,
      syntax: tellSyntax(content, format, nameSyntax),
      version: tellVersion(content, format, null),
    };
  });
  // Last content actually analyzed; null until the first real content.
  const analyzedRef = useRef<string | null>(content);
  const nameSyntaxRef = useRef(nameSyntax);
  nameSyntaxRef.current = nameSyntax;
  const atOnceRef = useRef(false);
  useEffect(() => {
    if (content === null || content === analyzedRef.current) {
      // An act that brought back the text last read asks for no read.
      atOnceRef.current = false;
      return;
    }
    const run = () => {
      // The first text is held against its file's name; every later one
      // against what the text before it was.
      const first = analyzedRef.current === null;
      analyzedRef.current = content;
      const problems = readSpecProblems(content, format);
      const outline = buildSpecOutlineGroups(content, format);
      setAnalysis((prev) => ({
        problems,
        text: content,
        outline: outline ?? prev.outline,
        outlineText: outline !== null ? content : prev.outlineText,
        outlineBehind: outline === null && prev.outline !== null,
        syntax: tellSyntax(content, format, first ? nameSyntaxRef.current : prev.syntax),
        version: tellVersion(content, format, prev.version),
      }));
    };
    if (analyzedRef.current === null || atOnceRef.current) {
      atOnceRef.current = false;
      run();
      return;
    }
    const timer = setTimeout(run, TEXT_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [content, format]);
  const readNext = useCallback(() => {
    atOnceRef.current = true;
  }, []);
  return useMemo(() => ({ ...analysis, readNext }), [analysis, readNext]);
}
