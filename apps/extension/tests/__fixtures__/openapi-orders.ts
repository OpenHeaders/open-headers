/**
 * An Orders API whose examples say their value every way an OpenAPI 3.2
 * document has one say it: as data alone (`small`), as data and as a
 * call carries it (`asSent`, a parameter's `yes` and `no`, the reusable
 * `BigOrder`), as it is carried alone (`twoRows`, over two lines), and
 * the older way, under `value` (`old`). `shared` names the reusable one.
 */
export const ORDERS_32 = `openapi: 3.2.0
info:
  title: Orders API
  version: 1.0.0
paths:
  /orders:
    get:
      summary: List orders
      operationId: listOrders
      parameters:
        - name: paid
          in: query
          schema:
            type: boolean
          examples:
            'yes':
              dataValue: true
              serializedValue: paid=true
            'no':
              dataValue: false
              serializedValue: paid=false
      responses:
        '200':
          description: OK
          content:
            text/csv:
              schema:
                type: string
              examples:
                twoRows:
                  summary: Two orders
                  serializedValue: |
                    id,total
                    o-1,12.5
                    o-2,40
    post:
      summary: Place an order
      operationId: placeOrder
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Order'
            examples:
              small:
                summary: A small order
                dataValue:
                  id: o-1
                  total: 12.5
              asSent:
                dataValue:
                  id: o-2
                  total: 40
                serializedValue: '{"id":"o-2","total":40}'
              old:
                value:
                  id: o-3
                  total: 1
              shared:
                $ref: '#/components/examples/BigOrder'
      responses:
        '201':
          description: Created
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
  examples:
    BigOrder:
      summary: A big order
      dataValue:
        id: o-9
        total: 900
      serializedValue: '{"id":"o-9","total":900}'
`;

/** The same document as a 3.1 text writes its version: its examples then say their value under \`value\` alone. */
export const ORDERS_31 = ORDERS_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
