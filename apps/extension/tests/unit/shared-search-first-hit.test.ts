/**
 * The shared search engine, for a LIST of documents — what the
 * workbench's request Overview needs beside what the panel's results
 * view does. Pins:
 *   - a first-hit search answers with each matching doc once, at the
 *     first place it says the query, in scan order, however often the
 *     query occurs;
 *   - a hit's text is its line, windowed, with where the match is in it;
 *   - the worker scans in the order the client lists its docs, and
 *     follows a change of that order without the text being sent again;
 *   - a doc versioned by its text is not re-sent when its entity is
 *     re-made with the same text;
 *   - a chunked client ships about a chunk of text a message and sends
 *     the search after the last one.
 */

import {
  createInlineTransport,
  createSearchHandler,
  DEFAULT_TEXT_MATCH_CONFIG,
  type MainToWorker,
  runFirstHitSearch,
  SearchClient,
  type SearchDocCore,
  type SearchDocInput,
  type SearchFirstHit,
  type SearchTransport,
  type WorkerToMain,
} from '@openheaders/ui/shared/search';
import { describe, expect, it } from 'vitest';

interface ListDoc extends SearchDocCore {
  source: 'request';
}

function doc(id: string, sections: Record<string, string>): ListDoc {
  return {
    docId: id,
    source: 'request',
    sections: Object.entries(sections).map(([name, text]) => ({ name, text })),
  };
}

/** A doc's input, versioned by what it says — a fresh array of the same texts each call. */
function input(d: ListDoc): SearchDocInput<ListDoc> {
  return {
    docId: d.docId,
    source: 'request',
    version: d.sections.flatMap((section) => [section.name, section.text]),
    build: () => d,
  };
}

async function firstHits(docs: readonly ListDoc[], query: string): Promise<SearchFirstHit[]> {
  const hits: SearchFirstHit[] = [];
  await runFirstHitSearch(docs, query, DEFAULT_TEXT_MATCH_CONFIG, new AbortController().signal, {
    onHits: (slice) => hits.push(...slice),
    onDone: () => {},
  });
  return hits;
}

function recordingTransport(): SearchTransport<ListDoc> & { sent: MainToWorker<ListDoc>[] } {
  const sent: MainToWorker<ListDoc>[] = [];
  return { sent, send: (msg) => sent.push(msg), onMessage: () => () => {} };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

describe('runFirstHitSearch', () => {
  it('answers with each matching doc once, at the first place it says the query, in scan order', async () => {
    const docs = [
      doc('a', { headers: 'Accept: application/json\nX-Tenant: {{tenantId}}', body: '{ "tenant": 1, "tenant2": 2 }' }),
      doc('b', { body: 'nothing to see' }),
      doc('c', { docs: '', body: '{\n  "name": "x",\n  "tenantId": "{{tenantId}}"\n}' }),
    ];
    const hits = await firstHits(docs, 'tenant');
    expect(hits.map((hit) => [hit.docId, hit.section])).toEqual([
      ['a', 'headers'],
      ['c', 'body'],
    ]);
  });

  it('gives the matched line, where the match is in it, and whether the line began before it', async () => {
    const [hit] = await firstHits([doc('a', { body: '{\n  "tenantId": "{{tenantId}}"\n}' })], 'TENANT');
    expect(hit.text).toBe('  "tenantId": "{{tenantId}}"');
    expect(hit.text.slice(hit.at, hit.at + hit.length)).toBe('tenant');
    expect(hit.cut).toBe(false);

    const long = `${'x'.repeat(5_000)}needle${'y'.repeat(5_000)}`;
    const [windowed] = await firstHits([doc('b', { body: long })], 'needle');
    expect(windowed.text.length).toBeLessThanOrEqual(160);
    expect(windowed.text.slice(windowed.at, windowed.at + windowed.length)).toBe('needle');
    expect(windowed.cut).toBe(true);
  });

  it('costs a query every doc answers no more than one nothing answers', async () => {
    const body = 'e'.repeat(200_000);
    const docs = Array.from({ length: 200 }, (_, i) => doc(`d${i}`, { body }));
    const started = performance.now();
    const hits = await firstHits(docs, 'e');
    expect(hits).toHaveLength(200);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('stops within a slice once aborted, and says nothing more', async () => {
    const docs = Array.from({ length: 400 }, (_, i) => doc(`d${i}`, { body: 'x'.repeat(200_000) }));
    const ctrl = new AbortController();
    let done = false;
    const run = runFirstHitSearch(docs, 'missing', DEFAULT_TEXT_MATCH_CONFIG, ctrl.signal, {
      onHits: () => {},
      onDone: () => {
        done = true;
      },
    });
    ctrl.abort();
    await run;
    expect(done).toBe(false);
  });
});

describe('createSearchHandler — a list', () => {
  function collect() {
    const posted: WorkerToMain<ListDoc>[] = [];
    const handler = createSearchHandler<ListDoc>({ post: (msg) => posted.push(msg) });
    const search = async (sessionId: number, query: string): Promise<string[]> => {
      handler.handle({
        type: 'search',
        sessionId,
        query,
        config: DEFAULT_TEXT_MATCH_CONFIG,
        sources: ['request'],
        firstHitOnly: true,
      });
      await settle();
      return posted.flatMap((msg) =>
        msg.type === 'hits' && msg.sessionId === sessionId ? msg.hits.map((hit) => hit.docId) : [],
      );
    };
    return { posted, handler, search };
  }

  it('posts the hits of a first-hit search and one done, under the session', async () => {
    const { posted, handler, search } = collect();
    handler.handle({
      type: 'sync',
      upserts: [doc('a', { body: 'needle' }), doc('b', { body: 'hay' })],
      removedIds: [],
    });
    expect(await search(7, 'needle')).toEqual(['a']);
    const done = posted.filter((msg) => msg.type === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].sessionId).toBe(7);
    expect(done[0].type === 'done' && done[0].progress.matchedFileCount).toBe(1);
    expect(posted.some((msg) => msg.type === 'group')).toBe(false);
  });

  it('scans in the order the docs were synced, and in a new order once one is sent', async () => {
    const { handler, search } = collect();
    const docs = ['a', 'b', 'c'].map((id) => doc(id, { body: 'needle' }));
    handler.handle({ type: 'sync', upserts: docs, removedIds: [] });
    expect(await search(1, 'needle')).toEqual(['a', 'b', 'c']);

    handler.handle({
      type: 'sync',
      upserts: [doc('d', { body: 'needle' })],
      removedIds: [],
      order: ['d', 'c', 'a', 'b'],
    });
    expect(await search(2, 'needle')).toEqual(['d', 'c', 'a', 'b']);
  });
});

describe('SearchClient — a list', () => {
  const submission = (docs: readonly ListDoc[], query = 'needle') => ({
    docs: docs.map(input),
    coveredSources: ['request' as const],
    query,
    config: DEFAULT_TEXT_MATCH_CONFIG,
    sources: ['request' as const],
  });
  const quiet = { onHits: () => {}, onDone: () => {} };
  const syncs = (sent: MainToWorker<ListDoc>[]) =>
    sent.filter((msg): msg is Extract<MainToWorker<ListDoc>, { type: 'sync' }> => msg.type === 'sync');

  it('runs a first-hit search end to end', async () => {
    const client = new SearchClient<ListDoc>(createInlineTransport<ListDoc>(), { ordered: true });
    const found: string[] = [];
    let matched: number | undefined;
    client.submitFirstHit(submission([doc('a', { body: 'a needle' }), doc('b', { body: 'hay' })]), {
      onHits: (hits) => found.push(...hits.map((hit) => hit.docId)),
      onDone: (progress) => {
        matched = progress.matchedFileCount;
      },
    });
    await settle();
    expect(found).toEqual(['a']);
    expect(matched).toBe(1);
  });

  it('does not re-send a doc whose entity was re-made with the same text, and sends the one that changed', () => {
    const transport = recordingTransport();
    const client = new SearchClient<ListDoc>(transport);
    client.submitFirstHit(submission([doc('a', { body: 'one' }), doc('b', { body: 'two' })]), quiet);
    // Every doc and every version array is a new object; only b says something else.
    client.submitFirstHit(submission([doc('a', { body: 'one' }), doc('b', { body: 'two, edited' })]), quiet);

    const sent = syncs(transport.sent);
    expect(sent).toHaveLength(2);
    expect(sent[0].upserts.map((d) => d.docId)).toEqual(['a', 'b']);
    expect(sent[1].upserts.map((d) => d.docId)).toEqual(['b']);
  });

  it('sends the scan order with the first sync and again only when it changes — never the text with it', () => {
    const transport = recordingTransport();
    const client = new SearchClient<ListDoc>(transport, { ordered: true });
    const a = doc('a', { body: 'one' });
    const b = doc('b', { body: 'two' });
    client.submitFirstHit(submission([a, b]), quiet);
    client.submitFirstHit(submission([a, b]), quiet);
    client.submitFirstHit(submission([b, a]), quiet);

    const sent = syncs(transport.sent);
    expect(sent).toHaveLength(2);
    expect(sent[0].order).toEqual(['a', 'b']);
    expect(sent[1]).toEqual({ type: 'sync', upserts: [], removedIds: [], order: ['b', 'a'] });
  });

  it('a chunked client ships about a chunk of text a message, the search after the last', async () => {
    const transport = recordingTransport();
    const client = new SearchClient<ListDoc>(transport, { chunkChars: 1_000, ordered: true });
    const docs = Array.from({ length: 10 }, (_, i) => doc(`d${i}`, { body: `${i}`.repeat(400) }));
    client.submitFirstHit(submission(docs), quiet);
    expect(transport.sent.some((msg) => msg.type === 'search')).toBe(false);
    await settle();

    const sent = syncs(transport.sent);
    expect(sent.length).toBeGreaterThan(2);
    expect(sent.flatMap((msg) => msg.upserts.map((d) => d.docId))).toEqual(docs.map((d) => d.docId));
    for (const msg of sent) expect(msg.upserts.length).toBeLessThanOrEqual(3);
    expect(sent[sent.length - 1].order).toEqual(docs.map((d) => d.docId));
    expect(transport.sent[transport.sent.length - 1].type).toBe('search');
  });

  it('a chunked submit aborted on the way sends no search, and the next one sends only what is left', async () => {
    const transport = recordingTransport();
    const client = new SearchClient<ListDoc>(transport, { chunkChars: 1_000 });
    const docs = Array.from({ length: 10 }, (_, i) => doc(`d${i}`, { body: `${i}`.repeat(400) }));
    const first = client.submitFirstHit(submission(docs), quiet);
    first.abort();
    await settle();
    expect(transport.sent.some((msg) => msg.type === 'search')).toBe(false);
    const shippedFirst = syncs(transport.sent).flatMap((msg) => msg.upserts.map((d) => d.docId));

    client.submitFirstHit(submission(docs), quiet);
    await settle();
    const shipped = syncs(transport.sent).flatMap((msg) => msg.upserts.map((d) => d.docId));
    expect(shippedFirst.length).toBeLessThan(docs.length);
    expect(shipped).toEqual(docs.map((d) => d.docId));
    expect(transport.sent.filter((msg) => msg.type === 'search')).toHaveLength(1);
  });
});
