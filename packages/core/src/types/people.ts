import type * as v from 'valibot';
import { MIN_SCHEMA_VERSION } from '../schemas/common';
import type { PeopleSchema, PersonSchema } from '../schemas/people';

export type Person = v.InferOutput<typeof PersonSchema>;

export type People = v.InferOutput<typeof PeopleSchema>;

export const EMPTY_PEOPLE: People = { schemaVersion: MIN_SCHEMA_VERSION, rows: [] };
