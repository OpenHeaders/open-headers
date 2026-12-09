// Pure body-format library — jsonish tokenizer + whitespace-only
// format/minify + wire-profile detection. Zero React. The override
// editors (quick popover, workbench rule fields, devtools documents)
// build their formatted-view/encode-on-save split on this, and the
// read-only body views lay a body out for reading through `reading`.

export { type BodyProfile, detectBodyProfile, UNKNOWN_BODY_PROFILE } from './profile';
export {
  type CodeReadingKind,
  formatCodeForReading,
  formatForReading,
  formatJsonForReading,
  isTokenReadingKind,
  READING_CODE_CAP_CHARS,
  type TokenReadingKind,
} from './reading';
export {
  DEFAULT_BODY_INDENT,
  encodeBodyForWire,
  formatBody,
  isFormattableBody,
  minifyBody,
  reformatBody,
} from './reformat';
export { type JsonishToken, type JsonishTokenKind, MAX_TOKENIZE_LENGTH, tokenizeJsonish } from './tokenize';
