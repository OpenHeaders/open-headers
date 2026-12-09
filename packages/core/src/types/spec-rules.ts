import type * as v from 'valibot';
import type { SpecRulesSchema } from '../schemas/spec-rules';

/** The workspace's rules file. */
export type SpecRules = v.InferOutput<typeof SpecRulesSchema>;
