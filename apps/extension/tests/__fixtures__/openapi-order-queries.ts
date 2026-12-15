/**
 * An Orders API whose calls say their whole query string, every way an
 * OpenAPI 3.2 document has a parameter be one: written in place as a
 * form, with a name and its content type's example, beside a header
 * (`/orders` get); shared by a path item through a reference, in
 * another content type, beside an operation's named query parameter
 * (`/orders/search` get); and written by an operation over the one its
 * path item shares, with no name and an example of its own
 * (`/orders/search` post).
 */
export const ORDER_QUERIES_32 = `openapi: 3.2.0
info:
  title: Order queries
  version: 1.0.0
paths:
  /orders:
    get:
      summary: Find orders
      operationId: findOrders
      parameters:
        - name: X-Trace
          in: header
          schema:
            type: string
        - name: filter
          in: querystring
          description: Which orders to find
          required: true
          content:
            application/x-www-form-urlencoded:
              schema:
                type: object
                properties:
                  status:
                    type: string
                  since:
                    type: string
              examples:
                paidToday:
                  dataValue:
                    status: paid
                    since: '2026-12-14'
                  serializedValue: status=paid&since=2026-12-14
      responses:
        '200':
          description: OK
  /orders/search:
    parameters:
      - $ref: '#/components/parameters/Raw'
    get:
      summary: Search orders
      operationId: searchOrders
      parameters:
        - name: q
          in: query
          schema:
            type: string
      responses:
        '200':
          description: OK
    post:
      summary: Search orders by level
      operationId: searchByLevel
      parameters:
        - in: querystring
          content:
            application/x-www-form-urlencoded:
              schema:
                type: object
                properties:
                  level:
                    type: integer
          examples:
            loud:
              dataValue:
                level: 3
              serializedValue: level=3
      responses:
        '200':
          description: OK
components:
  parameters:
    Raw:
      name: raw
      in: querystring
      deprecated: true
      content:
        application/json:
          schema:
            type: object
`;

/** The same document as a 3.1 text writes its version: its parameters are then each a name and its value. */
export const ORDER_QUERIES_31 = ORDER_QUERIES_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
