/**
 * A Shop API whose tags stand under one another, as an OpenAPI 3.2
 * document writes them: Store holds Plants and Care guides, Plants
 * holds Photos; `beta` is a badge and `partner` an audience, which list
 * no operations; `warehouse` is a tag an operation names that the
 * document lists none by. Two of its three servers say a name.
 */
export const SHOP_32 = `openapi: 3.2.0
info:
  title: Shop API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io
    name: prod
    description: Production
  - url: https://staging.openheaders.io
    name: staging
  - url: http://localhost:8088
tags:
  - name: store
    summary: Store
    description: Everything the shop sells
    kind: nav
  - name: plants
    summary: Plants
    parent: store
    kind: nav
  - name: photos
    summary: Photos
    parent: plants
  - name: care-guides
    summary: Care guides
    parent: store
    kind: nav
  - name: orders
    summary: Orders
  - name: beta
    summary: Beta
    kind: badge
  - name: partner
    kind: audience
paths:
  /plants:
    get:
      summary: List plants
      tags: [plants, beta]
      responses:
        '200':
          description: OK
    post:
      summary: Add a plant
      tags: [plants, partner]
      responses:
        '201':
          description: Created
  /plants/{id}/photos:
    get:
      summary: List a plant's photos
      tags: [photos]
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        '200':
          description: OK
  /guides:
    get:
      summary: List care guides
      tags: [care-guides]
      responses:
        '200':
          description: OK
  /flags:
    get:
      summary: List flags
      tags: [beta]
      responses:
        '200':
          description: OK
  /ping:
    get:
      summary: Ping
      responses:
        '200':
          description: OK
  /stock:
    get:
      summary: Stock
      tags: [warehouse]
      responses:
        '200':
          description: OK
`;

/** The same document as a 3.1 text writes its version: its tags then say no parent, no kind and no summary. */
export const SHOP_31 = SHOP_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');
