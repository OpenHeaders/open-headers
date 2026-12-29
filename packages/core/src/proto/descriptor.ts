/**
 * A compiled file descriptor read into the census — the shape a
 * `.proto` text parses to, so what a server answers under reflection
 * feeds the registry exactly as a spec's files do. Read by field
 * number off the wire, no generated code: the file, its messages,
 * fields, enums and services; a map's entry message folded back into
 * its field; the oneof a proto3 `optional` is compiled into left out;
 * and the two features of an edition the census follows. Other
 * options, extensions and source positions are not read, and every
 * offset is 0 — a descriptor holds no text to point into.
 */

import { noProtoFeatures, type ProtoFeatureSettings, settleProtoField } from './features';
import type { ProtoSourceFile } from './registry';
import type {
  ProtoEnum,
  ProtoEnumValue,
  ProtoField,
  ProtoFieldLabel,
  ProtoImport,
  ProtoMessage,
  ProtoRpc,
  ProtoService,
  ProtoStreamingShape,
} from './types';
import { ProtoReader, readWireFields } from './wire';

/** `FieldDescriptorProto.Type` — the scalars by number. */
const SCALAR_BY_TYPE: ReadonlyMap<number, string> = new Map([
  [1, 'double'],
  [2, 'float'],
  [3, 'int64'],
  [4, 'uint64'],
  [5, 'int32'],
  [6, 'fixed64'],
  [7, 'fixed32'],
  [8, 'bool'],
  [9, 'string'],
  [12, 'bytes'],
  [13, 'uint32'],
  [15, 'sfixed32'],
  [16, 'sfixed64'],
  [17, 'sint32'],
  [18, 'sint64'],
]);
const TYPE_GROUP = 10;
const TYPE_MESSAGE = 11;
const LABEL_OPTIONAL = 1;
const LABEL_REQUIRED = 2;
const LABEL_REPEATED = 3;

/** `FeatureSet.field_presence = IMPLICIT`, `FeatureSet.message_encoding = DELIMITED`. */
const PRESENCE_IMPLICIT = 2n;
const ENCODING_DELIMITED = 2n;
/** Where an options message keeps its `features`. */
const FILE_OPTIONS_FEATURES = 50;
const FIELD_OPTIONS_FEATURES = 21;
const MESSAGE_OPTIONS_MAP_ENTRY = 7;

/** The `Edition` enum's numbers the census names by their year. */
const EDITION_YEARS: ReadonlyMap<number, string> = new Map([
  [1000, '2023'],
  [1001, '2024'],
]);

const utf8 = new TextDecoder();

function int32(value: bigint): number {
  return Number(BigInt.asIntN(32, value));
}

interface RawField {
  name: string;
  number: number;
  label: number;
  type: number;
  typeName: string;
  oneofIndex: number | null;
  proto3Optional: boolean;
  features: ProtoFeatureSettings;
}

interface RawEnum {
  name: string;
  values: ProtoEnumValue[];
}

interface RawMessage {
  name: string;
  fields: RawField[];
  messages: RawMessage[];
  enums: RawEnum[];
  oneofs: string[];
  mapEntry: boolean;
}

/** What a file says for all its fields. */
interface FileSettings {
  syntax: string;
  features: ProtoFeatureSettings;
}

function readFeatureSet(bytes: Uint8Array): ProtoFeatureSettings {
  const features = noProtoFeatures();
  for (const field of readWireFields(bytes)) {
    if (field.kind !== 'varint') continue;
    if (field.number === 1) features.implicitPresence = field.value === PRESENCE_IMPLICIT;
    else if (field.number === 5) features.delimited = field.value === ENCODING_DELIMITED;
  }
  return features;
}

/** The features an options message carries under `number`. */
function readOptionFeatures(options: Uint8Array, number: number): ProtoFeatureSettings {
  for (const field of readWireFields(options)) {
    if (field.number === number && field.kind === 'bytes') return readFeatureSet(field.value);
  }
  return noProtoFeatures();
}

function readField(bytes: Uint8Array): RawField {
  const raw: RawField = {
    name: '',
    number: 0,
    label: LABEL_OPTIONAL,
    type: 0,
    typeName: '',
    oneofIndex: null,
    proto3Optional: false,
    features: noProtoFeatures(),
  };
  for (const field of readWireFields(bytes)) {
    if (field.kind === 'bytes') {
      if (field.number === 1) raw.name = utf8.decode(field.value);
      else if (field.number === 6) raw.typeName = utf8.decode(field.value);
      else if (field.number === 8) raw.features = readOptionFeatures(field.value, FIELD_OPTIONS_FEATURES);
    } else if (field.number === 3) raw.number = int32(field.value);
    else if (field.number === 4) raw.label = int32(field.value);
    else if (field.number === 5) raw.type = int32(field.value);
    else if (field.number === 9) raw.oneofIndex = int32(field.value);
    else if (field.number === 17) raw.proto3Optional = field.value !== 0n;
  }
  return raw;
}

function readEnumValue(bytes: Uint8Array): ProtoEnumValue {
  const value: ProtoEnumValue = { name: '', number: 0, offset: 0 };
  for (const field of readWireFields(bytes)) {
    if (field.number === 1 && field.kind === 'bytes') value.name = utf8.decode(field.value);
    else if (field.number === 2 && field.kind === 'varint') value.number = int32(field.value);
  }
  return value;
}

function readEnum(bytes: Uint8Array): RawEnum {
  const raw: RawEnum = { name: '', values: [] };
  for (const field of readWireFields(bytes)) {
    if (field.kind !== 'bytes') continue;
    if (field.number === 1) raw.name = utf8.decode(field.value);
    else if (field.number === 2) raw.values.push(readEnumValue(field.value));
  }
  return raw;
}

/** The one string a message keeps under field 1 — a oneof's name. */
function readName(bytes: Uint8Array): string {
  for (const field of readWireFields(bytes)) {
    if (field.number === 1 && field.kind === 'bytes') return utf8.decode(field.value);
  }
  return '';
}

function readMapEntry(options: Uint8Array): boolean {
  for (const field of readWireFields(options)) {
    if (field.number === MESSAGE_OPTIONS_MAP_ENTRY && field.kind === 'varint') return field.value !== 0n;
  }
  return false;
}

function readMessage(bytes: Uint8Array): RawMessage {
  const raw: RawMessage = { name: '', fields: [], messages: [], enums: [], oneofs: [], mapEntry: false };
  for (const field of readWireFields(bytes)) {
    if (field.kind !== 'bytes') continue;
    switch (field.number) {
      case 1:
        raw.name = utf8.decode(field.value);
        break;
      case 2:
        raw.fields.push(readField(field.value));
        break;
      case 3:
        raw.messages.push(readMessage(field.value));
        break;
      case 4:
        raw.enums.push(readEnum(field.value));
        break;
      case 7:
        raw.mapEntry = readMapEntry(field.value);
        break;
      case 8:
        raw.oneofs.push(readName(field.value));
        break;
      default:
        break;
    }
  }
  return raw;
}

function readRpc(bytes: Uint8Array): ProtoRpc {
  let name = '';
  let inputType = '';
  let outputType = '';
  let clientStreaming = false;
  let serverStreaming = false;
  for (const field of readWireFields(bytes)) {
    if (field.kind === 'bytes') {
      if (field.number === 1) name = utf8.decode(field.value);
      else if (field.number === 2) inputType = utf8.decode(field.value);
      else if (field.number === 3) outputType = utf8.decode(field.value);
    } else if (field.number === 5) clientStreaming = field.value !== 0n;
    else if (field.number === 6) serverStreaming = field.value !== 0n;
  }
  const streaming: ProtoStreamingShape =
    clientStreaming && serverStreaming
      ? 'bidi-streaming'
      : clientStreaming
        ? 'client-streaming'
        : serverStreaming
          ? 'server-streaming'
          : 'unary';
  return { name, inputType, outputType, clientStreaming, serverStreaming, streaming, offset: 0 };
}

function readService(bytes: Uint8Array, packageName: string): ProtoService {
  let name = '';
  const rpcs: ProtoRpc[] = [];
  for (const field of readWireFields(bytes)) {
    if (field.kind !== 'bytes') continue;
    if (field.number === 1) name = utf8.decode(field.value);
    else if (field.number === 2) rpcs.push(readRpc(field.value));
  }
  return { name, fullName: qualified(packageName, name), rpcs, offset: 0, closeOffset: 0 };
}

function qualified(parent: string, name: string): string {
  return parent === '' ? name : `${parent}.${name}`;
}

/** A scalar by its name, any other type by the full name the descriptor writes. */
function typeOf(raw: RawField): string {
  return SCALAR_BY_TYPE.get(raw.type) ?? raw.typeName;
}

/** The label as a text of this version would write it. */
function labelOf(raw: RawField, syntax: string, inOneof: boolean): ProtoFieldLabel {
  if (raw.label === LABEL_REPEATED) return 'repeated';
  if (syntax === 'proto2') return inOneof ? 'none' : raw.label === LABEL_REQUIRED ? 'required' : 'optional';
  return syntax === 'proto3' && raw.proto3Optional ? 'optional' : 'none';
}

function toEnum(raw: RawEnum, parent: string): ProtoEnum {
  return { name: raw.name, fullName: qualified(parent, raw.name), values: raw.values, offset: 0 };
}

function toMessage(raw: RawMessage, parent: string, file: FileSettings): ProtoMessage {
  const fullName = qualified(parent, raw.name);
  // A map field is compiled to a repeated field of an entry message nested here.
  const entries = new Map(raw.messages.filter((m) => m.mapEntry).map((m) => [`.${fullName}.${m.name}`, m]));
  // A proto3 `optional` is compiled into a oneof of its own, which no text declares.
  const synthetic = new Set<number>();
  for (const field of raw.fields) {
    if (field.proto3Optional && field.oneofIndex !== null) synthetic.add(field.oneofIndex);
  }

  const toField = (field: RawField): ProtoField => {
    const entry =
      field.type === TYPE_MESSAGE && field.label === LABEL_REPEATED ? entries.get(field.typeName) : undefined;
    const key = entry?.fields.find((f) => f.number === 1);
    const value = entry?.fields.find((f) => f.number === 2);
    const oneofName =
      field.oneofIndex !== null && !synthetic.has(field.oneofIndex) ? (raw.oneofs[field.oneofIndex] ?? null) : null;
    const settled: ProtoField =
      key !== undefined && value !== undefined
        ? {
            name: field.name,
            number: field.number,
            label: 'none',
            type: typeOf(value),
            mapKeyType: typeOf(key),
            oneofName,
            presence: false,
            delimited: false,
            offset: 0,
          }
        : {
            name: field.name,
            number: field.number,
            label: labelOf(field, file.syntax, oneofName !== null),
            type: typeOf(field),
            mapKeyType: null,
            oneofName,
            presence: false,
            delimited: field.type === TYPE_GROUP,
            offset: 0,
          };
    settleProtoField(settled, file.syntax, field.features, file.features);
    return settled;
  };

  return {
    name: raw.name,
    fullName,
    fields: raw.fields.map(toField),
    oneofs: raw.oneofs.flatMap((name, index) => (synthetic.has(index) ? [] : [{ name, offset: 0 }])),
    messages: raw.messages.filter((m) => !m.mapEntry).map((m) => toMessage(m, fullName, file)),
    enums: raw.enums.map((entry) => toEnum(entry, fullName)),
    offset: 0,
  };
}

/** A repeated int32 written packed. */
function packedInt32s(bytes: Uint8Array): number[] {
  const reader = new ProtoReader(bytes);
  const values: number[] = [];
  while (!reader.atEnd) values.push(int32(reader.varint()));
  return values;
}

/** The version as a text declares it: `proto2`, `proto3`, or an edition by its year. */
function syntaxOf(syntax: string, edition: number): string {
  if (syntax === 'editions') return EDITION_YEARS.get(edition) ?? syntax;
  return syntax === '' ? 'proto2' : syntax;
}

/**
 * Read one serialized `FileDescriptorProto` as a file of a registry's
 * set — its path is the name its importers write. Throws
 * `ProtoCodecError` where the bytes are not a message.
 */
export function readFileDescriptor(bytes: Uint8Array): ProtoSourceFile {
  let path = '';
  let packageName = '';
  let syntax = '';
  let edition = 0;
  let features = noProtoFeatures();
  const dependencies: string[] = [];
  const publicDependencies = new Set<number>();
  const weakDependencies = new Set<number>();
  const messages: RawMessage[] = [];
  const enums: RawEnum[] = [];
  const services: Uint8Array[] = [];

  for (const field of readWireFields(bytes)) {
    if (field.kind === 'varint') {
      if (field.number === 10) publicDependencies.add(int32(field.value));
      else if (field.number === 11) weakDependencies.add(int32(field.value));
      else if (field.number === 14) edition = int32(field.value);
      continue;
    }
    switch (field.number) {
      case 1:
        path = utf8.decode(field.value);
        break;
      case 2:
        packageName = utf8.decode(field.value);
        break;
      case 3:
        dependencies.push(utf8.decode(field.value));
        break;
      case 4:
        messages.push(readMessage(field.value));
        break;
      case 5:
        enums.push(readEnum(field.value));
        break;
      case 6:
        services.push(field.value);
        break;
      case 8:
        features = readOptionFeatures(field.value, FILE_OPTIONS_FEATURES);
        break;
      case 10:
        for (const index of packedInt32s(field.value)) publicDependencies.add(index);
        break;
      case 11:
        for (const index of packedInt32s(field.value)) weakDependencies.add(index);
        break;
      case 12:
        syntax = utf8.decode(field.value);
        break;
      default:
        break;
    }
  }

  const file: FileSettings = { syntax: syntaxOf(syntax, edition), features };
  const imports = dependencies.map(
    (dependency, index): ProtoImport => ({
      path: dependency,
      modifier: publicDependencies.has(index) ? 'public' : weakDependencies.has(index) ? 'weak' : 'none',
      offset: 0,
    }),
  );
  return {
    path,
    census: {
      syntax: file.syntax,
      packageName: packageName === '' ? null : packageName,
      packageOffset: null,
      imports,
      messages: messages.map((message) => toMessage(message, packageName, file)),
      enums: enums.map((entry) => toEnum(entry, packageName)),
      services: services.map((service) => readService(service, packageName)),
    },
  };
}
