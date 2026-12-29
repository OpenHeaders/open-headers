/**
 * `.proto` census parser — the gRPC spec plane's structural read.
 *
 * Pins the Phase A contract: package / imports / message trees /
 * enums / services parse with declaration offsets, rpc entries carry
 * the four streaming shapes from their `stream` keywords, option and
 * reserved statements are consumed without interpretation. A field
 * carries what its file's version makes of it: presence (every proto2
 * field, a proto3 `optional` one, an edition's unless its
 * `field_presence` feature is implicit) and whether a message there is
 * delimited (a proto2 group — read as the nested message and the field
 * it declares — or an edition's `message_encoding`). Malformed input
 * throws `ProtoParseError` with the position in the message.
 */

import { ProtoParseError, parseProto } from '@openheaders/core/proto';
import { describe, expect, it } from 'vitest';

const BOOK_SERVICE = `syntax = "proto3";

package openheaders.library.v1;

import "google/protobuf/timestamp.proto";
import public "openheaders/common.proto";

option java_package = "io.openheaders.library.v1";

// The four call shapes over one catalog.
service BookService {
  rpc GetBook(GetBookRequest) returns (Book);
  rpc ListBooks(ListBooksRequest) returns (stream Book) {
    option deprecated = false;
  }
  rpc AddBooks(stream AddBookRequest) returns (AddBooksSummary);
  rpc Chat(stream ChatMessage) returns (stream ChatMessage);
}

message Book {
  reserved 9, 20 to 30;
  reserved "legacy_isbn";

  string id = 1;
  string title = 2 [json_name = "bookTitle"];
  repeated string authors = 3;
  Genre genre = 4;
  google.protobuf.Timestamp published_at = 5;
  map<string, string> labels = 6;

  oneof availability {
    bool in_stock = 7;
    google.protobuf.Timestamp restock_at = 8;
  }

  message Review {
    string reviewer = 1;
    Rating rating = 2;

    enum Rating {
      RATING_UNSPECIFIED = 0;
      LIKED = 1;
      DISLIKED = 2;
    }
  }

  repeated Review reviews = 10;
}

enum Genre {
  GENRE_UNSPECIFIED = 0;
  FICTION = 1;
  REFERENCE = 2;
}

message GetBookRequest {
  string id = 1;
}

message ListBooksRequest {
  optional Genre genre = 1;
  uint32 page_size = 2;
}

message AddBookRequest {
  Book book = 1;
}

message AddBooksSummary {
  uint32 added = 1;
}

message ChatMessage {
  string text = 1;
}
`;

describe('parseProto', () => {
  it('reads syntax, package, and imports with modifiers', () => {
    const census = parseProto(BOOK_SERVICE);
    expect(census.syntax).toBe('proto3');
    expect(census.packageName).toBe('openheaders.library.v1');
    expect(census.packageOffset).toBe(BOOK_SERVICE.indexOf('package '));
    expect(census.imports.map((i) => [i.path, i.modifier])).toEqual([
      ['google/protobuf/timestamp.proto', 'none'],
      ['openheaders/common.proto', 'public'],
    ]);
  });

  it('parses services into rpc entries with the four streaming shapes', () => {
    const census = parseProto(BOOK_SERVICE);
    expect(census.services).toHaveLength(1);
    const service = census.services[0];
    expect(service.name).toBe('BookService');
    expect(service.fullName).toBe('openheaders.library.v1.BookService');
    expect(service.rpcs.map((r) => [r.name, r.streaming])).toEqual([
      ['GetBook', 'unary'],
      ['ListBooks', 'server-streaming'],
      ['AddBooks', 'client-streaming'],
      ['Chat', 'bidi-streaming'],
    ]);
    const chat = service.rpcs[3];
    expect(chat.inputType).toBe('ChatMessage');
    expect(chat.outputType).toBe('ChatMessage');
    expect(chat.clientStreaming).toBe(true);
    expect(chat.serverStreaming).toBe(true);
    expect(service.rpcs[0].offset).toBe(BOOK_SERVICE.indexOf('rpc GetBook'));
  });

  it('parses message fields with labels, maps, oneofs, and qualified types', () => {
    const census = parseProto(BOOK_SERVICE);
    const book = census.messages.find((m) => m.name === 'Book');
    expect(book).toBeDefined();
    if (book === undefined) return;
    expect(book.fullName).toBe('openheaders.library.v1.Book');

    const byName = new Map(book.fields.map((f) => [f.name, f]));
    expect(byName.get('authors')?.label).toBe('repeated');
    expect(byName.get('genre')?.type).toBe('Genre');
    expect(byName.get('published_at')?.type).toBe('google.protobuf.Timestamp');
    expect(byName.get('labels')?.mapKeyType).toBe('string');
    expect(byName.get('labels')?.type).toBe('string');
    expect(byName.get('title')?.number).toBe(2);

    expect(book.oneofs.map((o) => o.name)).toEqual(['availability']);
    expect(byName.get('in_stock')?.oneofName).toBe('availability');
    expect(byName.get('restock_at')?.oneofName).toBe('availability');
    expect(byName.get('id')?.oneofName).toBeNull();
  });

  it('nests messages and enums with qualified full names', () => {
    const census = parseProto(BOOK_SERVICE);
    const book = census.messages.find((m) => m.name === 'Book');
    const review = book?.messages[0];
    expect(review?.fullName).toBe('openheaders.library.v1.Book.Review');
    expect(review?.enums[0].fullName).toBe('openheaders.library.v1.Book.Review.Rating');
    expect(review?.enums[0].values.map((v) => [v.name, v.number])).toEqual([
      ['RATING_UNSPECIFIED', 0],
      ['LIKED', 1],
      ['DISLIKED', 2],
    ]);
    expect(census.enums.map((e) => e.name)).toEqual(['Genre']);
  });

  it('carries declaration offsets that point at each node', () => {
    const census = parseProto(BOOK_SERVICE);
    expect(census.services[0].offset).toBe(BOOK_SERVICE.indexOf('service BookService'));
    const book = census.messages.find((m) => m.name === 'Book');
    expect(book?.offset).toBe(BOOK_SERVICE.indexOf('message Book'));
    const genre = census.enums[0];
    expect(genre.offset).toBe(BOOK_SERVICE.indexOf('enum Genre'));
    expect(genre.values[1].offset).toBe(BOOK_SERVICE.indexOf('FICTION'));
  });

  it('a service carries where the brace that closes its block sits, past an rpc’s own block', () => {
    expect(parseProto(BOOK_SERVICE).services[0].closeOffset).toBe(BOOK_SERVICE.indexOf('}\n\nmessage Book'));
    const empty = 'service Empty {}';
    expect(parseProto(empty).services[0].closeOffset).toBe(empty.indexOf('}'));
  });

  it('reads a proto2 document: every field has presence, a group is a nested message and a field of it', () => {
    const census = parseProto(`syntax = "proto2";
package openheaders.legacy;

message Envelope {
  required string id = 1;
  optional int32 weight = 2 [default = 10];
  repeated group Attachment = 3 {
    optional string name = 1;
  }
  extensions 100 to max;
}

extend Envelope {
  optional string extra = 101;
}
`);
    expect(census.syntax).toBe('proto2');
    const envelope = census.messages[0];
    expect(envelope.fields.map((f) => [f.name, f.label, f.type, f.presence, f.delimited])).toEqual([
      ['id', 'required', 'string', true, false],
      ['weight', 'optional', 'int32', true, false],
      ['attachment', 'repeated', 'Attachment', true, true],
    ]);
    expect(envelope.messages.map((m) => [m.fullName, m.fields.map((f) => f.name)])).toEqual([
      ['openheaders.legacy.Envelope.Attachment', ['name']],
    ]);
    expect(envelope.messages[0].offset).toBe(envelope.fields[2].offset);
  });

  it('a group takes options before its body and stands in a oneof', () => {
    const census = parseProto(`message Holder {
  oneof pick {
    group Left = 1 [deprecated = true] { optional string note = 1; }
    string right = 2;
  }
}
`);
    const holder = census.messages[0];
    expect(holder.fields.map((f) => [f.name, f.type, f.oneofName, f.delimited])).toEqual([
      ['left', 'Left', 'pick', true],
      ['right', 'string', 'pick', false],
    ]);
    expect(holder.messages[0].fields.map((f) => [f.name, f.oneofName])).toEqual([['note', null]]);
  });

  it('gives a proto3 field presence under `optional` alone, and a text that declares nothing proto2’s', () => {
    const proto3 = parseProto('syntax = "proto3";\nmessage M { string a = 1; optional string b = 2; }');
    expect(proto3.messages[0].fields.map((f) => [f.name, f.presence])).toEqual([
      ['a', false],
      ['b', true],
    ]);
    const undeclared = parseProto('message M { optional string a = 1; repeated M more = 2; }');
    expect(undeclared.syntax).toBeNull();
    expect(undeclared.messages[0].fields.map((f) => [f.name, f.presence, f.delimited])).toEqual([
      ['a', true, false],
      ['more', true, false],
    ]);
  });

  it('settles an edition’s fields by its features: explicit and length-prefixed unless a field says otherwise', () => {
    const census = parseProto(`edition = "2023";

message Inner { bool ok = 1; }

message Sample {
  string id = 1;
  int32 count = 2 [features.field_presence = IMPLICIT];
  string must = 3 [features.field_presence = LEGACY_REQUIRED];
  Inner inner = 4 [deprecated = true, features.message_encoding = DELIMITED];
  Inner plain = 5;
  string view = 6 [features.(pb.cpp).string_type = VIEW];
  int32 both = 7 [features = { field_presence: IMPLICIT, message_encoding: DELIMITED }];
}
`);
    expect(census.syntax).toBe('2023');
    expect(census.messages[1].fields.map((f) => [f.name, f.presence, f.delimited])).toEqual([
      ['id', true, false],
      ['count', false, false],
      ['must', true, false],
      ['inner', true, true],
      ['plain', true, false],
      ['view', true, false],
      ['both', false, true],
    ]);
  });

  it('an edition file’s own features reach every field, wherever the option stands, and a field’s own win', () => {
    const census = parseProto(`edition = "2023";

message Inner { bool ok = 1; }

message Sample {
  string id = 1;
  Inner inner = 2;
  string kept = 3 [features = { field_presence: EXPLICIT }];
  Inner plain = 4 [features.message_encoding = LENGTH_PREFIXED];
}

option features.field_presence = IMPLICIT;
option features = { message_encoding: DELIMITED };
option java_package = "io.openheaders.wide";
`);
    expect(census.messages[1].fields.map((f) => [f.name, f.presence, f.delimited])).toEqual([
      ['id', false, true],
      ['inner', false, true],
      ['kept', true, true],
      ['plain', false, false],
    ]);
  });

  it('reads no feature off a proto3 file, or off another option that holds the words', () => {
    const proto3 = parseProto('syntax = "proto3";\nmessage M { string a = 1 [features.field_presence = EXPLICIT]; }');
    expect(proto3.messages[0].fields[0].presence).toBe(false);
    const edition = parseProto(`edition = "2023";
option (custom.features) = { field_presence: IMPLICIT };
message M {
  string a = 1 [(custom.note) = { features: { field_presence: IMPLICIT } }];
}
`);
    expect(edition.messages[0].fields[0].presence).toBe(true);
  });

  it('consumes aggregate options and negative enum values', () => {
    const census = parseProto(`syntax = "proto3";
option (custom.thing) = { nested: { flag: true } list: [1, 2] };

enum Signed {
  option allow_alias = true;
  ZERO = 0;
  MINUS = -1;
}
`);
    expect(census.enums[0].values.map((v) => v.number)).toEqual([0, -1]);
  });

  it('parses an empty-but-valid document', () => {
    const census = parseProto('syntax = "proto3";\n');
    expect(census.packageName).toBeNull();
    expect(census.messages).toEqual([]);
    expect(census.services).toEqual([]);
  });

  it('throws ProtoParseError with a position on malformed input', () => {
    expect(() => parseProto('message {')).toThrowError(ProtoParseError);
    expect(() => parseProto('service S { rpc Foo(Bar) return (Baz); }')).toThrowError(/returns/);
    expect(() => parseProto('message M { string name = ; }')).toThrowError(/line 1/);
    expect(() => parseProto('message M { string name = 1 }')).toThrowError(ProtoParseError);
    expect(() => parseProto('grpc Foo {}')).toThrowError(/Unknown declaration/);
  });

  it('throws on unterminated strings and comments', () => {
    expect(() => parseProto('import "unclosed;')).toThrowError(/Unterminated string/);
    expect(() => parseProto('/* never closed')).toThrowError(/Unterminated block comment/);
  });
});
