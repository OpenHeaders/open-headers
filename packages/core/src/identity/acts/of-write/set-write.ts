import type {
  AddToSetMutation,
  MoveBeforeMutation,
  MutationBody,
  RemoveFromSetMutation,
} from '../../../sync/envelope/types';

export type SetWrite = AddToSetMutation | RemoveFromSetMutation | MoveBeforeMutation;

/** A write to a set's membership or order: an add, a remove, a move. */
export function isSetWrite(body: MutationBody): body is SetWrite {
  return body.kind === 'addToSet' || body.kind === 'removeFromSet' || body.kind === 'moveBefore';
}
