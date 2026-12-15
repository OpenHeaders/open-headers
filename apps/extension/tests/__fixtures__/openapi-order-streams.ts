/**
 * An Orders API whose bodies are sequences of items, every way an
 * OpenAPI 3.2 document has a content type say one: each item's schema
 * alone, by a reference (`text/event-stream`, `application/jsonl`) and
 * in place (`application/x-ndjson`); the whole body's beside each
 * item's (`application/json-seq`); and each item's with no type of its
 * own (`application/geo+json-seq`). A request sends such a body too.
 */
export const ORDER_STREAMS_32 = `openapi: 3.2.0
info:
  title: Order streams
  version: 1.0.0
paths:
  /orders/stream:
    get:
      summary: Follow orders as they are placed
      operationId: followOrders
      responses:
        '200':
          description: Each order as it is placed
          content:
            text/event-stream:
              itemSchema:
                $ref: '#/components/schemas/OrderEvent'
            application/jsonl:
              itemSchema:
                $ref: '#/components/schemas/Order'
              examples:
                twoOrders:
                  summary: Two orders
                  serializedValue: |
                    {"id": "o-1", "total": 12.5}
                    {"id": "o-2", "total": 40}
            application/x-ndjson:
              itemSchema:
                type: object
                properties:
                  level:
                    type: integer
                  message:
                    type: string
            application/json-seq:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Order'
              itemSchema:
                $ref: '#/components/schemas/Order'
            application/geo+json-seq:
              itemSchema:
                oneOf:
                  - $ref: '#/components/schemas/Order'
                  - $ref: '#/components/schemas/OrderEvent'
  /orders/import:
    post:
      summary: Import orders, one a line
      operationId: importOrders
      requestBody:
        required: true
        content:
          application/jsonl:
            itemSchema:
              $ref: '#/components/schemas/Order'
            examples:
              two:
                serializedValue: |
                  {"id": "o-1", "total": 12.5}
                  {"id": "o-2", "total": 40}
      responses:
        '202':
          description: Accepted
components:
  schemas:
    Order:
      type: object
      required: [id]
      properties:
        id:
          type: string
        total:
          type: number
    OrderEvent:
      type: object
      required: [data]
      properties:
        event:
          type: string
        data:
          type: string
`;

/** The same document as a 3.1 text writes its version: its content types then say their whole body's schema alone. */
export const ORDER_STREAMS_31 = ORDER_STREAMS_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
