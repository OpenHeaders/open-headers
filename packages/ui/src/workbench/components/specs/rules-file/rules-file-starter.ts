/**
 * The text "Start a rules file" puts in the editor — a rules file that
 * reads and changes nothing: it extends the two built-in sets, which is
 * what a workspace with no rules file is checked against, and holds no
 * rule of its own yet. Nothing is written until the person saves.
 *
 * The two sets are named as a rules file names them; no other name
 * reads.
 */
export const RULES_FILE_STARTER = `# The rules this workspace's OpenAPI and AsyncAPI specs are checked against.
extends:
  - spectral:oas
  - spectral:asyncapi
rules: {}
`;
