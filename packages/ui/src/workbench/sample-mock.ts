/**
 * The sample collection's mock — the routes that answer its requests
 * (`sample-collection.ts`) once the mock is started: the sign-in, a list
 * of notes that takes the list, the create and the read, and the first
 * GraphQL query.
 *
 * The sign-in and the query each hold an answer with a "When" and one
 * for every other call, so the two show how an answer is picked. The
 * list asks no token and reads no query value: it returns every note it
 * holds, and a note made through it gets the next number as its id.
 *
 * Answer names come through `t`; paths, statuses and bodies are data.
 */

import type { FixedMockAnswer, MockRoute, MockWhenRow } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

/** The token the sign-in answers with — a sample value, no secret. */
export const SAMPLE_ACCESS_TOKEN = 'notes-sample-access-token';
/** The operation of the GraphQL query the mock answers, as its document names it. */
export const SAMPLE_ANSWERED_OPERATION = 'ViewerNotes';

const json = (value: unknown): string => JSON.stringify(value, null, 2);

const NOTES = [
  {
    id: 'note_1',
    title: 'Release checklist',
    body: 'Tag the build, then publish.',
    tags: ['release'],
    createdAt: '2026-01-12T09:30:00Z',
  },
  { id: 'note_2', title: 'Changelog draft', tags: ['release'], createdAt: '2026-01-13T14:05:00Z' },
];

function answer(name: string, when: MockWhenRow[], status: number, body: unknown): FixedMockAnswer {
  return {
    uid: generateUid(),
    name,
    when,
    status,
    headers: [{ uid: generateUid(), key: 'Content-Type', value: 'application/json' }],
    body: json(body),
  };
}

/** The routes of the sample's mock, in the order its tab lists them. */
export function buildSampleMockRoutes(t: Translate): MockRoute[] {
  return [
    {
      uid: generateUid(),
      kind: 'answers',
      method: 'POST',
      path: '/auth/token',
      answers: [
        answer(
          t('shared.sampleCollection.mock.answer.token'),
          [{ kind: 'exists', uid: generateUid(), of: 'body.apiKey' }],
          200,
          { accessToken: SAMPLE_ACCESS_TOKEN, expiresIn: 3600 },
        ),
        answer(t('shared.sampleCollection.mock.answer.noApiKey'), [], 401, { message: 'The API key is not valid.' }),
      ],
    },
    { uid: generateUid(), kind: 'list', path: '/notes', seedRows: json(NOTES) },
    {
      uid: generateUid(),
      kind: 'answers',
      method: 'POST',
      path: '/graphql',
      answers: [
        answer(
          t('shared.sampleCollection.mock.answer.viewerNotes'),
          [{ kind: 'matches', uid: generateUid(), of: 'body.query', pattern: `\\b${SAMPLE_ANSWERED_OPERATION}\\b` }],
          200,
          {
            data: {
              viewer: {
                id: 'user_1',
                name: 'John Doe',
                notes: NOTES.map(({ id, title, tags, createdAt }) => ({ id, title, tags, createdAt })),
              },
            },
          },
        ),
        answer(t('shared.sampleCollection.mock.answer.otherOperation'), [], 200, {
          errors: [{ message: `This mock answers the ${SAMPLE_ANSWERED_OPERATION} query only.` }],
        }),
      ],
    },
  ];
}
