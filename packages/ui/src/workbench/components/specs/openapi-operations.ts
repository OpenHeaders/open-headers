/**
 * The operations of an OpenAPI text's path items, for every reader of
 * one here. Which a path item writes, and the method a call of each is
 * sent with, is the format's to say by the version the text declares
 * (`@openheaders/core/openapi-operations`); this asks it of a text, of
 * a path item as the reader holds it, and of one as the syntax read it.
 *
 * The version is read as the text's mark is (`spec-said-version`): what
 * a spec says it is and which operations it lists never part.
 */

import {
  OPENAPI_ADDITIONAL_OPERATIONS,
  type OpenApiOperationPlace,
  type OpenApiOperationRule,
  openApiOperationPlaces,
  openApiOperationRule,
} from '@openheaders/core/openapi-operations';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import type { Pair, YAMLMap } from 'yaml';
import { isMap } from 'yaml';
import { isRecord, own } from './spec-doc-values';
import { findPair, keyString } from './yaml-insert';

/** How the path items of a text write their operations: its declared version's way. */
export function openApiOperationRuleOf(content: string): OpenApiOperationRule {
  return openApiOperationRule(readDeclaredSpecVersion(content, 'openapi'));
}

/** The operations a path item writes, in its order; none for a value that is no mapping. */
export function openApiOperationsIn(rule: OpenApiOperationRule, pathItem: unknown): OpenApiOperationPlace[] {
  if (!isRecord(pathItem)) return [];
  const others = own(pathItem, OPENAPI_ADDITIONAL_OPERATIONS);
  return openApiOperationPlaces(rule, Object.keys(pathItem), isRecord(others) ? Object.keys(others) : []);
}

function keysOf(map: YAMLMap): string[] {
  return map.items.flatMap((pair) => keyString(pair) ?? []);
}

/** An operation of a path item as the syntax read it: where it is written, and its method. */
export interface OpenApiOperationWritten {
  /** The name its row goes by under its path item: its verb, or its method. */
  name: string;
  method: string;
  pair: Pair;
}

/** The operations a path item's mapping writes, in its order. */
export function openApiOperationsWritten(rule: OpenApiOperationRule, pathItem: YAMLMap): OpenApiOperationWritten[] {
  const others = findPair(pathItem, OPENAPI_ADDITIONAL_OPERATIONS)?.value;
  const held = isMap(others) ? others : null;
  return openApiOperationPlaces(rule, keysOf(pathItem), held !== null ? keysOf(held) : []).flatMap(
    ({ names, method }): OpenApiOperationWritten[] => {
      const name = names[names.length - 1];
      const pair = findPair(names.length === 1 || held === null ? pathItem : held, name);
      return pair === null ? [] : [{ name, method, pair }];
    },
  );
}

/** The keys of a path item its operations are written under, which no other reading of it draws. */
export function openApiOperationKeys(rule: OpenApiOperationRule): readonly string[] {
  return rule.additional ? [...rule.verbs, OPENAPI_ADDITIONAL_OPERATIONS] : rule.verbs;
}
