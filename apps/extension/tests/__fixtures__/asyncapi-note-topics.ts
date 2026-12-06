/**
 * An AsyncAPI 3 text for the reader's and the cards' suites: parts
 * written in place and by reference, a reference to another file, a
 * message an operation lists and one it leaves to its channel, and
 * reusable parts of nine kinds.
 */

export const NOTE_TOPICS = `asyncapi: 3.0.0
id: urn:openheaders:notes
defaultContentType: application/json
info:
  title: Note Topics
  version: 2.0.0
  description: Live changes to notes.
  contact:
    name: John Doe
    email: john.doe@openheaders.io
  tags:
    - $ref: '#/components/tags/notes'
    - name: presence
      description: Who is online
servers:
  production:
    host: '{region}.mqtt.openheaders.io:8883'
    pathname: /v2
    protocol: mqtts
    protocolVersion: '5.0'
    description: Public broker
    variables:
      region:
        $ref: '#/components/serverVariables/region'
    security:
      - $ref: '#/components/securitySchemes/userPassword'
    bindings:
      mqtt:
        clientId: notes-client # as issued
        keepAlive: 60
  development:
    $ref: '#/components/servers/local'
channels:
  noteEvents:
    address: notes/{noteId}/events
    description: Every change to one note.
    servers:
      - $ref: '#/servers/production'
    parameters:
      noteId:
        $ref: '#/components/parameters/noteId'
    messages:
      noteEvent:
        $ref: '#/components/messages/NoteEvent'
  noteCommands:
    address: notes/commands
    messages:
      createNote:
        summary: The fields a new note carries
        payload:
          type: object
          required: [title]
          properties:
            title:
              type: string
              maxLength: 120
              examples: [Release checklist]
            body:
              type: string
              default: ''
      ping:
        payload:
          $ref: 'shared.yaml#/Ping'
  noteReplies:
    address: notes/replies
    messages:
      noteCreated:
        payload:
          $ref: '#/components/schemas/Note'
operations:
  onNoteEvent:
    action: receive
    channel:
      $ref: '#/channels/noteEvents'
    summary: A note changed
    traits:
      - $ref: '#/components/operationTraits/delivered'
  sendCreateNote:
    action: send
    channel:
      $ref: '#/channels/noteCommands'
    messages:
      - $ref: '#/channels/noteCommands/messages/createNote'
    reply:
      address:
        location: $message.header#/replyTo
      channel:
        $ref: '#/channels/noteReplies'
      messages:
        - $ref: '#/channels/noteReplies/messages/noteCreated'
components:
  schemas:
    Note:
      type: object
      required: [id]
      properties:
        id:
          type: integer
        state:
          const: open
  messages:
    NoteEvent:
      title: Note event
      contentType: application/cloudevents+json
      correlationId:
        location: $message.header#/correlationId
      headers:
        type: object
        properties:
          replyTo:
            type: string
      payload:
        $ref: '#/components/schemas/Note'
      examples:
        - name: created
          payload:
            id: 42
  securitySchemes:
    userPassword:
      type: userPassword
      description: The broker's user name and password
    clientCertificate:
      type: X509
  servers:
    local:
      host: localhost:1883
      protocol: mqtt
  serverVariables:
    region:
      enum: [eu, us]
      default: eu
  parameters:
    noteId:
      description: The note's number
      location: $message.payload#/id
  operationTraits:
    delivered:
      description: Delivered at least once
  tags:
    notes:
      name: notes
      description: Notes and their changes
`;
