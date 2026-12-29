/**
 * What a reflecting gRPC server answers, for the suites: one service of
 * four methods, as the compiled file a server sends. The file is
 * written through the core's own codec from a file descriptor's fields
 * by number (as far as a service, its methods and their messages), so a
 * suite reads the bytes a server's answer holds — never a registry
 * built some other way.
 */

import { buildRegistry, encodeMessage, type ProtoJsonValue, parseProto } from '@openheaders/core/proto';
import type { GrpcReflectedDefinition, GrpcReflectedFile } from '@openheaders/core/types';
import { encodeBase64Bytes } from '@openheaders/core/utils';

const DESCRIPTOR = buildRegistry([
  {
    path: 'descriptor.proto',
    census: parseProto(`syntax = "proto3";
package descriptor;

message File {
  string name = 1;
  string package = 2;
  repeated string dependency = 3;
  repeated Message message_type = 4;
  repeated ServiceDecl service = 6;
  string syntax = 12;
}
message Message {
  string name = 1;
  repeated Field field = 2;
}
message Field {
  string name = 1;
  int32 number = 3;
  int32 label = 4;
  int32 type = 5;
}
message ServiceDecl {
  string name = 1;
  repeated Method method = 2;
}
message Method {
  string name = 1;
  string input_type = 2;
  string output_type = 3;
  bool server_streaming = 6;
}
`),
  },
]);

/** One compiled file as a server's answer carries it. */
export function reflectedFile(name: string, file: Record<string, ProtoJsonValue>): GrpcReflectedFile {
  return {
    name,
    descriptorBase64: encodeBase64Bytes(encodeMessage(DESCRIPTOR, 'descriptor.File', { name, ...file })),
  };
}

const STRING = { label: 1, type: 9 };
const HELLO = { inputType: '.greeter.v1.HelloRequest', outputType: '.greeter.v1.HelloReply' };

export const GREETER_SERVICE = 'greeter.v1.Greeter';

export const GREETER_FILE = reflectedFile('greeter.proto', {
  package: 'greeter.v1',
  syntax: 'proto3',
  messageType: [
    { name: 'HelloRequest', field: [{ name: 'name', number: 1, ...STRING }] },
    { name: 'HelloReply', field: [{ name: 'message', number: 1, ...STRING }] },
  ],
  service: [
    {
      name: 'Greeter',
      method: [
        { name: 'SayHello', ...HELLO },
        { name: 'SayHelloAgain', ...HELLO },
        { name: 'SayGoodbye', ...HELLO },
        { name: 'WatchHellos', ...HELLO, serverStreaming: true },
      ],
    },
  ],
});

/** A server's whole answer: one service, four methods. */
export const GREETER_DEFINITION: GrpcReflectedDefinition = {
  version: 'v1',
  services: [GREETER_SERVICE],
  files: [GREETER_FILE],
};
