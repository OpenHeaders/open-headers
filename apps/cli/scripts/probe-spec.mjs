/**
 * The spec the pack scripts' probes ask about (`./rules-room-probe.mjs`,
 * `./spec-lint-probe.mjs`): an example its own schema refuses. The rule
 * that finds it compiles the schema to code at run time, so its finding
 * says the rules engine loaded and builds code inside the artifact.
 */

export const SCHEMA_RULE = 'oas3-valid-media-example';

/** Where the refused example stands in the text below: its line and column, counted from 1. */
export const SCHEMA_RULE_PLACE = '24:21';

export const SPEC_TEXT = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /notes:
    get:
      summary: List notes
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                properties:
                  id:
                    type: string
              example:
                id: 7
`;
