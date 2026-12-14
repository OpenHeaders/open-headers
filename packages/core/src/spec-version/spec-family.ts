/**
 * A spec's family: the language its text is written in, whatever the
 * version. A spec's stored format names its family — two of them
 * (`openapi-3.0`, `openapi-3.1`) with the version the spec was made as,
 * which its text may since have left behind.
 */

import type { SpecFormat } from '../types';

export type SpecFamily = 'openapi' | 'asyncapi' | 'protobuf' | 'graphql';

export function specFamilyOf(format: SpecFormat): SpecFamily {
  return format === 'openapi-3.0' || format === 'openapi-3.1' ? 'openapi' : format;
}
