/**
 * An Orders API that says what an OpenAPI 3.2 document has its security
 * schemes say more: a scheme of OAuth 2.0 that offers the device flow
 * and says where its authorization server's metadata is read
 * (`device`), a scheme that is no longer to be used (`legacy`), and one
 * that says neither (`client`). The document accepts the deprecated
 * scheme first and the device flow second; `/orders` post asks for the
 * device flow alone. Beside them, the parts whose fields a 3.2 text
 * offers more: a server that goes by a name and one that goes by none,
 * a tag under another and one that stands alone, a parameter carried in
 * a cookie, one that is the whole query string and says no content type
 * yet (`Filter`), a reusable response, and two reusable examples.
 */
export const ORDER_SIGN_IN_32 = `openapi: 3.2.0
info:
  title: Order sign-in
  version: 1.0.0
servers:
  - url: https://api.openheaders.io
    name: production
  - url: https://staging.openheaders.io
tags:
  - name: orders
  - name: returns
    parent: orders
  - name: beta
security:
  - legacy: []
  - device: ['orders:read']
paths:
  /orders:
    get:
      summary: List orders
      operationId: listOrders
      tags: [orders]
      parameters:
        - name: session
          in: cookie
          schema:
            type: string
        - $ref: '#/components/parameters/Filter'
      responses:
        '200':
          $ref: '#/components/responses/Orders'
    post:
      summary: Place an order
      operationId: placeOrder
      security:
        - device: ['orders:write']
      responses:
        '201':
          description: Placed
components:
  parameters:
    Filter:
      name: filter
      in: querystring
    Limit:
      name: limit
      in: query
      schema:
        type: integer
  responses:
    Orders:
      description: The orders
  examples:
    OneOrder:
      summary: One order
    SentOrder:
      serializedValue: '{"id":"o-1"}'
  securitySchemes:
    device:
      type: oauth2
      oauth2MetadataUrl: https://auth.openheaders.io/.well-known/oauth-authorization-server
      flows:
        deviceAuthorization:
          deviceAuthorizationUrl: https://auth.openheaders.io/device
          tokenUrl: https://auth.openheaders.io/token
          scopes:
            'orders:read': Read orders
            'orders:write': Place orders
    legacy:
      type: http
      scheme: basic
      deprecated: true
    client:
      type: oauth2
      flows:
        clientCredentials:
          tokenUrl: https://auth.openheaders.io/token
          scopes:
            'orders:read': Read orders
`;

/** The same document as a 3.1 text writes its version: its schemes and its parts say none of it. */
export const ORDER_SIGN_IN_31 = ORDER_SIGN_IN_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
