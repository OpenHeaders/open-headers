/**
 * An AsyncAPI 3 text for the suites of a schema's values: reusable
 * schemas that say a type, facts beside it, properties, an array's
 * items and a composition; a schema that names another, one read whole
 * through a reference, one in flow style and one that only implies its
 * type; a channel's own message and a reusable one that write a payload
 * in place, one of them under a schema format, and one in a language
 * that is not the format's own; a channel that lists a reusable message
 * by reference, an operation that lists a message and one that lists
 * none.
 */

export const NOTE_SCHEMAS = `asyncapi: 3.0.0
info:
  title: Note Schemas
  version: 1.0.0
channels:
  notes:
    address: notes
    messages:
      created:
        payload:
          type: object
          properties:
            title:
              type: string
              maxLength: 120
      wrapped:
        $ref: '#/components/messages/Wrapped'
  archive:
    address: notes/archive
operations:
  sendNote:
    action: send
    channel:
      $ref: '#/channels/notes'
    messages:
      - $ref: '#/channels/notes/messages/created'
  receiveNote:
    action: receive
    channel:
      $ref: '#/channels/notes'
components:
  schemas:
    Note:
      type: object
      required: [id]
      properties:
        id:
          type: integer
          format: int64
          minimum: 1
        state:
          type: string
          enum: [open, done]
          default: open
        pinned:
          type: boolean
          default: false
        tags:
          type: array
          items:
            type: string
        owner:
          $ref: '#/components/schemas/Count'
        either:
          oneOf:
            - type: string
            - type: integer
        loose: { type: string, maxLength: 5 }
        many:
          type: [string, 'null']
    Count:
      type: integer
      minimum: 0
      maximum: 10
    Names:
      type: array
      items:
        type: string
    Both:
      allOf:
        - $ref: '#/components/schemas/Note'
        - type: object
          properties:
            extra:
              type: boolean
    Alias:
      $ref: '#/components/schemas/Count'
    Implied:
      properties:
        only:
          type: string
  messages:
    Wrapped:
      payload:
        schemaFormat: application/vnd.aai.asyncapi+json;version=3.0.0
        schema:
          type: object
          properties:
            id:
              type: integer
    Foreign:
      payload:
        schemaFormat: application/vnd.apache.avro;version=1.9.0
        schema:
          type: record
          name: Note
          fields:
            - name: id
              type: long
`;
