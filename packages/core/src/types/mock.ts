/**
 * Mock types — derived from the valibot schemas in `../schemas/mock.ts`
 * so the runtime validator and the TypeScript types stay locked
 * together.
 */

import type * as v from 'valibot';
import type {
  AnswersMockRouteSchema,
  FixedMockAnswerSchema,
  KnownMockWhenRowSchema,
  ListMockRouteSchema,
  MockSchema,
  UnknownMockAnswerSchema,
  UnknownMockRouteSchema,
  UnknownMockWhenRowSchema,
} from '../schemas/mock';

/** A "when" row of a kind this build knows. */
export type KnownMockWhenRow = v.InferOutput<typeof KnownMockWhenRowSchema>;

/**
 * A "when" row a reader does not know. The type names the two keys such
 * a reader may assume; the value holds every key it was written with.
 */
export type UnknownMockWhenRow = Pick<v.InferOutput<typeof UnknownMockWhenRowSchema>, 'uid' | 'kind'>;

/** One row of an answer's "when". */
export type MockWhenRow = KnownMockWhenRow | UnknownMockWhenRow;

/** A fixed answer: a status, headers and a body. */
export type FixedMockAnswer = Omit<v.InferOutput<typeof FixedMockAnswerSchema>, 'when'> & { when: MockWhenRow[] };

/** An answer a reader does not know — see {@link UnknownMockWhenRow}. */
export type UnknownMockAnswer = Pick<v.InferOutput<typeof UnknownMockAnswerSchema>, 'uid' | 'kind'>;

/** One answer of a route. */
export type MockAnswer = FixedMockAnswer | UnknownMockAnswer;

/** A method and a path with its answers. */
export type AnswersMockRoute = Omit<v.InferOutput<typeof AnswersMockRouteSchema>, 'answers'> & {
  answers: MockAnswer[];
};

/** A list at a path, with the rows it starts from. */
export type ListMockRoute = v.InferOutput<typeof ListMockRouteSchema>;

/** A route of a kind this build knows. */
export type KnownMockRoute = AnswersMockRoute | ListMockRoute;

/** A route a reader does not know — see {@link UnknownMockWhenRow}. */
export type UnknownMockRoute = Pick<v.InferOutput<typeof UnknownMockRouteSchema>, 'uid' | 'kind'>;

/** One route of a mock. */
export type MockRoute = KnownMockRoute | UnknownMockRoute;

/** A mock: an address a request can dial, answered by its routes. */
export type Mock = Omit<v.InferOutput<typeof MockSchema>, 'routes'> & { routes: MockRoute[] };
