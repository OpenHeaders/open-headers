/**
 * The starter texts of a new AsyncAPI 2.6 spec, one for each transport:
 * the note events of the 3.0 starters, written the way a 2.x text says
 * them — a channel under its address, writing its operations itself
 * (`publish` for what a client sends, `subscribe` for what arrives), a
 * server's one URL, and the document's tags beside its info.
 */

const NOTE_SCHEMAS = `  schemas:
    NoteEvent:
      type: object
      required:
        - change
        - note
        - sequence
      properties:
        change:
          enum: [created, updated, deleted]
        note:
          $ref: '#/components/schemas/Note'
        sequence:
          type: integer
    Note:
      type: object
      required:
        - id
        - title
      properties:
        id:
          type: string
          examples:
            - note_1
        title:
          type: string
          examples:
            - Release checklist
        tags:
          type: array
          items:
            type: string
          examples:
            - [release]
`;

export const ASYNCAPI_26_WEBSOCKET_SCAFFOLD = `asyncapi: 2.6.0
info:
  title: Note Events API
  version: 1.0.0
  description: Live changes to notes, over WebSocket
  contact:
    name: OpenHeaders
    url: https://openheaders.com
    email: contact@openheaders.com
  license:
    name: Apache 2.0
    url: https://www.apache.org/licenses/LICENSE-2.0
tags:
  - name: notes
    description: Notes and their changes

servers:
  production:
    url: ws.openheaders.com
    protocol: wss
    description: Public event stream
  development:
    url: localhost:8080
    protocol: ws
    description: Local playground

channels:
  /notes/events:
    description: Every change to a note — subscribe, then events arrive.
    publish:
      operationId: sendSubscribe
      summary: Follow the notes carrying a tag
      description: Send once after connecting; the events of the matching notes follow.
      message:
        $ref: '#/components/messages/Subscribe'
    subscribe:
      operationId: onNoteEvent
      summary: A note was created, updated or deleted
      description: Arrives for every change to a note the session follows.
      message:
        $ref: '#/components/messages/NoteEvent'
  /notes/presence:
    publish:
      operationId: sendPing
      summary: Keep the session alive
      description: Send every 30 seconds so the server keeps the session open.
      message:
        name: ping
        payload:
          type: object
          properties:
            op:
              const: ping

components:
  messages:
    Subscribe:
      summary: Which notes to follow
      payload:
        type: object
        required:
          - tags
        properties:
          tags:
            type: array
            items:
              type: string
            examples:
              - [release]
          format:
            enum: [full, compact]
            default: full
    NoteEvent:
      summary: One change to one note
      payload:
        $ref: '#/components/schemas/NoteEvent'
${NOTE_SCHEMAS}`;

export const ASYNCAPI_26_MQTT_SCAFFOLD = `asyncapi: 2.6.0
info:
  title: Note Topics API
  version: 1.0.0
  description: Live changes to notes, over MQTT
  contact:
    name: OpenHeaders
    url: https://openheaders.com
    email: contact@openheaders.com
  license:
    name: Apache 2.0
    url: https://www.apache.org/licenses/LICENSE-2.0
tags:
  - name: notes
    description: Notes and their changes

servers:
  production:
    url: mqtt.openheaders.com
    protocol: mqtts
    description: Public broker
  development:
    url: localhost:1883
    protocol: mqtt
    description: Local broker

channels:
  notes/events:
    description: Every change to a note — subscribe to the topic, then events arrive.
    subscribe:
      operationId: onNoteEvent
      summary: A note was created, updated or deleted
      description: Published by the service for every change to a note.
      message:
        $ref: '#/components/messages/NoteEvent'
  notes/commands:
    description: What a client asks the service to do.
    publish:
      operationId: sendCreateNote
      summary: Create a note
      description: Publish to ask the service for a new note.
      message:
        $ref: '#/components/messages/CreateNote'
  notes/presence:
    publish:
      operationId: sendStatus
      summary: Announce that this client is online
      description: Publish once after connecting.
      message:
        name: status
        payload:
          type: object
          properties:
            online:
              const: true

components:
  messages:
    NoteEvent:
      summary: One change to one note
      payload:
        $ref: '#/components/schemas/NoteEvent'
    CreateNote:
      summary: The fields a new note carries
      payload:
        type: object
        required:
          - title
        properties:
          title:
            type: string
            examples:
              - Release checklist
          body:
            type: string
            examples:
              - Tag the build, then publish.
          tags:
            type: array
            items:
              type: string
            examples:
              - [release]
${NOTE_SCHEMAS}`;
