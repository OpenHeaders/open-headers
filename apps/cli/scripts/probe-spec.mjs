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

/**
 * A rules file with one rule of its own the spec above breaks: its
 * title does not end with "Service". The rule's finding says the room
 * read a rules file's text and made its rules inside the artifact.
 */
export const HOUSE_RULE = 'house-title-service';

/** Where the title stands in the spec above: its line and column, counted from 1. */
export const HOUSE_RULE_PLACE = '3:10';

export const HOUSE_RULES_TEXT = `extends: spectral:oas
rules:
  house-title-service:
    description: A title ends with Service
    message: The title must end with Service
    given: $.info.title
    severity: error
    then:
      function: pattern
      functionOptions:
        match: "Service$"
`;

/**
 * A Protobuf text that does not read: a field with no `;` after it. Its
 * error says the artifact told the file by its name and holds the app's
 * own Protobuf reader.
 */
export const PROTO_TEXT = `syntax = "proto3";

message Note {
  string id = 1
  string title = 2;
}
`;

/** Where the reader stops in the text above: its line and column, counted from 1. */
export const PROTO_ERROR_PLACE = '5:3';

/**
 * A GraphQL schema that defines a type twice. Its error says the
 * artifact holds the app's own GraphQL reader and builds a schema in it.
 */
export const GRAPHQL_TEXT = `type Note {
  id: ID!
}

type Note {
  title: String!
}

type Query {
  notes: [Note!]!
}
`;

/** Where the second definition's name stands in the text above: its line and column, counted from 1. */
export const GRAPHQL_ERROR_PLACE = '5:6';
