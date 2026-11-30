/**
 * Mock codec (`mock.yaml`).
 *
 * A mock persists as a single file under
 * `mocks/<slug>-<uid>/mock.yaml`. Its routes, their answers and each
 * answer's body are carried inline, as a rule's response body is: a
 * multi-line body is written as a block and read back to the letter.
 *
 * Field order is {@link MOCK_FIELD_ORDER}; a route, an answer and a
 * "when" row follow the schema's own entry order. A row of a kind this
 * build does not know is written back whole, in the key order it came
 * with — its value carries its keys, so nothing beneath it is captured.
 */

import * as v from 'valibot';
import * as YAML from 'yaml';
import { makeParsed, type ParsedDocument, type WriteableDocument } from '../../schemas/document';
import { MockSchema } from '../../schemas/mock';
import type { Mock } from '../../types/mock';
import { emitCanonicalYaml } from './canonical-emit';
import { MOCK_FIELD_ORDER } from './ordering';
import { extractUnknownFields, unknownFieldsOf } from './unknown-fields';

export interface MockCodecContext {
  /** Workspace-relative folder path, e.g. "mocks/notes-a1b2c3d4". */
  path: string;
}

export function parseMock(yaml: string, context: MockCodecContext): ParsedDocument<Mock> {
  const doc = YAML.parseDocument(yaml);
  const raw = doc.toJS() as Record<string, unknown>;
  const value = v.parse(MockSchema, { ...raw, path: context.path });
  return makeParsed(value, extractUnknownFields(raw, MockSchema, MOCK_FIELD_ORDER));
}

export function serializeMock(write: WriteableDocument<Mock>): string {
  return emitCanonicalYaml(write.value, MockSchema, MOCK_FIELD_ORDER, unknownFieldsOf(write));
}
