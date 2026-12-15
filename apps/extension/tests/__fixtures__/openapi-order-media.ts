/**
 * An Orders API that keeps its content types as reusable parts, every
 * way an OpenAPI 3.2 document names one: under a response, beside a
 * second that is a sequence (`/orders` get); under a parameter carried
 * by its name (`/orders` get); under a request body, beside one written
 * in place (`/orders` put); under a parameter that is the whole query
 * string, and under a response by a reference that leads to none
 * (`/orders/find` get); under a reusable response; and as a reusable
 * content type that stands for another (`Kept`).
 */
export const ORDER_MEDIA_32 = `openapi: 3.2.0
info:
  title: Order media
  version: 1.0.0
paths:
  /orders:
    get:
      summary: List orders
      operationId: listOrders
      parameters:
        - name: like
          in: query
          content:
            application/json:
              $ref: '#/components/mediaTypes/OneOrder'
      responses:
        '200':
          description: OK
          content:
            application/json:
              $ref: '#/components/mediaTypes/OrderList'
            application/jsonl:
              $ref: '#/components/mediaTypes/OrderLines'
    put:
      summary: Replace an order
      operationId: replaceOrder
      requestBody:
        content:
          application/json:
            $ref: '#/components/mediaTypes/OneOrder'
          text/plain:
            schema:
              type: string
      responses:
        '204':
          description: Replaced
  /orders/find:
    get:
      summary: Find orders
      operationId: findOrders
      parameters:
        - name: by
          in: querystring
          content:
            application/x-www-form-urlencoded:
              $ref: '#/components/mediaTypes/Filter'
      responses:
        '200':
          description: OK
          content:
            application/json:
              $ref: '#/components/mediaTypes/Gone'
components:
  schemas:
    Order:
      type: object
      properties:
        id:
          type: string
  responses:
    Listed:
      description: The orders
      content:
        application/json:
          $ref: '#/components/mediaTypes/OrderList'
  mediaTypes:
    OrderList:
      schema:
        type: array
        items:
          $ref: '#/components/schemas/Order'
      examples:
        two:
          dataValue:
            - id: o-1
            - id: o-2
    OneOrder:
      schema:
        $ref: '#/components/schemas/Order'
    OrderLines:
      itemSchema:
        $ref: '#/components/schemas/Order'
    Filter:
      schema:
        type: object
        properties:
          status:
            type: string
    Kept:
      $ref: '#/components/mediaTypes/OneOrder'
`;

/** The same document as a 3.1 text writes its version: it keeps no content type as a reusable part. */
export const ORDER_MEDIA_31 = ORDER_MEDIA_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
