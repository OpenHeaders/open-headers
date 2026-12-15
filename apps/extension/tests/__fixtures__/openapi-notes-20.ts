/**
 * A Notes API written as an OpenAPI 2.0 text, holding every thing such
 * a text says its own way: where it is served in parts, with two
 * schemes; content types listed beside a body; a body and a form among
 * the parameters; a parameter's own type; a response's own schema,
 * headers and examples; and its reusable parts in four sections of its
 * root — schemas, a parameter, a response and four security schemes,
 * each scheme saying its one flow of itself.
 */
export const NOTES_20 = `swagger: '2.0'
info:
  title: Notes API
  version: 1.0.0
  description: A notes service, written as an OpenAPI 2.0 text.
host: api.openheaders.io
basePath: /v1
schemes:
  - https
  - http
consumes:
  - application/json
produces:
  - application/json
tags:
  - name: notes
    description: All of notes
  - name: files
    description: A note's files
security:
  - oauth: [read]
paths:
  /notes:
    get:
      summary: List notes
      operationId: listNotes
      tags: [notes]
      produces:
        - application/json
        - application/xml
      parameters:
        - name: label
          in: query
          description: Labels a note carries
          type: array
          items:
            type: string
          collectionFormat: multi
        - name: limit
          in: query
          type: integer
          format: int32
          default: 20
          maximum: 100
        - $ref: '#/parameters/traceId'
      responses:
        '200':
          description: The notes
          schema:
            type: array
            items:
              $ref: '#/definitions/Note'
          headers:
            X-Total:
              type: integer
              description: How many notes there are
          examples:
            application/json:
              - id: n1
                text: milk
        default:
          $ref: '#/responses/Failure'
    post:
      summary: Write a note
      operationId: writeNote
      tags: [notes]
      consumes:
        - application/json
        - application/xml
      parameters:
        - name: note
          in: body
          required: true
          description: The note to write
          schema:
            $ref: '#/definitions/NewNote'
      responses:
        '201':
          description: Written
          schema:
            $ref: '#/definitions/Note'
      security:
        - oauth: [write]
        - key: []
  /notes/{id}:
    parameters:
      - name: id
        in: path
        required: true
        type: string
    get:
      summary: Read a note
      tags: [notes]
      deprecated: true
      security: []
      responses:
        '200':
          description: The note
          schema:
            $ref: '#/definitions/Note'
    delete:
      summary: Remove a note
      tags: [notes]
      security:
        - basic: []
      responses:
        '204':
          description: Removed
  /notes/{id}/file:
    post:
      summary: Attach a file
      tags: [files]
      schemes: [https]
      consumes:
        - multipart/form-data
      parameters:
        - name: id
          in: path
          required: true
          type: string
        - name: title
          in: formData
          type: string
        - name: file
          in: formData
          required: true
          type: file
      responses:
        '200':
          description: The file as stored
          schema:
            type: file
  /login:
    post:
      summary: Sign in with a form
      consumes:
        - application/x-www-form-urlencoded
      parameters:
        - name: user
          in: formData
          required: true
          type: string
        - name: password
          in: formData
          required: true
          type: string
          format: password
      responses:
        '200':
          description: Signed in
definitions:
  Note:
    type: object
    required: [id, kind]
    discriminator: kind
    properties:
      id:
        type: string
        readOnly: true
      kind:
        type: string
      text:
        type: string
        example: milk
  NewNote:
    type: object
    properties:
      text:
        type: string
  Failure:
    type: object
    properties:
      message:
        type: string
parameters:
  traceId:
    name: X-Trace-Id
    in: header
    type: string
responses:
  Failure:
    description: What went wrong
    schema:
      $ref: '#/definitions/Failure'
securityDefinitions:
  basic:
    type: basic
  key:
    type: apiKey
    name: X-Api-Key
    in: header
  oauth:
    type: oauth2
    flow: accessCode
    authorizationUrl: https://auth.openheaders.io/authorize
    tokenUrl: https://auth.openheaders.io/token
    scopes:
      read: Read notes
      write: Write notes
  oauthImplicit:
    type: oauth2
    flow: implicit
    authorizationUrl: https://auth.openheaders.io/authorize
    scopes:
      read: Read notes
`;
