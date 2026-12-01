/**
 * People — who a workspace's work is by (the Permissions plan, section
 * 2): a row for each person a write of the workspace names, so a host
 * can put a name to an id while offline. The server alone writes it.
 *
 * A row holds no email and no role, and is kept when the person
 * leaves. `kind` is the directory's own word for the principal — `user`
 * or `service` today — read as open text so a kind a newer server
 * writes is kept as written.
 */

import * as v from 'valibot';
import { SchemaVersionSchema } from './common';

export const PersonSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  name: v.string(),
  kind: v.string(),
});

export const PeopleSchema = v.object({
  schemaVersion: SchemaVersionSchema,
  rows: v.array(PersonSchema),
});
