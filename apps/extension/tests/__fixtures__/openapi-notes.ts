/**
 * A Notes API over HTTP that holds every kind of part an OpenAPI 3.1
 * document can: servers with variables, tags, paths with their own
 * parameters, a path written as a reference, a webhook, a callback, and
 * a reusable part of each of the ten kinds — with a comment, a blank
 * line and a one-line list among them.
 */
export const NOTES_HTTP = `# Notes API: every kind of part, over HTTP.
openapi: 3.1.0
info:
  title: Notes API
  summary: Write, tag and find notes
  version: 2.0.0
  description: |
    Notes over **HTTP**.

    See the [guide](https://openheaders.io/docs/notes).
  termsOfService: https://openheaders.io/terms
  contact:
    name: OpenHeaders
    url: https://openheaders.io
    email: contact@openheaders.io
  license:
    name: Apache 2.0
    identifier: Apache-2.0
  x-owner: notes-team
externalDocs:
  description: The notes guide
  url: https://openheaders.io/docs/notes

servers:
  - url: https://{region}.api.openheaders.io/v2
    description: Production, one a region
    variables:
      region:
        description: Where the service runs
        enum: [eu, us]
        default: eu
  - url: http://localhost:3000/v2
    description: Local playground

tags:
  - name: notes
    description: Notes and their content
    externalDocs:
      url: https://openheaders.io/docs/notes
  - name: account
    description: The signed-in person

security:
  - bearerAuth: []
  - oauth2: ['notes:read']

paths:
  /notes:
    summary: The notes collection
    get:
      tags: [notes]
      summary: List notes
      description: Returns the notes, newest first.
      operationId: listNotes
      parameters:
        - $ref: '#/components/parameters/limit'
        - name: tag
          in: query
          description: Only the notes carrying this tag
          schema:
            type: string
        - name: session
          in: cookie
          schema:
            type: string
      responses:
        '200':
          description: One page of notes
          headers:
            X-RateLimit-Remaining:
              $ref: '#/components/headers/RateLimitRemaining'
            Link:
              description: The next page's address
              schema:
                type: string
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/NotePage'
              examples:
                firstPage:
                  $ref: '#/components/examples/notePage'
            text/csv:
              schema:
                type: string
          links:
            nextPage:
              operationId: listNotes
              parameters:
                cursor: $response.body#/nextCursor
        '401':
          $ref: '#/components/responses/Unauthorized'
        default:
          $ref: './errors.yaml#/Problem'
    post:
      tags: [notes]
      summary: Create a note
      operationId: createNote
      requestBody:
        $ref: '#/components/requestBodies/NoteInput'
      responses:
        '201':
          description: The created note
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
          links:
            readCreatedNote:
              $ref: '#/components/links/readNote'
      callbacks:
        created:
          $ref: '#/components/callbacks/noteCreated'
      security:
        - oauth2: ['notes:write']

  /notes/{noteId}:
    parameters:
      - $ref: '#/components/parameters/noteId'
    get:
      tags: [notes]
      summary: Read a note
      operationId: readNote
      deprecated: true
      responses:
        '200':
          description: The note
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
        '404':
          $ref: '#/components/responses/NotFound'
    delete:
      tags: [notes]
      operationId: deleteNote
      security: []
      responses:
        '204':
          description: The note is deleted

  /me:
    $ref: '#/components/pathItems/me'

webhooks:
  noteChanged:
    post:
      tags: [notes]
      summary: A note changed
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Note'
      responses:
        '204':
          description: The event was taken

components:
  schemas:
    NoteId:
      description: The unique identifier of a note
      type: string
      pattern: '^note_[a-z0-9]+$'
    Note:
      type: object
      description: One note
      required: [id, title]
      properties:
        id:
          $ref: '#/components/schemas/NoteId'
        title:
          type: string
          maxLength: 120
        tags:
          type: array
          items:
            type: string
        author:
          $ref: './people.yaml#/Person'
    NoteInput:
      type: object
      required: [title]
      properties:
        title:
          type: string
        body:
          type: string
    NotePage:
      type: object
      required: [items]
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Note'
        nextCursor:
          type: [string, 'null']
    Problem:
      type: object
      required: [title, status]
      properties:
        title:
          type: string
        status:
          type: integer
    Unused:
      type: object

  parameters:
    noteId:
      name: noteId
      in: path
      required: true
      description: The unique identifier of the note
      schema:
        $ref: '#/components/schemas/NoteId'
    limit:
      name: limit
      in: query
      description: How many notes a page holds
      schema:
        type: integer
        default: 20

  requestBodies:
    NoteInput:
      description: The note to write
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/NoteInput'
          examples:
            text:
              summary: A text note
              value:
                title: Release checklist
        application/xml:
          schema:
            $ref: '#/components/schemas/NoteInput'

  responses:
    Unauthorized:
      description: No sign-in, or one that has ended
      headers:
        WWW-Authenticate:
          description: How to sign in
          schema:
            type: string
      content:
        application/problem+json:
          schema:
            $ref: '#/components/schemas/Problem'
    NotFound:
      description: No note has the provided id
      content:
        application/problem+json:
          schema:
            $ref: '#/components/schemas/Problem'

  headers:
    RateLimitRemaining:
      description: Requests left in this minute
      schema:
        type: integer

  examples:
    notePage:
      summary: A first page
      value:
        items: []
        nextCursor: null

  links:
    readNote:
      operationId: readNote
      description: The note just created
      parameters:
        noteId: $response.body#/id

  callbacks:
    noteCreated:
      '{$request.body#/callbackUrl}':
        post:
          summary: The note was created
          responses:
            '204':
              description: Taken

  pathItems:
    me:
      get:
        tags: [account]
        summary: Read the signed-in person
        operationId: readMe
        responses:
          '200':
            description: The signed-in person
          '401':
            $ref: '#/components/responses/Unauthorized'

  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      description: A token from the sign-in
    oauth2:
      type: oauth2
      flows:
        authorizationCode:
          authorizationUrl: https://auth.openheaders.io/authorize
          tokenUrl: https://auth.openheaders.io/token
          scopes:
            notes:read: Read notes
            notes:write: Create and change notes
`;
