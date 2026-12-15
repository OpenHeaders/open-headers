/**
 * An AsyncAPI 2.6 text for the reader's, the cards' and the page's
 * suites: channels written under their addresses, each writing its
 * operations itself — one with an id and one without, a message written
 * in place, one named by a reference and a list of two — servers and
 * security schemes named by name, a parameter that says a schema, and
 * the document's tags beside its info.
 */

export const NOTE_TOPICS_26 = `asyncapi: 2.6.0
id: urn:openheaders:note-topics
defaultContentType: application/json
info:
  title: Note Topics
  version: 2.0.0
  description: Live changes to notes.
  contact:
    name: John Doe
    email: john.doe@openheaders.io
tags:
  - name: notes
    description: Notes and their changes
externalDocs:
  url: https://openheaders.io/docs/notes
servers:
  production:
    url: '{region}.mqtt.openheaders.io:8883'
    protocol: mqtts
    description: Public broker
    variables:
      region:
        enum: [eu, us]
        default: eu
    security:
      - userPassword: []
      - tokens: [notes:read, notes:write]
  development:
    url: localhost:1883
    protocol: mqtt
channels:
  notes/{noteId}/events:
    description: Every change to a note.
    servers:
      - production
    parameters:
      noteId:
        description: The note's number
        schema:
          type: string
          examples: ['42']
    subscribe:
      operationId: onNoteEvent
      summary: A note changed
      tags:
        - name: notes
      message:
        $ref: '#/components/messages/NoteEvent'
  notes/commands:
    description: What a client asks the service to do.
    publish:
      operationId: sendCreateNote
      summary: Create a note
      description: Publish to ask for a new note.
      security:
        - userPassword: []
      bindings:
        mqtt:
          qos: 1
      message:
        $ref: '#/components/messages/CreateNote'
  notes/presence:
    subscribe:
      message:
        oneOf:
          - $ref: '#/components/messages/NoteEvent'
          - name: status
            payload:
              type: object
              required: [online]
              properties:
                online:
                  type: boolean
    publish:
      operationId: sendStatus
      message:
        name: presence
        summary: Whether a client is online
        schemaFormat: application/vnd.aai.asyncapi;version=2.6.0
        payload:
          type: object
          properties:
            online:
              type: boolean
components:
  schemas:
    Note:
      type: object
      required: [id]
      properties:
        id:
          type: integer
  messages:
    NoteEvent:
      name: noteEvent
      summary: One change to one note
      payload:
        $ref: '#/components/schemas/Note'
    CreateNote:
      summary: The fields a new note carries
      payload:
        type: object
        properties:
          title:
            type: string
  securitySchemes:
    userPassword:
      type: userPassword
    tokens:
      type: oauth2
    spare:
      type: X509
`;
