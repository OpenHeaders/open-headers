/**
 * The starter text of a new OpenAPI 2.0 spec: the notes API of the 3.x
 * starter, written the way a 2.0 text says it — where it is served in
 * parts, content types beside the paths, a body among an operation's
 * parameters, a parameter's own type, a response's own schema and
 * examples, and its reusable parts in sections of its root.
 */

export const OPENAPI_20_SCAFFOLD = `swagger: '2.0'
info:
  version: '1.0.0'
  title: 'Notes API'
  description: Write, tag and find notes
  contact:
    name: OpenHeaders
    url: https://openheaders.com

host: api.openheaders.com
basePath: /v1
schemes:
  - https
consumes:
  - application/json
produces:
  - application/json
tags:
  - name: notes
    description: Notes and their tags
paths:
  /notes:
    get:
      tags:
        - notes
      summary: List notes
      description: Returns the notes, newest first. A tag narrows the list.
      operationId: listNotes
      parameters:
        - name: tag
          description: Only the notes carrying this tag
          in: query
          type: string
        - name: limit
          description: How many notes to return
          in: query
          type: integer
          default: 20
      responses:
        '200':
          description: The notes, newest first
          schema:
            type: array
            items:
              $ref: '#/definitions/Note'
          examples:
            application/json:
              - id: note_1
                title: Release checklist
                body: Tag the build, then publish.
                tags:
                  - release
                createdAt: '2026-01-15T09:30:00Z'
    post:
      tags:
        - notes
      summary: Create a note
      description: Creates a note from a title, with an optional body and tags.
      operationId: createNote
      parameters:
        - name: note
          description: The note to create
          in: body
          required: true
          schema:
            $ref: '#/definitions/NoteInput'
      responses:
        '201':
          description: The created note
          schema:
            $ref: '#/definitions/Note'
          examples:
            application/json:
              id: note_1
              title: Release checklist
              body: Tag the build, then publish.
              tags:
                - release
              createdAt: '2026-01-15T09:30:00Z'
  /notes/{noteId}:
    parameters:
      - name: noteId
        description: The unique identifier of the note
        in: path
        required: true
        type: string
    get:
      tags:
        - notes
      summary: Read a note
      description: Returns the note with the provided id.
      operationId: readNote
      responses:
        '200':
          description: The note with the provided id
          schema:
            $ref: '#/definitions/Note'
          examples:
            application/json:
              id: note_1
              title: Release checklist
              body: Tag the build, then publish.
              tags:
                - release
              createdAt: '2026-01-15T09:30:00Z'
        '404':
          description: No note has the provided id
          schema:
            $ref: '#/definitions/Error'
          examples:
            application/json:
              message: Note not found
    delete:
      tags:
        - notes
      summary: Delete a note
      description: Deletes the note with the provided id.
      operationId: deleteNote
      responses:
        '204':
          description: The note is deleted
definitions:
  Note:
    type: object
    required:
      - id
      - title
      - tags
      - createdAt
    properties:
      id:
        description: The unique identifier of a note
        type: string
      title:
        type: string
      body:
        type: string
      tags:
        type: array
        items:
          type: string
      createdAt:
        type: string
        format: date-time
  NoteInput:
    type: object
    required:
      - title
    properties:
      title:
        type: string
      body:
        type: string
      tags:
        type: array
        items:
          type: string
    example:
      title: Release checklist
      body: Tag the build, then publish.
      tags:
        - release
  Error:
    type: object
    required:
      - message
    properties:
      message:
        description: A human readable error message
        type: string
securityDefinitions:
  ApiKeyAuth:
    type: apiKey
    name: X-API-Key
    in: header
security:
  - ApiKeyAuth: []
`;
