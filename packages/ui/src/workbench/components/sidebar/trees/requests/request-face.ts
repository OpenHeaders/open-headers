/**
 * The face of a row of the API Requests tree: each kind of row has its
 * own (`request-container-face`, `request-leaf-face`,
 * `request-example-face`); this names which.
 */

import type { TreeNode } from '../../types';
import { requestContainerFace, requestEmptyFace } from './request-container-face';
import { requestExampleFace } from './request-example-face';
import { graphqlRequestFace, httpRequestFace, sessionRequestFace } from './request-leaf-face';
import type { RequestsRow } from './request-rows';
import type { RequestsFaceContext } from './requests-context';

export function requestsFace(row: RequestsRow, ctx: RequestsFaceContext): TreeNode | null {
  const facts = row.of;
  switch (facts.type) {
    case 'collection':
    case 'folder':
      return requestContainerFace(row, facts, ctx);
    case 'empty':
      return requestEmptyFace(row, ctx);
    case 'request':
      return httpRequestFace(row, facts, ctx);
    case 'graphql-request':
      return graphqlRequestFace(row, facts, ctx);
    case 'example':
      return requestExampleFace(row, facts, ctx);
    default:
      return sessionRequestFace(row, facts, ctx);
  }
}
