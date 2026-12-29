/**
 * A definition read into its registry — the ONE reader behind every
 * consumer of a gRPC request's services: the method list, the example
 * message, the answer reader and the call itself. A definition comes
 * from one of two sources and reads the same from either: a Protobuf
 * spec's `.proto` texts, or the compiled files a server answered under
 * reflection (base64, as they arrived).
 *
 * Never throws: a file that does not read is left out of the registry
 * and named in `failures`; what the files that did read fail to resolve
 * lands on the registry's own `issues`. The caller decides what a
 * failure means — a list shows what resolved, a call refuses.
 */

import { decodeBase64Bytes } from '../utils/base64';
import { readFileDescriptor } from './descriptor';
import { parseProto } from './parse';
import { buildRegistry, type ProtoRegistry, type ProtoSourceFile } from './registry';

/** Where a definition comes from — a spec's files as the entity holds
 *  them, or a server's as its reflection answer holds them. */
export type ProtoDefinitionSource =
  | { readonly kind: 'texts'; readonly files: ReadonlyArray<{ readonly fileName: string; readonly content: string }> }
  | {
      readonly kind: 'descriptors';
      readonly files: ReadonlyArray<{ readonly name: string; readonly descriptorBase64: string }>;
    };

/** One file that did not read, under the name its source gives it. */
export interface ProtoDefinitionFailure {
  path: string;
  message: string;
}

export interface ProtoDefinition {
  registry: ProtoRegistry;
  failures: ProtoDefinitionFailure[];
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function readProtoDefinition(source: ProtoDefinitionSource): ProtoDefinition {
  const files: ProtoSourceFile[] = [];
  const failures: ProtoDefinitionFailure[] = [];
  if (source.kind === 'texts') {
    for (const file of source.files) {
      try {
        files.push({ path: file.fileName, census: parseProto(file.content) });
      } catch (err) {
        failures.push({ path: file.fileName, message: messageOf(err) });
      }
    }
  } else {
    for (const file of source.files) {
      const bytes = decodeBase64Bytes(file.descriptorBase64);
      if (bytes === null) {
        failures.push({ path: file.name, message: 'The file is not base64.' });
        continue;
      }
      try {
        files.push(readFileDescriptor(bytes));
      } catch (err) {
        failures.push({ path: file.name, message: messageOf(err) });
      }
    }
  }
  return { registry: buildRegistry(files), failures };
}
