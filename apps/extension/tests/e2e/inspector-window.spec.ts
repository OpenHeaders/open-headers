/**
 * The Inspect window — the panel in a window of its own, held on one tab.
 *
 * The spec sends the ask the popup's "Inspect this tab" button sends
 * (`openInspectorWindow`) from an extension page, for two tabs of a site
 * it serves itself:
 *
 *   1. The ask opens one window on the first tab: the background holds
 *      that tab, the window names it in the line above its toolbar and in
 *      its title, and lists a request the tab makes.
 *   2. The ask for the second tab moves that window there without loading
 *      its page again: no second window, the same document, its address
 *      and the hold on the second tab, no row of the first tab left; a
 *      request the second tab makes is listed, one the first tab makes
 *      is not.
 *   3. The ask for the first tab again moves it back the same way.
 *   4. Following the tab in front is the window's own choice — off in a
 *      new window of a person who last turned it off, as here; the default
 *      is `inspector-window-follow-choice.spec.ts`'s: the switch on its
 *      page turns it on, another
 *      extension page and a panel address typed by hand — which shows no
 *      such switch — do not, and a move to another tab keeps it as chosen.
 *   5. With following on the window moves, in place, to a web page that
 *      comes in front; it stays on its tab, and says so, while a page the
 *      browser will not let it enter is in front; when its tab closes it
 *      stays open on no tab, says so and waits, and takes the next web page
 *      that comes in front.
 *   6. With following on, a tab the window comes back to shows the list
 *      it left and the requests the tab made meanwhile. A new turn-on of
 *      following starts every tab over but the one the window is on.
 *   7. With Debug mode on, the tab a following window holds is debugged
 *      under one ask that moves with it, and the window says so: the tab
 *      it leaves is let go, and with following turned off the tab it is
 *      left on stays debugged under that ask.
 *   8. While its page says it holds an unsaved edit — a word taken only
 *      from the window's own page, sent here as the page sends it — the
 *      window stays on its tab and says why: a web page that comes in front
 *      does not take it, nor does the ask for another tab. Once the edit is
 *      saved it goes to the tab in front.
 *   9. The Follow switch's label opens a card that says how following
 *      stands and draws the browser from what is there: every browser
 *      window but the Inspect window, the one last in front marked, the tab
 *      the window is on ringed with its site's icon; it is gone again when
 *      the pointer leaves.
 *  10. Debug mode's card, opened from the window's footer, draws the same
 *      browser in place of a list: the debugged tab is ringed as attached,
 *      the window's own tab is not pressed, and a press on another drawn
 *      tab switches the browser to it.
 *  11. A line typed in the Console and not run stays with its tab: the tab
 *      the window moves to has a line of its own, the tab it comes back to
 *      shows the line it left, and Enter runs it in that tab.
 *  12. "Reload page", offered by the empty list, loads the window's tab
 *      again: the tab's page is a new document and the list fills.
 *  13. The toolbar's first button reloads the tab too, and so does its
 *      chord (Shift with R) from anywhere but a field; the button's hint
 *      draws the chord, and so does the hint of the empty list's own button.
 *  14. The side pane and the editor open even; the divider between them
 *      moves with the pointer, pixel for pixel, and stays where it is let
 *      go.
 *  15. A request made with Debug mode off has no content and its notice
 *      offers the switch; once Debug mode is on the same request says it
 *      was made too early and offers "Reload page", its chord on hover. After
 *      the reload the notice says the page did not make it again; a
 *      request to the same path is offered as one whose query differs, and
 *      once the page makes the request itself again the notice opens that
 *      newer one, with its content.
 *  16. A JSON body opens laid out one member per line, short as it is.
 *      "Override Response", saved as the response was captured, sets the
 *      rule's body beside the request's own on Response and on Preview,
 *      under a line that says the rule applies from the next request and
 *      offers "Reload page", its chord on hover; the button under the pane now
 *      edits that rule. Once the page makes the request again the line
 *      leads to that newer one, which the rule answered.
 *  17. A request made before a reload and opened only after it says its
 *      content is no longer kept — nothing failed: the browser lets go of
 *      a page's content when the tab loads again — and leads on as the
 *      other notices do.
 *  18. Debug mode turned on again, with a rule saved that it could extend,
 *      never says the window's tab is out of scope on the way to attaching
 *      it: every text the footer shows from the press on is read.
 *  19. A listed request is made again by its page on an ask that names the
 *      row alone: a GET at once, a POST only with the person's yes and with
 *      the body it first carried — a form of text fields with its parts,
 *      a body that is not text with its bytes, and a body its request event
 *      left out (an upload with a file, a text of 100 KB) with the bytes the
 *      debugger hands back at the send — and none once the tab has loaded
 *      another page. With the debugger off a GET is made again the same
 *      way, and a POST is not: its row never held a body.
 *  20. The line over a comparison made ahead of time offers "Send again"
 *      first, filled, with "Reload page" plain beside it. A press has the
 *      page make that one request again without loading: the rule answers
 *      it, and the line leads to the newer request. The row's menu sends it
 *      again too: its "Send again" opens two options while the pointer is on
 *      it, and "Send only" is the press.
 *  21. A request that may change something asks first: "Send only" in a
 *      POST's row menu closes the menu and opens the panel's small question
 *      in its place. Cancel sends nothing; the yes has the page make it
 *      once. An upload's body is with the debugger that watched it: its
 *      item asks too. With the debugger off the upload's item is greyed and
 *      says its body was not kept, with no switch; a row made under the
 *      debugger whose record holds its body says it needs Debug mode back,
 *      and a POST's row, which never held a body, says a body needs Debug
 *      mode — each with the switch, which turns Debug mode on from the card
 *      after its own question; the card then says the request was made too
 *      early, the row whose record holds its body is offered again, and the
 *      upload stays greyed: the debugger now on the tab holds nothing of it.
 *  22. With the debugger on, under a page loaded before it came on, a
 *      request a frame inside the page made is made again by that frame,
 *      and one a dedicated worker made by that worker: each arrives as from
 *      the frame's document or the worker's script. Neither is sent once
 *      the frame has loaded another document or the worker has ended. The
 *      page's own request is offered, and once the tab has loaded another
 *      page it is greyed and says its page is gone, and is not sent twice.
 *      With the debugger off, a frame's request is made again by the frame
 *      itself — it arrives as from the frame's document — and not once the
 *      frame is gone.
 *  23. A request body its request event left out — a text of 100 KB, an
 *      upload with a file — is in the Payload section all the same: read
 *      from the debugger when the section is shown, the text laid out and
 *      the upload as its bytes. With the debugger off the section says
 *      Debug mode no longer keeps the body, with no switch; a POST made
 *      now says a body is kept only with Debug mode on, with the switch,
 *      which turns it on — the section then says the request was made too
 *      early, and the body the first debugger held stays gone.
 *      The upload read as a text is drawn as rows that fill the pane, only
 *      those in view mounted.
 *      A body that is not text, short enough for the row to keep, is drawn
 *      as its bytes too.
 *      The Response of the POST made too early says so once, and leads on
 *      with the reload alone.
 *      A Payload notice of a body nothing kept leads on too: with Debug mode
 *      on, to "Reload page", its chord on hover, and once the page has made
 *      the request again to "Open the newer request", which shows that
 *      one's body; with Debug mode off it offers nothing. Once the page has
 *      loaded again without making the request it says that, as a
 *      response's notice does, and offers no reload.
 *  24. A socket message that is not text, 200 KB of it, is drawn as a
 *      window of its rows in each way its toolbar reads it: its hex rows,
 *      its Base64 cut to the pane's columns — the last of it there once the
 *      view is scrolled to its end — and its bytes read as UTF-8; the view
 *      is as tall as its pane and scrolls itself.
 *  25. A saved Override request body draws, on the Payload of a request it
 *      has not fired on, what the Response draws for a response rule: the
 *      line that the rule applies from the next request, with "Send again"
 *      and "Reload page", over the request's own body beside the body the
 *      rule would send, and the button edits that rule. "Send again" asks
 *      first, then the page makes the request again and the server receives
 *      the rule's body; the line then leads to that request, whose
 *      comparison is the real one.
 *  26. The question "Send again" asks carries "Don't show again". Ticked
 *      and cancelled it counts for nothing; ticked with the yes it writes
 *      the setting off, and the next press has the page make the request at
 *      once, with no question. The setting turned on again brings the
 *      question back.
 *  31. "Edit and Send again", the other option of a row's "Send again",
 *      opens the request's copy in a tab of its own, drawn at the size of
 *      the request's tab, and sends nothing. Changed by hand and sent, after
 *      the question a POST asks, it arrives as changed; the details of the
 *      request the send made stand under the copy. A copy with changes not
 *      sent asks before it closes.
 *  32. A request's row of sections ends in "Send again ▾" left of "Create
 *      API request", on every section, and the General line holds neither: a
 *      press opens the same two options, on top of the section under the
 *      row. In a narrow window, where the sections' names leave the labels
 *      no room, the two buttons are their marks alone. "Send only" sends a
 *      GET at once and asks first for a POST, from the button; "Edit and Send
 *      again" opens the copy. Once the tab has loaded another page the button
 *      stays, grey, and its press opens the card that says the page is gone;
 *      the page's own document, never the page's code to send, is grey the
 *      same way. With a section folded, the menus opened from its line —
 *      "More ▾", a header section's "Copy ▾" — are drawn on top of the next
 *      section's line.
 *  33. A reference typed into a copy is filled in at the send as a Send
 *      fills one — an environment's value in the address, a workspace
 *      variable in a header, a vault entry in the body — and one nothing
 *      answers goes out as written. A send that is refused makes no request,
 *      and says why under the copy.
 *  34. A request in flight when Debug mode is turned on ends in the list
 *      with its real status once it is answered. One in flight when Debug
 *      mode is turned off does not stay pending: with no answer yet it reads
 *      "(unknown)" in Status and Time, with an answer begun it keeps its
 *      status, and both carry the mark that says Debug mode stopped
 *      watching the tab, with the sentence on the request's Headers, whose
 *      Status Code line reads "(unknown)" as the list does.
 *  35. A Response opened while its answer is still arriving shows what has
 *      arrived, as sent. Once the answer has ended it shows the whole body,
 *      pretty printed, with nothing pressed.
 *  36. Under a copy, the row of sections of the request its send made ends
 *      in "Jump to request", at its right: a press shows that request in
 *      its own tab, where the row of sections carries no such button.
 *  37. A socket that stands open with nothing listed keeps its bar, and
 *      "Send message" stands in it left of "Override message": a press
 *      unfolds the section under "Message" with the cursor in its editor.
 *      A message to the server asks first — Cancel sends nothing, the yes
 *      has the page's own socket send it, the server reads it, and it is
 *      listed as every message the page sends. One to the page asks
 *      nothing: the page hears it on its socket, the server reads nothing,
 *      and it is listed in italics as handed over from here. Once the
 *      socket has closed Send is grey and says so, with what was typed
 *      still there.
 *  38. An event stream that stands open with nothing listed keeps its
 *      bar, and "Send event" stands in it left of "Override event", over
 *      a section whose fold is the socket composer's own. An event goes
 *      to the page alone, with a type and an id over its data, and asks
 *      nothing: the page hears it on its stream as an event of that type
 *      and id, and it is listed with them in italics as handed over from
 *      here. Given neither, it is a message with no id. A stream its
 *      server sent on to another address is found at the one the page
 *      opened it at. Once the page has closed its stream Send is grey and
 *      says so, with what was written still there.
 *  39. "Clear network log" empties the list and closes the tabs of its
 *      requests alone: a request's copy stays open as it was, and its page
 *      still sends it.
 *
 * Run headless, the browser names the active tab of the window made last
 * as the one in front, so leg 5 brings its pages in front in a browser
 * window it makes after the Inspect window, and legs 6 and 7 in that one.
 */

import { createHash } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const HOLD_KEY = 'oh.inspectorWindow';

/** The site's icon: one transparent pixel. */
const SITE_ICON = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

const SITE_PAGE = `<!doctype html><html><head><title>Inspect window site</title>
<link rel="icon" type="image/png" href="/favicon.png"></head><body>
<script>
  document.title = 'Site ' + location.pathname;
  window.ohRequest = (marker) => fetch('/api/user?oh-case=' + marker).then((r) => r.json());
</script></body></html>`;

/**
 * The site's worker: it makes the request it is told the marker of — a POST where it is told a body with it — and
 * says when its answer has come.
 */
const SITE_WORKER = `self.onmessage = (told) => {
  const [marker, body] = [told.data].flat();
  const init = body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body };
  return fetch('/api/user?oh-case=' + marker, init).then((r) => r.json()).then(() => self.postMessage(marker));
};`;

declare global {
  interface Window {
    ohRequest(marker: string): Promise<unknown>;
    /** Leg 22: the page's dedicated worker. */
    ohWorker?: Worker;
    /** Leg 18: every text the footer's right side showed, by change. */
    ohFooterSeen?: string[];
    /** Leg 37: the page's socket, and what it heard on it. */
    ohSocket?: WebSocket;
    ohHeard?: Array<{ data: string; trusted: boolean }>;
    /** Leg 38: the page's event streams, and what it heard on them. */
    ohStream?: EventSource;
    ohMovedStream?: EventSource;
    ohHeardEvents?: Array<{ type: string; id: string; data: string; trusted: boolean }>;
  }
}

interface Hold {
  windowId: number;
  windowTabId: number;
  tabId: number | null;
  token: string | null;
  follow: boolean;
  followId: string | null;
  followFrom: { tabId: number; token: string } | null;
  incognito: boolean;
  unsaved: boolean;
}

/** Leg 24: the one message the site's socket sends, no text. */
const SOCKET_BYTES = Buffer.from(Array.from({ length: 200_000 }, (_, at) => (at * 31) % 251));

/** Leg 37: the text messages the site's sockets were sent, in the order they arrived. */
const saidToServer: string[] = [];
/** Leg 37: the binary messages they were sent, each as its bytes in hex. */
const bytesToServer: string[] = [];

/** The whole frames in what a socket has been sent so far, unmasked, and what is left over. */
function clientFrames(buffer: Buffer): { frames: Array<{ opcode: number; payload: Buffer }>; rest: Buffer } {
  const frames: Array<{ opcode: number; payload: Buffer }> = [];
  let at = 0;
  for (;;) {
    if (buffer.length - at < 2) break;
    const opcode = buffer[at]! & 0x0f;
    const masked = (buffer[at + 1]! & 0x80) !== 0;
    let length = buffer[at + 1]! & 0x7f;
    let head = 2;
    if (length === 126) {
      if (buffer.length - at < 4) break;
      length = buffer.readUInt16BE(at + 2);
      head = 4;
    } else if (length === 127) {
      if (buffer.length - at < 10) break;
      length = Number(buffer.readBigUInt64BE(at + 2));
      head = 10;
    }
    const keyAt = at + head;
    const dataAt = keyAt + (masked ? 4 : 0);
    if (buffer.length < dataAt + length) break;
    const payload = Buffer.from(buffer.subarray(dataAt, dataAt + length));
    if (masked) for (let i = 0; i < payload.length; i++) payload[i] = payload[i]! ^ buffer[keyAt + (i % 4)]!;
    frames.push({ opcode, payload });
    at = dataAt + length;
  }
  return { frames, rest: buffer.subarray(at) };
}

let server: http.Server;
let origin: string;
/** The sockets the site's pages opened, left open until the end. */
const sockets: Array<{ destroy(): void }> = [];
/** What each request to the API carried, a byte a character, by its marker, in the order they arrived. */
const carried = new Map<string, string[]>();
/** How each request to the API arrived, by its marker: its method, its `x-edit` header, and its cookie. */
const arrivedAs = new Map<string, Array<{ method: string; note: string; cookie: string | null }>>();
/** The address each request to the API arrived at, by its marker, in the order they arrived. */
const addressOf = new Map<string, string[]>();
/** The document each request to the API said it came from, by its marker, in the order they arrived. */
const cameFrom = new Map<string, string[]>();
/** The answers begun and not ended: those to a marker that starts with "begun". Their leg ends them. */
const begun: http.ServerResponse[] = [];
/** The requests not answered at all: those whose marker starts with "unanswered". Their leg answers them. */
const unanswered: http.ServerResponse[] = [];
/** Leg 38: the event streams the site's server holds open, and says nothing on. */
const streams: http.ServerResponse[] = [];
let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let first: { page: Page; id: number };
let second: { page: Page; id: number };
let windowPage: Page;
let windowDocument: number;

async function siteTab(pathname: string): Promise<{ page: Page; id: number }> {
  const page = await context.newPage();
  await page.goto(`${origin}${pathname}`);
  return { page, id: await workbench.tabIdForUrl(`${origin}${pathname}`) };
}

function hold(): Promise<Hold | null> {
  return workbenchPage.evaluate(
    async (key) => ((await chrome.storage.session.get(key))[key] as Hold | undefined) ?? null,
    HOLD_KEY,
  );
}

function rowsOf(marker: string): Locator {
  return windowPage.locator('.dt-row').filter({ hasText: `oh-case=${marker}` });
}

/** The empty Network list's offer to reload: the one empty message that holds the button. */
function reloadOffer(): Locator {
  return windowPage.locator('.dt-empty-hero').filter({ has: windowPage.getByRole('button', { name: 'Reload page' }) });
}

/** A "Reload page" button says its chord on hover, in the app's own hint, and draws no caps of its own. */
async function expectChordOnHover(button: Locator): Promise<void> {
  await expect(button).toHaveText('Reload page');
  await button.hover();
  const hint = windowPage.getByRole('tooltip').filter({ hasText: 'Reload page' });
  await expect(hint).toHaveText(/^⇧\+RReload page$|^Shift\+RReload page$/);
  await windowPage.mouse.move(0, 0);
  await expect(hint).toHaveCount(0);
}

/** Opens a row by its name: the middle of a row the debugger built is its initiator's link. */
function openRow(marker: string): Promise<void> {
  return rowsOf(marker).locator('.dt-col-name-text').click();
}

/** Opens a section of the request shown. */
function openSection(name: string): Promise<void> {
  return windowPage
    .locator('.dt-detail-sections:visible button')
    .filter({ hasText: new RegExp(`^${name}$`) })
    .click();
}

/** A row's menu, opened: "Send again ▸" stands first, and opens its two options while the pointer is on it. */
async function sendAgainWays(marker: string): Promise<Locator> {
  await rowsOf(marker).first().locator('.dt-col-name-text').click({ button: 'right' });
  const menu = windowPage.locator('.dt-ctx-menu').first();
  const ways = menu.getByTestId('send-again-ways');
  await expect(menu.locator('> *').first()).toHaveText('Send again ▸');
  await ways.hover();
  await expect(ways.getByRole('button')).toHaveText(['Edit and Send again', 'Send only']);
  return ways;
}

/** "Send only", pressed in a row's menu: the request sent again as it was. */
async function sendOnlyFromMenu(marker: string): Promise<void> {
  const ways = await sendAgainWays(marker);
  await ways.getByRole('button', { name: 'Send only' }).click();
  await expect(windowPage.locator('.dt-ctx-menu')).toHaveCount(0);
}

/** Every option of an open menu is drawn on top: none lies under the line of the section after it. */
async function expectOptionsOnTop(menu: Locator): Promise<void> {
  await expect(menu.getByRole('menuitem').first()).toBeVisible();
  const covered = await menu.getByRole('menuitem').evaluateAll((items) =>
    items
      .filter((item) => {
        const box = item.getBoundingClientRect();
        const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return onTop === null || !item.contains(onTop);
      })
      .map((item) => item.textContent ?? ''),
  );
  expect(covered).toEqual([]);
}

/** The window's page is the document it was, on the tab asked for. */
async function expectMovedInPlace(tabId: number): Promise<void> {
  await expect.poll(() => windowPage.evaluate(() => window.location.search)).toBe(`?ohInspectTabId=${tabId}`);
  expect(await windowPage.evaluate(() => performance.timeOrigin)).toBe(windowDocument);
  expect(context.pages().filter((page) => page.url().includes('/panel.html'))).toHaveLength(1);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      const marker = url.searchParams.get('oh-case') ?? '';
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        carried.set(marker, [...(carried.get(marker) ?? []), Buffer.concat(chunks).toString('latin1')]);
        const how = {
          method: req.method ?? '',
          note: String(req.headers['x-edit'] ?? ''),
          cookie: req.headers.cookie ?? null,
        };
        arrivedAs.set(marker, [...(arrivedAs.get(marker) ?? []), how]);
        addressOf.set(marker, [...(addressOf.get(marker) ?? []), req.url ?? '']);
        cameFrom.set(marker, [...(cameFrom.get(marker) ?? []), req.headers.referer ?? '']);
        if (marker.startsWith('unanswered')) {
          unanswered.push(res);
          return;
        }
        if (marker.startsWith('begun')) {
          // Not to be stored, as many an API answers: read part by part, such an answer ends as aborted.
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
          res.write('{"name":"John Doe","case":"');
          begun.push(res);
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ name: 'John Doe', case: marker }));
      });
      return;
    }
    if (url.pathname === '/favicon.png') {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(SITE_ICON);
      return;
    }
    if (url.pathname === '/worker.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      res.end(SITE_WORKER);
      return;
    }
    // An event stream of the site's: answered, and held open with nothing said on it. One asked for
    // at "/events-moved" is sent on to "/events" first.
    if (url.pathname === '/events-moved') {
      res.writeHead(307, { location: '/events?oh-case=stream-landed' });
      res.end();
      return;
    }
    if (url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.flushHeaders();
      streams.push(res);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(SITE_PAGE);
  });
  // A socket of the site's: it is answered, and sent one binary message — but leg 37's, which is sent
  // nothing. The text and the binary messages a socket is sent are written down, and a close is answered
  // with one.
  server.on('upgrade', (req, socket) => {
    const accept = createHash('sha1')
      .update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    if (!req.url?.includes('oh-case=socket-said')) {
      const head = Buffer.alloc(10);
      head[0] = 0x82;
      head[1] = 127;
      head.writeBigUInt64BE(BigInt(SOCKET_BYTES.length), 2);
      socket.write(Buffer.concat([head, SOCKET_BYTES]));
    }
    let kept: Buffer = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      const read = clientFrames(Buffer.concat([kept, chunk]));
      kept = read.rest;
      for (const frame of read.frames) {
        if (frame.opcode === 1) saidToServer.push(frame.payload.toString('utf8'));
        if (frame.opcode === 2) bytesToServer.push(frame.payload.toString('hex'));
        if (frame.opcode === 8) socket.end(Buffer.from([0x88, 0]));
      }
    });
    socket.on('error', () => undefined);
    sockets.push(socket);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  context = await launchExtensionContext('', extensionPath, ['--silent-debugger-extension-api']);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;
  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);
  // The person of these legs last turned following off: their window opens on its tab and stays there
  // until its switch is turned on.
  await workbenchPage.evaluate(() => chrome.storage.local.set({ 'oh.inspectorWindow.followChoice': false }));
  // The ask waits for the background's start; the start has its own budget here.
  await expect(async () => {
    const res = await workbench.rpc<{ snapshot?: { cdp?: object } }>('getStatusSnapshot');
    expect(res?.snapshot?.cdp).toBeTruthy();
  }).toPass({ timeout: 30_000 });

  first = await siteTab('/first');
  second = await siteTab('/second');
});

test.afterAll(async () => {
  await context?.close();
  for (const socket of sockets) socket.destroy();
  for (const stream of streams) stream.destroy();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('the ask opens one window, held on the tab asked for', async () => {
  const arriving = context.waitForEvent('page');
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });
  windowPage = await arriving;
  await expect(windowPage.locator('.dt-panel-root')).toBeVisible({ timeout: 15_000 });
  expect(new URL(windowPage.url()).search).toBe(`?ohInspectTabId=${first.id}`);
  windowDocument = await windowPage.evaluate(() => performance.timeOrigin);
  expect(await hold()).toMatchObject({ tabId: first.id, follow: false });

  // The window says which tab it is on, in the page's own words, and offers to follow.
  const strip = windowPage.getByTestId('held-window-strip');
  // The line stands at the top of the window, above the toolbar.
  const lineBottom = await strip.evaluate((line) => line.getBoundingClientRect().bottom);
  const toolbarTop = await windowPage.locator('.dt-toolbar').evaluate((bar) => bar.getBoundingClientRect().top);
  expect(await strip.evaluate((line) => line.getBoundingClientRect().top)).toBe(0);
  expect(lineBottom).toBeLessThanOrEqual(toolbarTop);
  await expect(strip.locator('> *').first()).toHaveClass('dt-held-strip-follow');
  await expect(strip.locator('> *').first()).toContainText('Follow the focused tab');
  await expect(strip.getByTestId('held-window-tab')).toContainText('Site /first');
  await expect(strip.getByTestId('held-window-tab')).toContainText(new URL(origin).host);
  await expect(strip.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await expect(windowPage).toHaveTitle('Site /first — Open Headers');

  await first.page.evaluate(() => window.ohRequest('first-a'));
  await expect(rowsOf('first-a')).toHaveCount(1, { timeout: 10_000 });
});

test('the ask for another tab moves the window there without loading its page again', async () => {
  const before = await hold();
  expect(await workbench.rpc('openInspectorWindow', { tabId: second.id })).toEqual({ ok: true });

  await expectMovedInPlace(second.id);
  const after = await hold();
  expect(after).toMatchObject({ windowId: before?.windowId, windowTabId: before?.windowTabId, tabId: second.id });
  expect(after?.token).not.toBe(before?.token);
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /second');
  await expect(rowsOf('first-a')).toHaveCount(0);

  await first.page.evaluate(() => window.ohRequest('stray-a'));
  await second.page.evaluate(() => window.ohRequest('second-b'));
  await expect(rowsOf('second-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('stray-a')).toHaveCount(0);
});

test('the ask for the first tab again moves it back the same way', async () => {
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });

  await expectMovedInPlace(first.id);
  expect(await hold()).toMatchObject({ tabId: first.id });
  await expect(rowsOf('second-b')).toHaveCount(0);

  await second.page.evaluate(() => window.ohRequest('stray-b'));
  await first.page.evaluate(() => window.ohRequest('back-a'));
  await expect(rowsOf('back-a')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('stray-b')).toHaveCount(0);
});

/** A page of the extension asks for following; the background says whether it took the ask. */
function askFollow(page: Page, follow: boolean): Promise<{ ok: boolean }> {
  return page.evaluate((on) => chrome.runtime.sendMessage({ type: 'setInspectorWindowFollow', follow: on }), follow);
}

test('following is the window’s own choice: off, as last left, until its own page turns it on', async () => {
  expect(await hold()).toMatchObject({ tabId: first.id, follow: false });

  // Another extension page, and a panel address typed by hand, are not the window.
  expect(await askFollow(workbenchPage, true)).toEqual({ ok: false });
  const typed = await context.newPage();
  await typed.goto(windowPage.url());
  await expect(typed.locator('.dt-panel-root')).toBeVisible({ timeout: 15_000 });
  await expect(typed.getByTestId('held-window-strip')).toHaveCount(0);
  expect(await askFollow(typed, true)).toEqual({ ok: false });
  await typed.close();
  expect(await hold()).toMatchObject({ follow: false });

  // The window's own switch turns it on, and shows what the background kept.
  const follow = windowPage.getByTestId('held-window-strip').getByRole('switch');
  await follow.click();
  await expect.poll(hold).toMatchObject({ tabId: first.id, follow: true });
  await expect(follow).toHaveAttribute('aria-checked', 'true');

  // A move to another tab keeps the choice.
  expect(await workbench.rpc('openInspectorWindow', { tabId: second.id })).toEqual({ ok: true });
  await expectMovedInPlace(second.id);
  expect(await hold()).toMatchObject({ tabId: second.id, follow: true });

  await expect(follow).toHaveAttribute('aria-checked', 'true');
  await follow.click();
  await expect.poll(hold).toMatchObject({ tabId: second.id, follow: false });
  await expect(follow).toHaveAttribute('aria-checked', 'false');
});

/** The tab the browser names as the one in front. */
function tabInFront(): Promise<number | undefined> {
  return workbenchPage.evaluate(
    async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id,
  );
}

/** The person goes back to a browser window: its active tab is the one in front again. */
function backInWindow(windowId: number): Promise<void> {
  return workbenchPage.evaluate(async (id) => {
    await chrome.windows.update(id, { focused: true });
  }, windowId);
}

/** A new tab comes in front in a browser window; says its id. */
function bringInFront(windowId: number, url: string): Promise<number> {
  return workbenchPage.evaluate(
    async ([inWindow, address]) =>
      (await chrome.tabs.create({ windowId: inWindow, url: address, active: true })).id ?? -1,
    [windowId, url] as const,
  );
}

test('with following on, the window moves with the tab in front and outlives its tab', async () => {
  expect(await askFollow(windowPage, true)).toEqual({ ok: true });

  // A web page in a browser window made now is the tab in front.
  let arriving = context.waitForEvent('page');
  const front = await workbenchPage.evaluate(async (url) => {
    const created = await chrome.windows.create({ url });
    return { windowId: created?.id ?? -1, tabId: created?.tabs?.[0]?.id ?? -1 };
  }, `${origin}/front`);
  const frontPage = await arriving;
  await expectMovedInPlace(front.tabId);
  expect(await hold()).toMatchObject({ tabId: front.tabId, follow: true });
  await frontPage.waitForLoadState('load');
  await frontPage.evaluate(() => window.ohRequest('front-a'));
  await expect(rowsOf('front-a')).toHaveCount(1, { timeout: 10_000 });

  // A page the browser will not let it enter comes in front: the window stays on the tab it has.
  const browserPage = await bringInFront(front.windowId, 'chrome://version/');
  await expect.poll(tabInFront).toBe(browserPage);
  await windowPage.waitForTimeout(1_000);
  expect(await hold()).toMatchObject({ tabId: front.tabId });
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Still on');
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /front');
  await expect(windowPage.getByTestId('held-window-stays')).toHaveText('The focused tab can’t be inspected.');

  // Its tab closes: the window stays open, the same document, on no tab.
  await workbenchPage.evaluate((tabId) => chrome.tabs.remove(tabId), front.tabId);
  await expect.poll(hold).toMatchObject({ tabId: null, token: null, follow: true });
  expect(windowPage.isClosed()).toBe(false);
  expect(await windowPage.evaluate(() => performance.timeOrigin)).toBe(windowDocument);
  await expect(windowPage.getByTestId('held-window-no-tab')).toHaveText('No tab to inspect');
  await expect(windowPage.getByTestId('held-window-stays')).toHaveCount(0);
  await expect(windowPage.getByTestId('held-window-waiting')).toContainText('Waiting for a tab');
  // No page to reload: the list offers no button, and the toolbar's one is off.
  await expect(reloadOffer()).toHaveCount(0);
  await expect(windowPage.locator('.dt-toolbar-left').getByRole('button', { name: 'Reload page' })).toBeDisabled();
  await expect(windowPage).toHaveTitle('No tab to inspect — Open Headers');

  // A web page comes in front again: the window takes it.
  arriving = context.waitForEvent('page');
  const next = await bringInFront(front.windowId, `${origin}/next`);
  const nextPage = await arriving;
  await expectMovedInPlace(next);
  expect(await hold()).toMatchObject({ tabId: next, follow: true });
  await nextPage.waitForLoadState('load');
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /next');
  await expect(windowPage.getByTestId('held-window-no-tab')).toHaveCount(0);
  await expect(windowPage.getByTestId('held-window-waiting')).toHaveCount(0);
  await expect(windowPage).toHaveTitle('Site /next — Open Headers');
  await nextPage.evaluate(() => window.ohRequest('next-a'));
  await expect(rowsOf('next-a')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('front-a')).toHaveCount(0);
});

/** A tab that is there comes in front again. */
function bringBack(tabId: number): Promise<void> {
  return workbenchPage.evaluate(async (id) => {
    await chrome.tabs.update(id, { active: true });
  }, tabId);
}

test('with following on, a tab the window comes back to shows the list it left and what the tab did meanwhile', async () => {
  const held = await hold();
  const home = held?.tabId ?? -1;
  expect(held).toMatchObject({ follow: true });
  const homePage = context.pages().find((page) => page.url() === `${origin}/next`);
  if (!homePage) throw new Error('the tab the window is on has no page');
  await expect(rowsOf('next-a')).toHaveCount(1);

  // Another web page comes in front: the window leaves, and the tab it left goes on making requests.
  const windowId = await workbenchPage.evaluate(async (tabId) => (await chrome.tabs.get(tabId)).windowId, home);
  const arriving = context.waitForEvent('page');
  const away = await bringInFront(windowId, `${origin}/away`);
  const awayPage = await arriving;
  await expectMovedInPlace(away);
  await awayPage.waitForLoadState('load');
  await awayPage.evaluate(() => window.ohRequest('away-a'));
  await homePage.evaluate(() => window.ohRequest('next-meanwhile'));
  await expect(rowsOf('away-a')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('next-a')).toHaveCount(0);
  await expect(rowsOf('next-meanwhile')).toHaveCount(0);

  // The tab it left comes in front again: the same session of it, its rows and the one made meanwhile.
  await bringBack(home);
  await expectMovedInPlace(home);
  expect(await hold()).toMatchObject({ tabId: home, token: held?.token });
  await expect(rowsOf('next-meanwhile')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('next-a')).toHaveCount(1);
  await expect(rowsOf('away-a')).toHaveCount(0);

  // A new turn-on of following: the tab the window is on keeps its list, the other starts over.
  expect(await askFollow(windowPage, false)).toEqual({ ok: true });
  expect(await askFollow(windowPage, true)).toEqual({ ok: true });
  await expect(rowsOf('next-a')).toHaveCount(1);
  await bringBack(away);
  await expectMovedInPlace(away);
  await awayPage.evaluate(() => window.ohRequest('away-b'));
  await expect(rowsOf('away-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('away-a')).toHaveCount(0);

  await bringBack(home);
  await expectMovedInPlace(home);
  await expect(rowsOf('next-meanwhile')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('next-a')).toHaveCount(1);
});

/** The tabs Debug mode is attached to. */
async function debuggedTabs(): Promise<number[]> {
  const res = await workbench.rpc<{ snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } } }>(
    'getStatusSnapshot',
  );
  return (res?.snapshot?.cdp?.context?.tabs ?? []).map((tab) => tab.tabId);
}

test('with Debug mode on, a following window’s tab is debugged under one ask that moves with it', async () => {
  const held = await hold();
  const heldTab = held?.tabId ?? -1;
  expect(held).toMatchObject({ follow: true, followId: expect.any(String) });

  await workbenchPage.evaluate(async () => {
    const kept = await chrome.storage.local.get('oh.settings.user');
    await chrome.storage.local.set({
      'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': true },
    });
  });
  await expect.poll(debuggedTabs).toEqual([heldTab]);
  await expect(windowPage.getByTestId('held-window-debugged')).toHaveText(
    'Debug mode is on: each tab it follows is debugged.',
  );

  // Another web page comes in front: the ask moves with the window.
  const windowId = await workbenchPage.evaluate(async (tabId) => (await chrome.tabs.get(tabId)).windowId, heldTab);
  const after = await bringInFront(windowId, `${origin}/after`);
  await expectMovedInPlace(after);
  await expect.poll(debuggedTabs).toEqual([after]);
  expect(await hold()).toMatchObject({ tabId: after, followId: held?.followId });

  // Following turned off: the tab the window is left on stays debugged, under the same ask.
  expect(await askFollow(windowPage, false)).toEqual({ ok: true });
  expect(await hold()).toMatchObject({ tabId: after, follow: false, followId: held?.followId });
  await windowPage.waitForTimeout(500);
  expect(await debuggedTabs()).toEqual([after]);
  await expect(windowPage.getByTestId('held-window-debugged')).toHaveCount(0);
});

/** A page of the extension says whether it holds an unsaved edit; the background says whether it took the word. */
function sayUnsaved(page: Page, unsaved: boolean): Promise<{ ok: boolean }> {
  return page.evaluate((on) => chrome.runtime.sendMessage({ type: 'setInspectorWindowUnsaved', unsaved: on }), unsaved);
}

test('an unsaved edit keeps the window on its tab until it is saved', async () => {
  const held = await hold();
  const heldTab = held?.tabId ?? -1;
  expect(held).toMatchObject({ follow: false, unsaved: false });
  const stays = windowPage.getByTestId('held-window-stays');

  // The word is the window's own: another extension page's is not taken.
  expect(await sayUnsaved(workbenchPage, true)).toEqual({ ok: false });
  expect(await sayUnsaved(windowPage, true)).toEqual({ ok: true });
  expect(await hold()).toMatchObject({ tabId: heldTab, unsaved: true });
  await expect(stays).toHaveCount(0);

  // With following on, a web page that comes in front does not take the window: it says why it stays.
  expect(await askFollow(windowPage, true)).toEqual({ ok: true });
  const windowId = await workbenchPage.evaluate(async (tabId) => (await chrome.tabs.get(tabId)).windowId, heldTab);
  const other = await bringInFront(windowId, `${origin}/other`);
  await expect.poll(tabInFront).toBe(other);
  await windowPage.waitForTimeout(1_000);
  expect(await hold()).toMatchObject({ tabId: heldTab, token: held?.token, unsaved: true });
  await expect(stays).toHaveText('An unsaved edit keeps the window on this tab.');
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Still on');
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /after');
  await expect(windowPage.getByTestId('held-window-debugged')).toHaveCount(0);

  // The ask for another tab is held back the same way.
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });
  expect(await hold()).toMatchObject({ tabId: heldTab, token: held?.token });
  expect(new URL(windowPage.url()).search).toBe(`?ohInspectTabId=${heldTab}`);
  await expect(stays).toHaveText('An unsaved edit keeps the window on this tab.');

  // The press brought the window forward, and with itself in front it follows nothing: the person goes back
  // to the page they were on.
  await backInWindow(windowId);
  await expect.poll(tabInFront).toBe(other);

  // Saved: the window goes to the tab in front, and says it no more.
  expect(await sayUnsaved(windowPage, false)).toEqual({ ok: true });
  await expectMovedInPlace(other);
  expect(await hold()).toMatchObject({ tabId: other, unsaved: false });
  await expect(stays).toHaveCount(0);
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /other');
});

test('the Follow label opens a card that draws the browser, with the window’s tab ringed', async () => {
  const held = await hold();
  expect(held).toMatchObject({ follow: true });
  const { windows, focused } = await workbenchPage.evaluate(async (inspectWindowId) => {
    const all = await chrome.windows.getAll({ populate: true });
    const key = 'oh.inspectorWindow.focused';
    return {
      windows: all.filter((each) => each.id !== inspectWindowId).map((each) => (each.tabs ?? []).length),
      focused: (await chrome.storage.session.get(key))[key] as number | undefined,
    };
  }, held?.windowId ?? -1);
  const heldWindow = await workbenchPage.evaluate(
    async (tabId) => (await chrome.tabs.get(tabId)).windowId,
    held?.tabId ?? -1,
  );
  // Following, the window is on the tab in front: the browser window last in front is its tab's.
  expect(focused).toBe(heldWindow);

  const card = windowPage.getByTestId('held-window-card');
  await expect(card).toHaveCount(0);
  await windowPage.getByTestId('held-window-follow-label').hover();
  await expect(card).toBeVisible();
  await expect(card.getByTestId('held-window-card-now')).toHaveText(
    'On: the window is on the focused tab, “Site /other”.',
  );

  // Every browser window but the Inspect window itself, each with the count of its tabs.
  const drawn = card.getByTestId('mini-browser-window');
  await expect(drawn).toHaveCount(windows.length);
  for (const [index, tabs] of windows.entries()) {
    await expect(drawn.nth(index).locator('.oh-mini-browser-count')).toHaveText(tabs === 1 ? '1 tab' : `${tabs} tabs`);
  }

  // The window's tab is ringed, in the browser window marked as the one last clicked into, with its site's icon.
  const ringed = card.locator('[data-testid="mini-browser-tab"][data-ring="inspected"]');
  await expect(ringed).toHaveCount(1);
  await expect(ringed).toHaveText('Site /other');
  const marked = card.locator('[data-testid="mini-browser-window"][data-front]');
  await expect(marked).toHaveCount(1);
  await expect(marked.locator('.oh-mini-browser-front')).toHaveText('last clicked into');
  await expect(marked.locator('[data-ring="inspected"]')).toHaveCount(1);
  await expect
    .poll(() => ringed.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  expect(await ringed.locator('img').getAttribute('src')).toContain('/_favicon/?pageUrl=');

  // The line carries the same icon beside the tab's name.
  await expect(windowPage.getByTestId('held-window-tab').locator('img')).toHaveCount(1);

  // The pointer leaves: the card is gone.
  await windowPage.mouse.move(700, 500);
  await expect(card).toHaveCount(0);
});

test('Debug mode’s card draws the browser, rings the debugged tab, and a press on a drawn tab switches to it', async () => {
  const held = await hold();
  const heldTab = held?.tabId ?? -1;
  await expect.poll(debuggedTabs).toEqual([heldTab]);
  const windows = await workbenchPage.evaluate(
    async (inspectWindowId) => (await chrome.windows.getAll()).filter((each) => each.id !== inspectWindowId).length,
    held?.windowId ?? -1,
  );

  await windowPage.getByRole('button', { name: 'Debug mode controls' }).hover();
  const browser = windowPage.getByTestId('debug-mode-browser');
  await expect(browser).toBeVisible();
  await expect(browser.getByTestId('mini-browser-window')).toHaveCount(windows);
  await expect(browser.locator('.oh-mini-browser-legend')).toHaveText('attachedpausedactive in its window');

  // The tab the window is on is the debugged one: ringed, and not pressed — the window is already on it.
  const attached = browser.locator('[data-testid="mini-browser-tab"][data-ring="attached"]');
  await expect(attached).toHaveCount(1);
  await expect(attached).toHaveText('Site /other');
  expect(await attached.evaluate((tab) => tab.tagName)).toBe('SPAN');

  // A press on another drawn tab — one that is not its window's active tab — switches the browser to it.
  const isActive = (tabId: number): Promise<boolean> =>
    workbenchPage.evaluate(async (id) => (await chrome.tabs.get(id)).active, tabId);
  const target = (await isActive(first.id))
    ? { id: second.id, name: 'Site /second' }
    : { id: first.id, name: 'Site /first' };
  expect(await isActive(target.id)).toBe(false);
  const drawn = browser.getByRole('button', { name: target.name, exact: true });
  await expect(drawn).toHaveAttribute('title', `Switch to ${target.name}`);
  await drawn.click();
  await expect.poll(() => isActive(target.id)).toBe(true);

  // The press asks the browser for that tab's window too. Where the browser gives it, the person is on that
  // tab and the following window goes there with them: the leg ends with the window on the tab in front.
  const targetWindow = await workbenchPage.evaluate(async (id) => (await chrome.tabs.get(id)).windowId, target.id);
  await backInWindow(targetWindow);
  await expect.poll(async () => (await hold())?.tabId === (await tabInFront())).toBe(true);
});

test('a line typed in the Console stays with its tab, and runs there alone', async () => {
  const held = await hold();
  const home = held?.tabId ?? -1;
  expect(held).toMatchObject({ follow: true });
  await expect.poll(debuggedTabs).toEqual([home]);
  const homeTab = await workbenchPage.evaluate(async (tabId) => {
    const tab = await chrome.tabs.get(tabId);
    return { windowId: tab.windowId, title: tab.title ?? '' };
  }, home);

  const consoleTab = windowPage.locator('[data-tool-window="console"]').first();
  if ((await consoleTab.getAttribute('aria-selected')) !== 'true') await consoleTab.click();
  const prompt = windowPage.locator('.dt-console-prompt-input');
  await expect(prompt).toBeEnabled({ timeout: 10_000 });
  await prompt.fill('document.title');

  // Another web page comes in front: the window moves, and its Console has no line of the tab it left.
  const arriving = context.waitForEvent('page');
  const away = await bringInFront(homeTab.windowId, `${origin}/typed`);
  const awayPage = await arriving;
  await expectMovedInPlace(away);
  await awayPage.waitForLoadState('load');
  await expect(prompt).toBeEnabled({ timeout: 10_000 });
  await expect(prompt).toHaveValue('');
  await prompt.fill('location.pathname');

  // The tab it left comes in front again: its line is there, and Enter runs it in that tab.
  await bringBack(home);
  await expectMovedInPlace(home);
  await expect(prompt).toBeEnabled({ timeout: 10_000 });
  await expect(prompt).toHaveValue('document.title');
  await prompt.press('Enter');
  await expect(
    windowPage.locator('.dt-console-row[data-source="result"]').filter({ hasText: homeTab.title }),
  ).toHaveCount(1, { timeout: 10_000 });
  await expect(prompt).toHaveValue('');

  // The other tab kept its own.
  await bringBack(away);
  await expectMovedInPlace(away);
  await expect(prompt).toHaveValue('location.pathname');
});

test('Reload page, on the empty list, loads the window’s tab again', async () => {
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage) throw new Error('the tab the window is on has no page');
  expect(await workbench.tabIdForUrl(`${origin}/typed`)).toBe(held?.tabId);
  const loaded = await heldPage.evaluate(() => performance.timeOrigin);

  const hero = reloadOffer();
  await windowPage.getByRole('button', { name: 'Clear network log', exact: true }).click();
  await expect(windowPage.locator('.dt-row')).toHaveCount(0);
  await hero.getByRole('button', { name: 'Reload page' }).click();

  await expect(async () => {
    expect(await heldPage.evaluate(() => performance.timeOrigin)).not.toBe(loaded);
  }).toPass({ timeout: 10_000 });
  await expect(windowPage.locator('.dt-row').first()).toBeVisible({ timeout: 10_000 });
  await expect(hero).toHaveCount(0);
});

test('the toolbar’s Reload page and its chord load the tab again, and both say the chord', async () => {
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage) throw new Error('the tab the window is on has no page');
  const loadedAt = (): Promise<number> => heldPage.evaluate(() => performance.timeOrigin);
  const expectLoadedAgain = async (before: number): Promise<void> => {
    await expect(async () => {
      expect(await loadedAt()).not.toBe(before);
    }).toPass({ timeout: 10_000 });
    await heldPage.waitForLoadState('load');
  };

  // The button stands first in the toolbar, before the record button; its hint is the app's, with the chord's caps.
  const toolbarButtons = windowPage.locator('.dt-toolbar-left > button');
  const reload = toolbarButtons.first();
  await expect(reload).toHaveAccessibleName('Reload page');
  await expect(toolbarButtons.nth(1)).toHaveAccessibleName('Stop recording');
  await expect(reload).not.toHaveAttribute('title');
  await reload.hover();
  const hint = windowPage.getByRole('tooltip').filter({ hasText: 'Reload page' });
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(/^⇧\+RReload page$|^Shift\+RReload page$/);

  let before = await loadedAt();
  await reload.click();
  await expectLoadedAgain(before);

  // The chord does the same from anywhere in the window but a field, where it is a typed letter.
  before = await loadedAt();
  await windowPage.keyboard.press('Shift+R');
  await expectLoadedAgain(before);

  const prompt = windowPage.locator('.dt-console-prompt-input');
  await expect(prompt).toBeEnabled({ timeout: 10_000 });
  await prompt.focus();
  before = await loadedAt();
  await windowPage.keyboard.press('Shift+R');
  await expect(prompt).toHaveValue(/R/);
  await windowPage.waitForTimeout(500);
  expect(await loadedAt()).toBe(before);
  await prompt.fill('location.pathname');

  // The empty list's own button says the chord the same way, on hover, and no caps stand under it.
  await windowPage.getByRole('button', { name: 'Clear network log', exact: true }).click();
  const hero = reloadOffer();
  await expect(hero).toBeVisible();
  await expect(hero).toContainText(/Reload page$/);
  await expectChordOnHover(hero.getByRole('button', { name: 'Reload page' }));
});

test('the divider between the side pane and the editor moves with the pointer and stays where it is let go', async () => {
  const side = windowPage.locator('.rules-shell-cell--left');
  const editor = windowPage.locator('.rules-shell-cell--editor');
  const widthOf = (cell: Locator): Promise<number> => cell.evaluate((el) => el.getBoundingClientRect().width);

  // Never dragged, the two share the room between the rails evenly.
  const start = await widthOf(side);
  expect(Math.abs(start - (await widthOf(editor)))).toBeLessThanOrEqual(1);

  const handle = await side.locator('> .oh-sash').boundingBox();
  if (!handle) throw new Error('the side pane has no divider');
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await windowPage.mouse.move(x, y);
  await windowPage.mouse.down();

  // The first pixel of the drag is one pixel of the pane, and so is every one after it.
  await windowPage.mouse.move(x - 1, y);
  expect(Math.abs((await widthOf(side)) - (start - 1))).toBeLessThanOrEqual(0.5);
  await windowPage.mouse.move(x - 120, y, { steps: 6 });
  expect(Math.abs((await widthOf(side)) - (start - 120))).toBeLessThanOrEqual(0.5);

  // Let go: the width the drag ended on is the width kept.
  await windowPage.mouse.up();
  await windowPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(Math.abs((await widthOf(side)) - (start - 120))).toBeLessThanOrEqual(0.5);
});

test('a request made before Debug mode was on says so, and its notice reloads the tab', async () => {
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage) throw new Error('the tab the window is on has no page');
  const setDebugMode = (on: boolean): Promise<void> =>
    workbenchPage.evaluate(async (enabled) => {
      const kept = await chrome.storage.local.get('oh.settings.user');
      await chrome.storage.local.set({
        'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': enabled },
      });
    }, on);
  const notice = windowPage.locator('.dt-response-notice:visible');

  // Off: the request is listed, nothing keeps its content, and the notice offers the switch.
  await setDebugMode(false);
  await expect.poll(debuggedTabs).toEqual([]);
  await heldPage.evaluate(() => window.ohRequest('before-debug'));
  await openRow('before-debug');
  await openSection('Response');
  await expect(notice).toContainText('Response body not available');
  await expect(notice).toContainText('Content is shown for requests made with Debug mode on.');
  await expect(notice.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await expect(notice.getByRole('button', { name: 'Reload page' })).toHaveCount(0);

  // On: the same request says it came too early — nothing failed — and offers the reload with its chord.
  await setDebugMode(true);
  await expect.poll(debuggedTabs).toEqual([held?.tabId]);
  for (const section of ['Response', 'Preview']) {
    await openSection(section);
    await expect(notice).toContainText('Response body not available');
    await expect(notice).toContainText(
      'This request was made before Debug mode was last turned on, so its content was not kept.',
    );
    await expect(notice.getByRole('switch')).toHaveCount(0);
    await expectChordOnHover(notice.getByTestId('reload-page-offer'));
  }

  const loaded = await heldPage.evaluate(() => performance.timeOrigin);
  await notice.getByRole('button', { name: 'Reload page' }).click();
  await expect(async () => {
    expect(await heldPage.evaluate(() => performance.timeOrigin)).not.toBe(loaded);
  }).toPass({ timeout: 10_000 });
  await heldPage.waitForLoadState('load');

  // The page loaded again without making that request: the notice says so, and a reload is no longer offered.
  await expect(notice).toContainText('The page has loaded again since, without making this request.');
  await expect(notice.getByRole('button')).toHaveCount(0);

  // A request to the same path with another query is offered as that.
  await heldPage.evaluate(() => window.ohRequest('another-query'));
  await expect(notice).toContainText('A newer request to this path is listed, with a different query.');
  await expect(notice.getByRole('button', { name: 'Open the newer request' })).toBeVisible();

  // The page makes the request itself again: the notice leads to it, and it shows its content.
  await heldPage.evaluate(() => window.ohRequest('before-debug'));
  await expect(notice).toContainText('A newer request to this address is listed with its content.');
  await notice.getByRole('button', { name: 'Open the newer request' }).click();
  await expect(windowPage.locator('.dt-response-view:visible')).toContainText('before-debug', { timeout: 10_000 });
  await expect(notice).toHaveCount(0);
});

test('a saved Override Response shows what the next request gets, and leads to the request it applied to', async () => {
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage) throw new Error('the tab the window is on has no page');
  const line = windowPage.locator('[data-testid="pending-override-line"]:visible');
  const captions = windowPage.locator('.dt-body-split-label:visible');
  const popover = windowPage.locator('[data-rule-popover-root]');
  const cta = (label: string): Locator =>
    windowPage.locator('.dt-body-override-cta:visible').filter({ hasText: label });

  // A request with its content and no rule on it: one pane, and the create under it.
  await heldPage.evaluate(() => window.ohRequest('to-override'));
  await openRow('to-override');
  await openSection('Response');
  await expect(windowPage.locator('.dt-response-view:visible')).toContainText('to-override', { timeout: 10_000 });
  await expect(line).toHaveCount(0);
  // Laid out for reading: the braces and the two members, each on a line of its own.
  await expect(windowPage.locator('.dt-response-view:visible .view-line')).toHaveCount(4);

  // Saved as captured: the rule's body stands beside the request's own, under the line that offers the reload.
  await cta('Override Response').click();
  await popover.getByRole('button', { name: /Save$/ }).click();
  await expect(popover).toHaveCount(0);
  for (const section of ['Response', 'Preview']) {
    await openSection(section);
    await expect(line).toContainText(/^The rule “.+” applies from the next request\./);
    await expectChordOnHover(line.getByTestId('reload-page-offer'));
    await expect(captions).toHaveText([/^This request$/, /^Next request · with the rule/]);
    await expect(cta('Edit override')).toBeVisible();
    await expect(cta('Override Response')).toHaveCount(0);
  }

  // The reload loads the page again. The page has not made the request yet, so the line stands.
  const loaded = await heldPage.evaluate(() => performance.timeOrigin);
  await line.getByRole('button', { name: 'Reload page' }).click();
  await expect(async () => {
    expect(await heldPage.evaluate(() => performance.timeOrigin)).not.toBe(loaded);
  }).toPass({ timeout: 10_000 });
  await heldPage.waitForLoadState('load');
  await expect(line).toContainText('applies from the next request.');

  // The page makes the request again: the rule answers it, and the line leads to that request.
  await heldPage.evaluate(() => window.ohRequest('to-override'));
  await expect(line).toContainText('The page has made this request again, with the rule applied.');
  await expect(line.getByTestId('reload-page-offer')).toHaveCount(0);
  await line.getByRole('button', { name: 'Open the newer request' }).click();
  await expect(line).toHaveCount(0);
  await expect(cta('Edit override')).toBeVisible();
});

test('a request from before a reload, opened after it, says its content is no longer kept', async () => {
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage) throw new Error('the tab the window is on has no page');
  const notice = windowPage.locator('.dt-response-notice:visible');

  // Made with the debugger on the tab, and never opened before the page loads again.
  await heldPage.evaluate(() => window.ohRequest('before-reload'));
  await expect(rowsOf('before-reload')).toHaveCount(1);
  await heldPage.reload();
  await heldPage.waitForLoadState('load');

  await openRow('before-reload');
  await openSection('Response');
  await expect(notice).toContainText('Response body not available');
  await expect(notice).toContainText('The page has loaded again since, without making this request.');
  await expect(notice).not.toContainText('Failed to load response data');

  // The page makes it again: the notice leads to the one that has its content.
  await heldPage.evaluate(() => window.ohRequest('before-reload'));
  await expect(notice).toContainText('A newer request to this address is listed with its content.');
  await expect(notice.getByRole('button', { name: 'Open the newer request' })).toBeVisible();
});

test('turning Debug mode on never says the window’s tab is out of scope on its way in', async () => {
  const held = await hold();
  const toggle = windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch');
  const footer = windowPage.locator('.rules-statusbar-right');

  // The override saved above is a rule Debug mode could extend: with one, the footer names a tab outside the scope.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect.poll(debuggedTabs).toEqual([]);

  // Every text the footer shows, from before the press until the tab is attached.
  await windowPage.evaluate(() => {
    const right = document.querySelector('.rules-statusbar-right');
    const seen: string[] = [];
    const note = (): void => {
      const text = right?.textContent ?? '';
      if (seen.at(-1) !== text) seen.push(text);
    };
    note();
    const timer = setInterval(note, 10);
    setTimeout(() => clearInterval(timer), 5_000);
    window.ohFooterSeen = seen;
  });
  await toggle.click();
  await windowPage.getByTestId('debug-mode-ask').getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(debuggedTabs).toEqual([held?.tabId]);
  await windowPage.waitForTimeout(300);

  const seen = await windowPage.evaluate(() => window.ohFooterSeen ?? []);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((text) => text.includes('Tab out of scope'))).toEqual([]);
  await expect(footer).not.toContainText('Tab out of scope');
});

test('a listed request is made again by its page, on an ask that names the row alone', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const tabId = held.tabId;

  interface Answer {
    ok: boolean;
    status?: number;
    reason?: string;
  }
  // A refusal for a request that has not ended, or whose record has not landed, sent nothing: asked again.
  const sendAgain = async (marker: string, confirmed?: boolean): Promise<Answer> => {
    const requestId = await rowsOf(marker).first().getAttribute('data-row-id');
    for (let attempt = 0; ; attempt++) {
      const answer = await workbench.rpc<Answer>('sendRequestAgain', { tabId, requestId, confirmed });
      const notReady = ['in-flight', 'not-kept', 'body-not-kept'].includes(answer.reason ?? '');
      if (!notReady || attempt >= 25) return answer;
      await windowPage.waitForTimeout(200);
    }
  };
  // With the debugger on the tab, as the leg before left it: a GET is made again at once, a second row of the tab.
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await heldPage.evaluate(() => window.ohRequest('again-debugged'));
  await expect(rowsOf('again-debugged')).toHaveCount(1);
  expect(await sendAgain('again-debugged')).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-debugged')).toHaveCount(2);

  // A POST may change something: not without the person's yes, and then once.
  await heldPage.evaluate(() => fetch('/api/user?oh-case=again-post', { method: 'POST', body: '{"name":"John Doe"}' }));
  await expect(rowsOf('again-post')).toHaveCount(1);
  expect(await sendAgain('again-post')).toEqual({ ok: false, reason: 'needs-asking' });
  await windowPage.waitForTimeout(500);
  await expect(rowsOf('again-post')).toHaveCount(1);
  expect(await sendAgain('again-post', true)).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-post')).toHaveCount(2);
  expect(carried.get('again-post')).toEqual(['{"name":"John Doe"}', '{"name":"John Doe"}']);

  // A form of text fields is held whole: it is made again with the same parts, cut by the same boundary.
  await heldPage.evaluate(() => {
    const form = new FormData();
    form.append('note', 'hello');
    form.append('buyer', 'John Doe');
    return fetch('/api/user?oh-case=again-form', { method: 'POST', body: form }).then((answer) => answer.text());
  });
  await expect(rowsOf('again-form')).toHaveCount(1);
  expect(await sendAgain('again-form', true)).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-form')).toHaveCount(2);
  const forms = carried.get('again-form') ?? [];
  expect(forms).toHaveLength(2);
  expect(forms[0]).toContain('name="buyer"\r\n\r\nJohn Doe');
  expect(forms[1]).toBe(forms[0]);

  // A body that is not text is held as its bytes: it is made again with them, not with a text of them.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=again-bytes', {
      method: 'POST',
      body: new Uint8Array([0x00, 0xff, 0x10, 0x80, 0x4a, 0x6f, 0x68, 0x6e]),
    }).then((answer) => answer.text()),
  );
  await expect(rowsOf('again-bytes')).toHaveCount(1);
  expect(await sendAgain('again-bytes', true)).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-bytes')).toHaveCount(2);
  expect(carried.get('again-bytes')).toEqual(['\u0000\u00ff\u0010\u0080John', '\u0000\u00ff\u0010\u0080John']);

  // A body its request event left out is asked of the debugger at the send. An upload with a file arrives
  // again as the bytes it first was, cut by the same boundary — and only with the person's yes.
  await heldPage.evaluate(() => {
    const form = new FormData();
    form.append('note', 'hello');
    form.append('file', new Blob([new Uint8Array([0x00, 0xff, 0x10, 0x80, 0x4a, 0x6f, 0x68, 0x6e])]), 'note.bin');
    return fetch('/api/user?oh-case=again-upload', { method: 'POST', body: form }).then((answer) => answer.text());
  });
  await expect(rowsOf('again-upload')).toHaveCount(1);
  expect(await sendAgain('again-upload')).toEqual({ ok: false, reason: 'needs-asking' });
  expect(await sendAgain('again-upload', true)).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-upload')).toHaveCount(2);
  const uploads = carried.get('again-upload') ?? [];
  expect(uploads).toHaveLength(2);
  expect(uploads[0]).toContain('filename="note.bin"');
  expect(uploads[0]).toContain('\u0000\u00ff\u0010\u0080John');
  expect(uploads[1]).toBe(uploads[0]);

  // So does a text too long for the event to carry.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=again-large', {
      method: 'POST',
      body: JSON.stringify({ name: 'John Doe', pad: 'x'.repeat(100_000) }),
    }).then((answer) => answer.text()),
  );
  await expect(rowsOf('again-large')).toHaveCount(1);
  expect(await sendAgain('again-large', true)).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-large')).toHaveCount(2);
  const large = carried.get('again-large') ?? [];
  expect(large).toHaveLength(2);
  expect(large[0]).toHaveLength(100_028);
  expect(large[1]).toBe(large[0]);

  // The tab loads again: the page that made the request is gone, and nothing is sent in the new one.
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  expect(await sendAgain('again-debugged')).toEqual({ ok: false, reason: 'page-gone' });
  await windowPage.waitForTimeout(500);
  await expect(rowsOf('again-debugged')).toHaveCount(2);

  // With the debugger off: a row names its own document, and the same holds.
  await windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch').click();
  await expect.poll(debuggedTabs).toEqual([]);
  await heldPage.evaluate((marker) => window.ohRequest(marker), 'again-plain');
  await expect(rowsOf('again-plain')).toHaveCount(1);
  expect(await sendAgain('again-plain')).toEqual({ ok: true, status: 200 });
  await expect(rowsOf('again-plain')).toHaveCount(2);

  // Its row holds no body: a POST is not made again, with the yes or without.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=post-plain', { method: 'POST', body: '{"name":"John Doe"}' }).then((answer) =>
      answer.text(),
    ),
  );
  await expect(rowsOf('post-plain')).toHaveCount(1);
  const plainPost = await rowsOf('post-plain').getAttribute('data-row-id');
  await expect
    .poll(() => workbench.rpc<Answer>('sendRequestAgain', { tabId, requestId: plainPost, confirmed: true }))
    .toEqual({ ok: false, reason: 'body-never-held' });
  await windowPage.waitForTimeout(500);
  expect(carried.get('post-plain')).toEqual(['{"name":"John Doe"}']);
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  expect(await sendAgain('again-plain')).toEqual({ ok: false, reason: 'page-gone' });
  await windowPage.waitForTimeout(500);
  await expect(rowsOf('again-plain')).toHaveCount(2);
});

test('"Send again" on the line over a comparison has the page make the request again, and the line leads to it', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const line = windowPage.locator('[data-testid="pending-override-line"]:visible');
  const popover = windowPage.locator('[data-rule-popover-root]');

  // With the debugger on the tab a request a rule answers is listed.
  await windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch').click();
  await windowPage.getByTestId('debug-mode-ask').getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(debuggedTabs).toEqual([held.tabId]);

  // A request with its content, then an Override Response saved as captured: the line offers both ways.
  await heldPage.evaluate(() => window.ohRequest('send-again'));
  await openRow('send-again');
  await openSection('Response');
  await expect(windowPage.locator('.dt-response-view:visible')).toContainText('send-again', { timeout: 10_000 });
  await windowPage.locator('.dt-body-override-cta:visible').filter({ hasText: 'Override Response' }).click();
  await popover.getByRole('button', { name: /Save$/ }).click();
  await expect(popover).toHaveCount(0);
  await expect(line).toContainText('applies from the next request.');
  await expect(line.getByRole('button')).toHaveText(['Send again', 'Reload page']);
  await expect(line.getByTestId('send-again')).toHaveClass(/dt-btn-primary/);
  // It leads with the triangle the copy's Send carries.
  await expect(line.getByTestId('send-again').locator('.anticon-caret-right')).toHaveCount(1);
  await expect(line.getByTestId('reload-page-offer')).not.toHaveClass(/dt-btn-primary/);
  await expectChordOnHover(line.getByTestId('reload-page-offer'));

  // The press: the page makes that one request again, and is not loaded again.
  const loaded = await heldPage.evaluate(() => performance.timeOrigin);
  await line.getByTestId('send-again').click();
  await expect(line).toContainText('The page has made this request again, with the rule applied.');
  await expect(rowsOf('send-again')).toHaveCount(2);
  expect(await heldPage.evaluate(() => performance.timeOrigin)).toBe(loaded);
  await expect(line.getByTestId('send-again')).toHaveCount(0);

  // The row's menu sends it again too.
  await sendOnlyFromMenu('send-again');
  await expect(rowsOf('send-again')).toHaveCount(3);
  expect(await heldPage.evaluate(() => performance.timeOrigin)).toBe(loaded);

  await line.getByRole('button', { name: 'Open the newer request' }).click();
  await expect(line).toHaveCount(0);
  await expect(windowPage.locator('.dt-body-override-cta:visible').filter({ hasText: 'Edit override' })).toBeVisible();
});

test('"Send again" asks first for a request that may change something, where its row’s menu stood', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const menu = windowPage.locator('.dt-ctx-menu').first();
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const post = (marker: string) =>
    heldPage.evaluate(
      // The answer is read, as a page does: one never read stays in flight for the browser, and is not offered.
      (name) =>
        fetch(`/api/user?oh-case=${name}`, { method: 'POST', body: '{"name":"John Doe"}' }).then((answer) =>
          answer.text(),
        ),
      marker,
    );
  const ask = async (marker: string) => {
    await sendOnlyFromMenu(marker);
    await expect(question).toContainText('Send this request again?');
    await expect(question).toContainText('The page makes this POST request again.');
  };
  // Cancel sends nothing; the yes has the page make the request once.
  const askedTwice = async (marker: string) => {
    await post(marker);
    await expect(rowsOf(marker)).toHaveCount(1);
    await ask(marker);
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(question).toHaveCount(0);
    await windowPage.waitForTimeout(500);
    await expect(rowsOf(marker)).toHaveCount(1);

    await ask(marker);
    await question.getByRole('button', { name: 'Send again' }).click();
    await expect(question).toHaveCount(0);
    await expect(rowsOf(marker)).toHaveCount(2);
    await windowPage.waitForTimeout(500);
    await expect(rowsOf(marker)).toHaveCount(2);
  };

  // With the debugger on the tab, as the leg before left it, a POST's body is kept: its menu item asks.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await askedTwice('ask-post');

  const greyItem = menu.getByTestId('send-again-why-item');
  const why = menu.getByTestId('send-again-why');
  // A greyed item stands first as the live one does, and says why once the pointer is on it.
  const openGreyMenu = async (marker: string) => {
    await rowsOf(marker).first().locator('.dt-col-name-text').click({ button: 'right' });
    await expect(menu.locator('> *').first()).toHaveText('Send again ▸');
    await expect(why).toHaveCount(0);
    await greyItem.hover();
  };
  const closeMenu = async () => {
    await windowPage.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
  };

  // An upload's body is with the debugger that watched it: while that debugger is on the tab, its item asks too.
  await heldPage.evaluate(() => {
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    return fetch('/api/user?oh-case=ask-upload', { method: 'POST', body: form }).then((answer) => answer.text());
  });
  await expect(rowsOf('ask-upload')).toHaveCount(1);
  // The row has ended by now: a request still in flight is greyed.
  await windowPage.waitForTimeout(500);
  await ask('ask-upload');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);

  // With the debugger off, the body it held went with it: the upload's was not kept, and no switch would bring it back.
  await windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch').click();
  await expect.poll(debuggedTabs).toEqual([]);
  await openGreyMenu('ask-upload');
  await expect(why).toHaveText('The body of this request was not kept, so it cannot be sent again.');
  await expect(why.getByRole('switch')).toHaveCount(0);
  await closeMenu();

  // A row made under it whose record holds its body is tied to its page by nothing: Debug mode is its way back.
  await openGreyMenu('ask-post');
  await expect(why).toContainText('This request was made with Debug mode on: turn it on to send it again.');
  await expect(why.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await closeMenu();

  // A POST made now never held a body: a body needs Debug mode, and the card's switch turns it on.
  await post('ask-plain');
  await expect(rowsOf('ask-plain')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await openGreyMenu('ask-plain');
  await expect(why).toContainText('Sending a request with a body again needs Debug mode.');
  await why.getByRole('switch').click();
  // The switch's own question opens inside the card: the menu stays through the press on its word.
  await why.getByTestId('debug-mode-ask').getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await expect(why).toHaveText('This request was made before Debug mode was on, so its body was not kept.');
  expect(carried.get('ask-plain')).toEqual(['{"name":"John Doe"}']);
  await closeMenu();

  // The debugger is back on the tab, which still shows the page: the row whose record holds its body is offered again.
  await sendAgainWays('ask-post');
  await closeMenu();

  // The upload is not: the debugger now on the tab holds nothing of it.
  await openGreyMenu('ask-upload');
  await expect(why).toHaveText('The body of this request was not kept, so it cannot be sent again.');
  await expect(why.getByRole('switch')).toHaveCount(0);
  await closeMenu();
  expect(carried.get('ask-upload')).toHaveLength(1);
});

test('a request a frame inside the page or a dedicated worker made is made again by that frame or worker, and one of a page the tab has left is greyed', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const menu = windowPage.locator('.dt-ctx-menu').first();
  const why = menu.getByTestId('send-again-why');
  const openMenu = (marker: string) => rowsOf(marker).first().locator('.dt-col-name-text').click({ button: 'right' });
  const closeMenu = async () => {
    await windowPage.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
  };
  const greyedWith = async (marker: string, sentence: string) => {
    await openMenu(marker);
    await expect(menu.locator('> *').first()).toHaveText('Send again ▸');
    await menu.getByTestId('send-again-why-item').hover();
    await expect(why).toHaveText(sentence);
    await expect(why.getByRole('switch')).toHaveCount(0);
    await closeMenu();
  };

  const sendAgain = async (marker: string) => {
    const requestId = await rowsOf(marker).first().getAttribute('data-row-id');
    return workbench.rpc('sendRequestAgain', { tabId: held.tabId, requestId });
  };

  // The debugger is on the tab, as the leg before left it, under a page loaded before it came on.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.id = 'debugged-frame';
    frame.src = '/framed';
    await new Promise((loaded) => {
      frame.addEventListener('load', loaded, { once: true });
      document.body.append(frame);
    });
    await frame.contentWindow?.ohRequest('made-by-frame');
    window.ohWorker = new Worker('/worker.js');
  });
  await expect(rowsOf('made-by-frame')).toHaveCount(1);
  await heldPage.evaluate(() => window.ohRequest('left-behind'));
  await expect(rowsOf('left-behind')).toHaveCount(1);
  // Both have ended by now, and the debugger has the worker: a request still in flight is greyed too.
  await windowPage.waitForTimeout(500);

  // A frame's request is made again by the frame itself: it arrives as from the frame's document.
  await sendOnlyFromMenu('made-by-frame');
  await expect(rowsOf('made-by-frame')).toHaveCount(2);
  expect(cameFrom.get('made-by-frame')).toEqual([`${origin}/framed`, `${origin}/framed`]);

  // So is a dedicated worker's, by the worker: it arrives as from the worker's script.
  await heldPage.evaluate(
    () =>
      new Promise((answered) => {
        window.ohWorker?.addEventListener('message', answered, { once: true });
        window.ohWorker?.postMessage('made-by-worker');
      }),
  );
  await expect(rowsOf('made-by-worker')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await sendOnlyFromMenu('made-by-worker');
  await expect(rowsOf('made-by-worker')).toHaveCount(2);
  expect(cameFrom.get('made-by-worker')).toEqual([`${origin}/worker.js`, `${origin}/worker.js`]);

  // A frame that has loaded another document made no such request: nothing is sent, there or anywhere else.
  await heldPage.evaluate(
    () =>
      new Promise((loaded) => {
        const frame = document.getElementById('debugged-frame') as HTMLIFrameElement;
        frame.addEventListener('load', loaded, { once: true });
        frame.src = '/framed?next';
      }),
  );
  expect(await sendAgain('made-by-frame')).toEqual({ ok: false, reason: 'page-gone' });
  // Nor once the worker has ended.
  await heldPage.evaluate(() => window.ohWorker?.terminate());
  await expect.poll(() => sendAgain('made-by-worker')).toEqual({ ok: false, reason: 'worker-gone' });
  await windowPage.waitForTimeout(500);
  expect(cameFrom.get('made-by-frame')).toHaveLength(2);
  expect(cameFrom.get('made-by-worker')).toHaveLength(2);

  // The page's own request is offered while the tab shows its page.
  await sendAgainWays('left-behind');
  await closeMenu();

  // Once the tab has loaded another page, it says the page that made it is gone.
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  await greyedWith('left-behind', 'The page that made this request is gone, so it cannot be sent again.');
  expect(carried.get('left-behind')).toHaveLength(1);

  // With the debugger off, a frame's row names the frame's own document: the frame itself makes its request again.
  const toggle = windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch');
  await toggle.click();
  await expect.poll(debuggedTabs).toEqual([]);
  await heldPage.evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.id = 'plain-frame';
    frame.src = '/framed';
    await new Promise((loaded) => {
      frame.addEventListener('load', loaded);
      document.body.append(frame);
    });
    await frame.contentWindow?.ohRequest('frame-plain');
  });
  await expect(rowsOf('frame-plain')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await sendOnlyFromMenu('frame-plain');
  await expect(rowsOf('frame-plain')).toHaveCount(2);
  expect(cameFrom.get('frame-plain')).toEqual([`${origin}/framed`, `${origin}/framed`]);

  // Once the frame is gone, so is the document that made the request: nothing is sent, by the page or by anything else.
  await heldPage.evaluate(() => document.getElementById('plain-frame')?.remove());
  expect(await sendAgain('frame-plain')).toEqual({ ok: false, reason: 'page-gone' });
  await windowPage.waitForTimeout(500);
  expect(cameFrom.get('frame-plain')).toHaveLength(2);

  // Debug mode back on: the next leg takes the tab with the debugger on it.
  await toggle.click();
  await windowPage.getByTestId('debug-mode-ask').getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
});

test('the Payload section shows a body its request event left out, and says why where it cannot', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const payload = windowPage.locator('.dt-payload-view:visible');
  const notice = payload.getByTestId('sent-body-notice');
  const openPayload = async (marker: string) => {
    await openRow(marker);
    await openSection('Payload');
  };

  // The debugger is on the tab, as the leg before left it: a text too long for the event to carry is asked of it.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=payload-large', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'John Doe', pad: 'x'.repeat(100_000) }),
    }).then((answer) => answer.text()),
  );
  await expect(rowsOf('payload-large')).toHaveCount(1);
  await openPayload('payload-large');
  await expect(payload).toContainText('Request Body (application/json)');
  await expect(payload).toContainText('"name": "John Doe"', { timeout: 10_000 });
  await expect(notice).toHaveCount(0);

  // An upload with a file is drawn as its bytes, and reads as the form it is.
  await heldPage.evaluate(() => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(20_000).fill(0xff)]), 'note.bin');
    return fetch('/api/user?oh-case=payload-upload', { method: 'POST', body: form }).then((answer) => answer.text());
  });
  await expect(rowsOf('payload-upload')).toHaveCount(1);
  await openPayload('payload-upload');
  await expect(payload).toContainText('Request Body (multipart/form-data');
  await payload.getByRole('button', { name: 'UTF-8' }).click();
  await expect(payload).toContainText('filename="note.bin"', { timeout: 10_000 });
  await expect(notice).toHaveCount(0);
  // The text is rows of one height, only those in view mounted: the view fills its pane and scrolls itself.
  expect(
    await payload.locator('.dt-body-rows').evaluate((view) => {
      const pane = view.closest('.dt-response-view-content');
      const rowPx = view.querySelector('.dt-body-row')?.getBoundingClientRect().height ?? 0;
      return {
        viewScrolls: view.scrollHeight > view.clientHeight + 1,
        paneScrolls: pane !== null && pane.scrollHeight > pane.clientHeight + 1,
        allMounted: view.querySelectorAll('.dt-body-row').length * rowPx >= view.scrollHeight,
      };
    }),
  ).toEqual({ viewScrolls: true, paneScrolls: false, allMounted: false });

  // A body that is not text, short enough for the row to keep, is drawn as its bytes too.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=payload-bytes', {
      method: 'POST',
      body: new Uint8Array([0x00, 0xff, 0x10, 0x80, 0x4a, 0x6f, 0x68, 0x6e]),
    }).then((answer) => answer.text()),
  );
  await expect(rowsOf('payload-bytes')).toHaveCount(1);
  await openPayload('payload-bytes');
  await expect(payload.getByRole('button', { name: 'Hex Viewer' })).toBeVisible();
  await expect(payload.locator('.dt-hex-viewer')).toContainText('00 FF 10 80 4A 6F 68 6E');
  await openPayload('payload-upload');

  // With the debugger off, the body it held went with it: no switch would bring it back.
  await windowPage.locator('.rules-statusbar .dt-footer-debug-cluster').getByRole('switch').click();
  await expect.poll(debuggedTabs).toEqual([]);
  await expect(notice).toContainText('Debug mode no longer keeps this body.');
  await expect(notice.getByRole('switch')).toHaveCount(0);
  // Nothing keeps a body now: a reload would bring none, and none is offered.
  await expect(notice.getByTestId('reload-page-offer')).toHaveCount(0);
  await expect(notice.getByTestId('open-newer-request')).toHaveCount(0);

  // A POST made now never held a body: the section says what keeps one, and its switch turns Debug mode on.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=payload-plain', { method: 'POST', body: '{"name":"John Doe"}' }).then((answer) =>
      answer.text(),
    ),
  );
  await expect(rowsOf('payload-plain')).toHaveCount(1);
  await openPayload('payload-plain');
  await expect(notice).toContainText('A request body is kept only with Debug mode on.');
  await expect(notice.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await notice.getByRole('switch').click();
  await windowPage.getByTestId('debug-mode-ask').getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await expect(notice).toContainText('This request was made before Debug mode was on, so its body was not kept.');
  await expect(notice.getByRole('switch')).toHaveCount(0);
  // The request made again is the way now: the notice leads on with the reload, its chord on hover.
  await expectChordOnHover(notice.getByTestId('reload-page-offer'));

  // Its Response says once that it was made too early, and leads on with the reload alone.
  await openSection('Response');
  const responseNotice = windowPage.locator('.dt-response-notice:visible');
  await expect(responseNotice).toContainText(
    'This request was made before Debug mode was last turned on, so its content was not kept.',
  );
  await expect(responseNotice.getByTestId('send-again-cannot')).toHaveCount(0);
  await expect(responseNotice.getByRole('button', { name: 'Reload page' })).toBeVisible();

  // The debugger now on the tab holds nothing of the first text, and its notice leads on the same way.
  await openPayload('payload-large');
  await expect(notice).toContainText('Debug mode no longer keeps this body.');
  await expect(notice.getByTestId('reload-page-offer')).toBeVisible();

  // The page loads again without making that POST: the notice says so, as a response's does, and offers no reload.
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  await expect(notice).toContainText('The page has loaded again since, without making this request.');
  await expect(notice).not.toContainText('Debug mode no longer keeps this body.');
  await expect(notice.getByTestId('reload-page-offer')).toHaveCount(0);

  // Once the page has made the POST again, the first one's notice opens that newer request, with its body.
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=payload-plain', { method: 'POST', body: '{"name":"John Doe"}' }).then((answer) =>
      answer.text(),
    ),
  );
  await expect(rowsOf('payload-plain')).toHaveCount(2);
  await rowsOf('payload-plain').first().locator('.dt-col-name-text').click();
  await openSection('Payload');
  await expect(notice).toContainText('This request was made before Debug mode was on, so its body was not kept.');
  await expect(notice.getByTestId('reload-page-offer')).toHaveCount(0);
  await notice.getByRole('button', { name: 'Open the newer request' }).click();
  await expect(notice).toHaveCount(0);
  await expect(payload).toContainText('John Doe');
});

test('a socket message that is not text is drawn as a window of its rows, each way its toolbar reads it, in a section its row folds', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const preview = windowPage.locator('.dt-ws-preview:visible');
  const way = (name: string) => preview.getByRole('button', { name, exact: true }).click();
  const textRows = preview.locator('.dt-body-rows .dt-body-row');
  /** The view is as tall as its pane and scrolls itself, with fewer rows mounted than it has. */
  const windowed = (view: Locator, row: string) =>
    view.evaluate((el, rowClass) => {
      const pane = el.parentElement;
      const rowPx = el.querySelector(rowClass)?.getBoundingClientRect().height ?? 0;
      return {
        viewScrolls: el.scrollHeight > el.clientHeight + 1,
        paneScrolls: pane !== null && pane.scrollHeight > pane.clientHeight + 1,
        allMounted: el.querySelectorAll(rowClass).length * rowPx >= el.scrollHeight,
      };
    }, row);
  const asWindowed = { viewScrolls: true, paneScrolls: false, allMounted: false };

  // The debugger is on the tab, as the leg before left it.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const socket = new WebSocket(`ws://${location.host}/socket?oh-case=socket-bytes`);
        socket.onmessage = () => resolve();
      }),
  );
  await expect(rowsOf('socket-bytes')).toHaveCount(1);
  await openRow('socket-bytes');
  await openSection('Messages');
  await windowPage.locator('.dt-ws-row:not(.dt-ws-row-header):visible').first().click();

  // Its bytes: 12,500 rows of hex, a window of them mounted.
  await expect(preview.locator('.dt-hex-row').first()).toContainText('00000000');
  expect(await windowed(preview.locator('.dt-hex-viewer'), '.dt-hex-row')).toEqual(asWindowed);

  // Its Base64, cut to the pane's columns, and the last of it once the view is scrolled to its end.
  const base64 = SOCKET_BYTES.toString('base64');
  await way('Base64');
  const columns = ((await textRows.first().textContent()) ?? '').length;
  expect(columns).toBeGreaterThan(20);
  await expect(textRows.first()).toHaveText(base64.slice(0, columns));
  expect(await windowed(preview.locator('.dt-body-rows'), '.dt-body-row')).toEqual(asWindowed);
  await preview.locator('.dt-body-rows').evaluate((view) => {
    view.scrollTop = view.scrollHeight;
  });
  await expect(textRows.last()).toHaveText(base64.slice(-(base64.length % columns || columns)));

  // Its bytes read as UTF-8, from the top again.
  await way('UTF-8');
  await expect(textRows.first()).toBeVisible();
  expect(await preview.locator('.dt-body-rows').evaluate((view) => view.scrollTop)).toBe(0);
  expect(await windowed(preview.locator('.dt-body-rows'), '.dt-body-row')).toEqual(asWindowed);

  await way('Hex Viewer');
  await expect(preview.locator('.dt-hex-row').first()).toContainText('00000000');

  // The section's own row folds it to that row alone, and opens it again.
  const sectionRow = windowPage.getByTestId('stream-section-message').filter({ visible: true });
  await expect(sectionRow).toHaveJSProperty('open', true);
  await sectionRow.locator('summary').click();
  await expect(preview).toHaveCount(0);
  await expect(sectionRow).toHaveJSProperty('open', false);
  await sectionRow.locator('summary').click();
  await expect(preview.locator('.dt-hex-row').first()).toContainText('00000000');
  expect(await windowed(preview.locator('.dt-hex-viewer'), '.dt-hex-row')).toEqual(asWindowed);
});

test('a saved Override request body shows what the next request sends, and "Send again" sends it', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const payload = windowPage.locator('.dt-payload-view:visible');
  const line = windowPage.locator('[data-testid="pending-override-line"]:visible');
  const panes = payload.locator('.dt-body-split-pane');
  const captions = payload.locator('.dt-body-split-label');
  const popover = windowPage.locator('[data-rule-popover-root]');
  const cta = (label: string): Locator =>
    windowPage.locator('.dt-body-override-cta:visible').filter({ hasText: label });
  const post = (body: string) =>
    heldPage.evaluate(
      (text) =>
        fetch('/api/user?oh-case=body-rule', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: text,
        }).then((answer) => answer.text()),
      body,
    );

  // The debugger is on the tab, as the leg before left it. Two POSTs to one address, each with a body of its own.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await post('{"buyer":"John Doe"}');
  await post('{"buyer":"Jane Doe"}');
  await expect(rowsOf('body-rule')).toHaveCount(2);

  // No rule on either: one pane, and the create under it.
  await rowsOf('body-rule').last().locator('.dt-col-name-text').click();
  await openSection('Payload');
  await expect(payload).toContainText('"buyer": "Jane Doe"', { timeout: 10_000 });
  await expect(line).toHaveCount(0);
  await expect(panes).toHaveCount(0);

  // Saved as the second was captured: that request says the rule applies from the next one, and how to see it.
  await cta('Override request body').click();
  await popover.getByRole('button', { name: /Save$/ }).click();
  await expect(popover).toHaveCount(0);
  await expect(line).toContainText(/^The rule “.+” applies from the next request\./);
  await expect(line.getByRole('button')).toHaveText(['Send again', 'Reload page']);
  await expect(captions).toHaveText([/^This request$/, /^Next request · with the rule/]);
  await expect(cta('Edit request body override')).toBeVisible();
  await expect(cta('Override request body')).toHaveCount(0);

  // The first POST sent another body: its own stands beside the one the rule would send.
  await rowsOf('body-rule').first().locator('.dt-col-name-text').click();
  await expect(panes.nth(0)).toContainText('"buyer": "John Doe"', { timeout: 10_000 });
  await expect(panes.nth(1)).toContainText('"buyer": "Jane Doe"', { timeout: 10_000 });

  // "Send again" asks first, a POST; then the page makes the request again, and the rule's body is what arrives.
  await line.getByTestId('send-again').click();
  await windowPage.locator('.dt-send-again-ask:visible').getByRole('button', { name: 'Send again' }).click();
  await expect
    .poll(() => carried.get('body-rule'), { timeout: 10_000 })
    .toEqual(['{"buyer":"John Doe"}', '{"buyer":"Jane Doe"}', '{"buyer":"Jane Doe"}']);
  await expect(rowsOf('body-rule')).toHaveCount(3);
  await expect(line).toContainText('The page has made this request again, with the rule applied.');
  await expect(line.getByTestId('send-again')).toHaveCount(0);

  // The line leads to that request, where the comparison is the real one.
  await line.getByRole('button', { name: 'Open the newer request' }).click();
  await expect(line).toHaveCount(0);
  await expect(payload.locator('.dt-body-dual')).toBeVisible();
  await expect(cta('Edit request body override')).toBeVisible();
});

test('the question’s "Don’t show again", ticked with the yes, has the next press send at once', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const SETTING = 'devpanelNetwork.askBeforeSendAgain';
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const tick = question.getByRole('checkbox', { name: "Don't show again" });
  const stored = (): Promise<unknown> =>
    workbenchPage.evaluate(
      async (key) => (await chrome.storage.local.get('oh.settings.user'))['oh.settings.user']?.[key],
      SETTING,
    );
  // The row's menu, and its "Send only" pressed.
  const sendAgainFromMenu = () => sendOnlyFromMenu('ask-tick');

  // The debugger is on the tab, as the leg before left it: a POST's body is kept, and its "Send again" asks.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=ask-tick', { method: 'POST', body: '{"name":"John Doe"}' }).then((answer) =>
      answer.text(),
    ),
  );
  await expect(rowsOf('ask-tick')).toHaveCount(1);

  // Ticked and cancelled, the tick counts for nothing: nothing is sent, and the question comes back unticked.
  await sendAgainFromMenu();
  await expect(question).toContainText('Send this request again?');
  await expect(tick).not.toBeChecked();
  await tick.check();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);
  await sendAgainFromMenu();
  await expect(tick).not.toBeChecked();
  await expect(rowsOf('ask-tick')).toHaveCount(1);

  // Ticked with the yes: the page makes the request once, and the setting is written off.
  await tick.check();
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);
  await expect(rowsOf('ask-tick')).toHaveCount(2);
  await expect.poll(stored).toBe(false);

  // From then on the press sends at once: no question, and one more request at the server.
  await sendAgainFromMenu();
  await expect(rowsOf('ask-tick')).toHaveCount(3);
  await expect(question).toHaveCount(0);
  expect(carried.get('ask-tick')).toHaveLength(3);

  // The setting turned on again, as its row in Settings turns it, brings the question back.
  await workbenchPage.evaluate(async (key) => {
    const kept = await chrome.storage.local.get('oh.settings.user');
    await chrome.storage.local.set({ 'oh.settings.user': { ...kept['oh.settings.user'], [key]: true } });
  }, SETTING);
  await windowPage.waitForTimeout(500);
  await sendAgainFromMenu();
  await expect(question).toContainText('Send this request again?');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  await expect(rowsOf('ask-tick')).toHaveCount(3);
});

test('a request whose answer has begun and not ended is made again by its page, and the press does not wait for an end', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const BODY = '{"name":"John Doe"}';

  // The debugger is on the tab, as the leg before left it. A POST whose answer begins and does not end.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate((body) => {
    void fetch('/api/user?oh-case=begun-post', { method: 'POST', body })
      .then((answer) => answer.text())
      .catch(() => undefined);
  }, BODY);
  await expect(rowsOf('begun-post')).toHaveCount(1);
  await expect(rowsOf('begun-post')).toContainText('200');
  expect(begun).toHaveLength(1);

  // Its "Send again" is offered while the answer is still coming, and asks first, a POST.
  await sendOnlyFromMenu('begun-post');
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);

  // The page makes the request again with the same body: a second one at the server, a second row, neither ended.
  await expect.poll(() => carried.get('begun-post'), { timeout: 10_000 }).toEqual([BODY, BODY]);
  await expect(rowsOf('begun-post')).toHaveCount(2);

  // Asked by the row alone, the press is answered when the answer begins: the server has ended none of the three.
  const requestId = await rowsOf('begun-post').first().getAttribute('data-row-id');
  expect(await workbench.rpc('sendRequestAgain', { tabId: held.tabId, requestId, confirmed: true })).toEqual({
    ok: true,
    status: 200,
  });
  await expect(rowsOf('begun-post')).toHaveCount(3);
  expect(carried.get('begun-post')).toEqual([BODY, BODY, BODY]);
  expect(begun.map((answer) => answer.writableEnded)).toEqual([false, false, false]);

  // Ended by the server, each ends in the list as it ended: none is marked as interrupted.
  for (const answer of begun) answer.end('"}');
  await windowPage.waitForTimeout(1_000);
  await expect(rowsOf('begun-post').locator('.dt-annot-glyph--warn')).toHaveCount(0);
});

test('a request with no answer yet is made again by its page, with the body its debugger holds', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const tabId = held.tabId;
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const BODY = '{"name":"John Doe"}';
  const setDebugMode = (on: boolean): Promise<void> =>
    workbenchPage.evaluate(async (enabled) => {
      const kept = await chrome.storage.local.get('oh.settings.user');
      await chrome.storage.local.set({
        'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': enabled },
      });
    }, on);
  /** A request the server holds without an answer, made by the page and left to wait. */
  const make = (marker: string, body?: string) =>
    heldPage.evaluate(
      ([name, text]) => {
        void fetch(`/api/user?oh-case=${name}`, text === undefined ? {} : { method: 'POST', body: text })
          .then((answer) => answer.text())
          .catch(() => undefined);
      },
      [marker, body] as const,
    );
  const answerAll = () => {
    for (const waiting of unanswered.splice(0)) {
      waiting.writeHead(200, { 'content-type': 'application/json' }).end('{"name":"John Doe"}');
    }
  };

  // The debugger is on the tab, as the leg before left it. A POST the server does not answer is listed, pending.
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await make('unanswered-post', BODY);
  await expect(rowsOf('unanswered-post')).toHaveCount(1);
  await expect(rowsOf('unanswered-post')).toContainText('(pending)');
  await expect.poll(() => unanswered.length).toBe(1);
  await windowPage.waitForTimeout(300);

  // Its "Send again" is offered with no answer yet, and asks first, a POST.
  await sendOnlyFromMenu('unanswered-post');
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);

  // The page makes it again with the body the debugger handed back: the same one, a second time, at the server.
  await expect.poll(() => carried.get('unanswered-post'), { timeout: 10_000 }).toEqual([BODY, BODY]);
  await expect(rowsOf('unanswered-post')).toHaveCount(2);
  expect(unanswered).toHaveLength(2);
  answerAll();

  // A dedicated worker's POST with no answer yet is its debugger's too: offered, asked about, and made again by
  // the worker with the body the debugger hands back.
  await heldPage.evaluate(() => {
    window.ohWorker = new Worker('/worker.js');
  });
  await windowPage.waitForTimeout(500);
  await heldPage.evaluate((text) => window.ohWorker?.postMessage(['unanswered-by-worker', text]), BODY);
  await expect(rowsOf('unanswered-by-worker')).toHaveCount(1);
  await expect(rowsOf('unanswered-by-worker')).toContainText('(pending)');
  await expect.poll(() => unanswered.length).toBe(1);
  await windowPage.waitForTimeout(300);
  await sendOnlyFromMenu('unanswered-by-worker');
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);
  await expect.poll(() => carried.get('unanswered-by-worker'), { timeout: 10_000 }).toEqual([BODY, BODY]);
  expect(cameFrom.get('unanswered-by-worker')).toEqual([`${origin}/worker.js`, `${origin}/worker.js`]);
  answerAll();
  await heldPage.evaluate(() => window.ohWorker?.terminate());

  // With the debugger off a row holds no body: a GET with no answer is made again from what its row holds.
  await setDebugMode(false);
  await expect.poll(debuggedTabs).toEqual([]);
  await make('unanswered-plain');
  await expect(rowsOf('unanswered-plain')).toHaveCount(1);
  await expect.poll(() => unanswered.length).toBe(1);
  await windowPage.waitForTimeout(300);
  const plain = await rowsOf('unanswered-plain').first().getAttribute('data-row-id');
  // The press is answered when the answer to the request it made begins: it waits here, as that request does.
  const pressed = workbench.rpc('sendRequestAgain', { tabId, requestId: plain });
  await expect(rowsOf('unanswered-plain')).toHaveCount(2);
  // The browser holds a GET behind an unanswered one to the same address, the page's own too, for up to twenty
  // seconds: the request made again goes out once the first is answered.
  await windowPage.waitForTimeout(500);
  expect(carried.get('unanswered-plain')).toHaveLength(1);
  unanswered.shift()?.writeHead(200, { 'content-type': 'application/json' }).end('{"name":"John Doe"}');
  await expect.poll(() => carried.get('unanswered-plain')?.length, { timeout: 10_000 }).toBe(2);
  answerAll();
  expect(await pressed).toEqual({ ok: true, status: 200 });

  // A POST's body was never held: it is not made again, with the yes or without.
  await make('unanswered-plain-post', BODY);
  await expect(rowsOf('unanswered-plain-post')).toHaveCount(1);
  await expect.poll(() => unanswered.length).toBe(1);
  await windowPage.waitForTimeout(300);
  const plainPost = await rowsOf('unanswered-plain-post').first().getAttribute('data-row-id');
  expect(await workbench.rpc('sendRequestAgain', { tabId, requestId: plainPost, confirmed: true })).toEqual({
    ok: false,
    reason: 'body-never-held',
  });
  await windowPage.waitForTimeout(500);
  expect(carried.get('unanswered-plain-post')).toEqual([BODY]);
  answerAll();

  // Debug mode back on, as the leg found it.
  await setDebugMode(true);
  await expect.poll(debuggedTabs).toEqual([tabId]);
});

test('the Payload section shows the body of a request with no answer yet, and says why where it cannot', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const tabId = held.tabId;
  const sections = windowPage.locator('.dt-detail-sections:visible button');
  const payload = windowPage.locator('.dt-payload-view:visible');
  const setDebugMode = (on: boolean): Promise<void> =>
    workbenchPage.evaluate(async (enabled) => {
      const kept = await chrome.storage.local.get('oh.settings.user');
      await chrome.storage.local.set({
        'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': enabled },
      });
    }, on);
  /** A request the server holds without an answer, made by the page and left to wait. */
  const make = (marker: string, body?: string) =>
    heldPage.evaluate(
      ([name, text]) => {
        const init =
          text === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: text };
        void fetch(`/api/user?oh-case=${name}`, init)
          .then((answer) => answer.text())
          .catch(() => undefined);
      },
      [marker, body] as const,
    );
  const answerAll = () => {
    for (const waiting of unanswered.splice(0)) {
      waiting.writeHead(200, { 'content-type': 'application/json' }).end('{"name":"John Doe"}');
    }
  };
  const listed = async (marker: string) => {
    await make(marker, marker.endsWith('get') ? undefined : '{"buyer":"John Doe"}');
    await expect(rowsOf(marker)).toHaveCount(1);
    await expect(rowsOf(marker)).toContainText('(pending)');
    await expect.poll(() => unanswered.length).toBeGreaterThan(0);
    await openRow(marker);
  };

  // The debugger is on the tab, as the leg before left it. A POST the server does not answer: its section is
  // there, and draws the body read from the debugger, laid out, under the request's own content type.
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await listed('unanswered-payload');
  await expect(sections.filter({ hasText: /^Payload$/ })).toHaveCount(1);
  await openSection('Payload');
  await expect(payload).toContainText('Request Body (application/json)');
  await expect(payload).toContainText('"buyer": "John Doe"', { timeout: 10_000 });
  await expect(payload.locator('.dt-body-override-cta').filter({ hasText: 'Override request body' })).toBeVisible();

  // A GET with no answer yet declares no body: no section.
  await listed('unanswered-payload-get');
  await expect(sections.first()).toBeVisible();
  await expect(sections.filter({ hasText: /^Payload$/ })).toHaveCount(0);
  answerAll();

  // A dedicated worker's POST with no answer yet is its debugger's too: its section draws the body read from it.
  await heldPage.evaluate(() => {
    window.ohWorker = new Worker('/worker.js');
  });
  await windowPage.waitForTimeout(500);
  await heldPage.evaluate(() => window.ohWorker?.postMessage(['unanswered-payload-worker', '{"buyer":"John Doe"}']));
  await expect(rowsOf('unanswered-payload-worker')).toHaveCount(1);
  await expect(rowsOf('unanswered-payload-worker')).toContainText('(pending)');
  await expect.poll(() => unanswered.length).toBe(1);
  await openRow('unanswered-payload-worker');
  await openSection('Payload');
  await expect(payload).toContainText('Request Body (application/json)');
  await expect(payload).toContainText('"buyer": "John Doe"', { timeout: 10_000 });
  answerAll();
  await heldPage.evaluate(() => window.ohWorker?.terminate());

  // With the debugger off nothing keeps a body: the section says so, with the way to Debug mode.
  await setDebugMode(false);
  await expect.poll(debuggedTabs).toEqual([]);
  await listed('unanswered-payload-plain');
  await openSection('Payload');
  await expect(payload).toContainText('Request body not kept');
  await expect(payload).toContainText('A request body is kept only with Debug mode on.');
  await expect(payload.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  answerAll();

  // Debug mode back on, as the leg found it.
  await setDebugMode(true);
  await expect.poll(debuggedTabs).toEqual([tabId]);
});

test('a listed request changed by hand is sent once by its page, as the ask naming its row carries it', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const tabId = held.tabId;
  const FIRST = '{"name":"John Doe","total":129.5}';
  const CHANGED = '{"name":"John Doe","total":0}';

  interface Answer {
    ok: boolean;
    status?: number;
    reason?: string;
    url?: string;
    request?: { url: string; method: string; headers: [string, string][]; body: object | null };
  }
  const address = (marker: string): string => `${origin}/api/user?oh-case=${marker}`;

  // The debugger is on the tab, as the leg before left it. A POST of the page's own, with a header it set.
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await heldPage.evaluate(
    (body) =>
      fetch('/api/user?oh-case=edit-first', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-edit': 'first' },
        body,
      }).then((answer) => answer.text()),
    FIRST,
  );
  await expect(rowsOf('edit-first')).toHaveCount(1);
  const requestId = await rowsOf('edit-first').first().getAttribute('data-row-id');

  // The read hands back what the row would be sent again as, and sends nothing.
  let read: Answer = { ok: false };
  await expect(async () => {
    read = await workbench.rpc<Answer>('readRequestToEdit', { tabId, requestId });
    expect(read.ok).toBe(true);
  }).toPass({ timeout: 5_000 });
  expect(read.request).toMatchObject({
    url: `${origin}/api/user?oh-case=edit-first`,
    method: 'POST',
    body: { content: FIRST, encoding: '' },
  });
  const own = new Map((read.request?.headers ?? []).map(([name, value]) => [name.toLowerCase(), value]));
  expect(own.get('content-type')).toBe('application/json');
  expect(own.get('x-edit')).toBe('first');
  expect(own.has('cookie')).toBe(false);
  expect(carried.get('edit-first')).toEqual([FIRST]);

  // Changed by hand: another address, another header, another body, and a cookie typed in.
  const changed = (marker: string, method = 'POST') => ({
    url: address(marker),
    method,
    headers: [
      ['content-type', 'application/json'],
      ['x-edit', 'changed'],
      ['Cookie', 'typed=1'],
    ],
    body: { content: CHANGED, encoding: '' },
  });
  const send = (request: object, confirmed?: boolean): Promise<Answer> =>
    workbench.rpc<Answer>('sendEditedRequest', { tabId, requestId, request, confirmed });

  // It may change something: not without the person's yes, and then once.
  expect(await send(changed('edit-changed'))).toEqual({ ok: false, reason: 'needs-asking' });
  await windowPage.waitForTimeout(500);
  expect(arrivedAs.get('edit-changed')).toBeUndefined();
  expect(await send(changed('edit-changed'), true)).toEqual({ ok: true, status: 200, url: address('edit-changed') });

  // What arrived is the request as changed, with no cookie typed by hand; the first one did not arrive again.
  expect(carried.get('edit-changed')).toEqual([CHANGED]);
  expect(arrivedAs.get('edit-changed')).toEqual([{ method: 'POST', note: 'changed', cookie: null }]);
  expect(carried.get('edit-first')).toEqual([FIRST]);

  // It is listed as a request of the page, and ends in the list as it ended: not marked as interrupted.
  await expect(rowsOf('edit-changed')).toHaveCount(1);
  await expect(rowsOf('edit-changed')).toContainText('200');
  await windowPage.waitForTimeout(1_000);
  await expect(rowsOf('edit-changed').locator('.dt-annot-glyph--warn')).toHaveCount(0);

  // Changed into a GET it asks nothing, and carries no body.
  expect(await send(changed('edit-get', 'GET'))).toEqual({ ok: true, status: 200, url: address('edit-get') });
  expect(carried.get('edit-get')).toEqual(['']);
  expect(arrivedAs.get('edit-get')).toEqual([{ method: 'GET', note: 'changed', cookie: null }]);
  await expect(rowsOf('edit-get')).toHaveCount(1);

  // A reference nothing answers goes out as written.
  const written = await send(
    { ...changed('edit-written', 'GET'), headers: [['x-edit', '{{ohNobodyDefinesThis}}']] },
    true,
  );
  expect(written).toEqual({ ok: true, status: 200, url: address('edit-written') });
  expect(arrivedAs.get('edit-written')).toEqual([{ method: 'GET', note: '{{ohNobodyDefinesThis}}', cookie: null }]);

  // What a page's own code cannot send is refused before the page is asked.
  expect(await send({ ...changed('edit-refused'), url: 'javascript:alert(1)' }, true)).toEqual({
    ok: false,
    reason: 'edit-not-sendable',
  });
  expect(await send({ ...changed('edit-refused'), method: 'CONNECT' }, true)).toEqual({
    ok: false,
    reason: 'edit-not-sendable',
  });

  // The tab loads again: the page that made the row is gone, and nothing is sent in the new one.
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  expect(await send(changed('edit-gone'), true)).toEqual({ ok: false, reason: 'page-gone' });
  expect(await workbench.rpc<Answer>('readRequestToEdit', { tabId, requestId })).toEqual({
    ok: false,
    reason: 'page-gone',
  });
  await windowPage.waitForTimeout(500);
  expect(arrivedAs.get('edit-gone')).toBeUndefined();
  expect(arrivedAs.get('edit-refused')).toBeUndefined();
});

/** A request's copy, in the tab shown: its form above, the details of the request its send made below. */
function copyShown() {
  const copy = windowPage.locator('.dt-editor-tab-panel:visible [data-testid="oh-request-edit"]');
  return {
    copy,
    send: copy.getByTestId('oh-request-edit-send'),
    bar: copy.locator('.dt-storagedoc-toolbar .oh-template-input-editable').first(),
    section: (name: RegExp) => copy.getByRole('tab', { name }),
    hint: copy.getByTestId('oh-request-edit-answer-empty'),
    answer: copy.getByTestId('oh-request-edit-answer'),
    cannot: copy.getByTestId('oh-request-edit-cannot'),
    /** The value of a header the copy lists. */
    headerValue: (name: string) =>
      copy.locator('.editable-grid-row').filter({ hasText: name }).locator('.oh-template-input-editable').nth(1),
    /** The yes of the question a copy asks before it sends what may change something. */
    yes: windowPage.locator('.dt-send-again-ask .ant-btn-primary').filter({ visible: true }),
  };
}

/** Types over a field of the copy. */
async function typeOver(field: Locator, text: string): Promise<void> {
  await field.click();
  await windowPage.keyboard.press('ControlOrMeta+A');
  await windowPage.keyboard.insertText(text);
}

/** Types over the copy's body. */
async function typeOverBody(copy: Locator, text: string): Promise<void> {
  const editor = copy.locator('.monaco-editor').first();
  await editor.waitFor({ state: 'visible', timeout: 15_000 });
  await editor.click();
  await windowPage.keyboard.press('ControlOrMeta+A');
  await windowPage.keyboard.press('Backspace');
  await windowPage.keyboard.insertText(text);
}

test('"Edit and Send again" in a row’s menu opens the request’s copy, and the page sends it as changed', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const FIRST = '{"name":"John Doe","total":129.5}';
  const CHANGED = '{"name":"John Doe","total":1}';
  const ADDRESS = `${origin}/api/user?oh-case=copy-post`;
  const { copy, send, bar, section, hint, answer, headerValue, yes } = copyShown();
  const pill = windowPage.locator('.dt-editor-tab.active');
  const fontOf = (shown: Locator): Promise<string> => shown.first().evaluate((node) => getComputedStyle(node).fontSize);

  // The debugger is on the tab, as the leg before left it. A POST of the page's own, with a header it set.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(
    (body) =>
      fetch('/api/user?oh-case=copy-post', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-edit': 'first' },
        body,
      }).then((answered) => answered.text()),
    FIRST,
  );
  await expect(rowsOf('copy-post')).toHaveCount(1);
  // The row has ended by now: a request still in flight is greyed.
  await windowPage.waitForTimeout(500);

  // The first option opens the copy in a tab of its own, as the request stands, and sends nothing.
  const ways = await sendAgainWays('copy-post');
  await ways.getByRole('button', { name: 'Edit and Send again' }).click();
  await expect(windowPage.locator('.dt-ctx-menu')).toHaveCount(0);
  await expect(send).toBeVisible({ timeout: 15_000 });
  await expect(pill).toContainText('EDIT');
  await expect(bar).toHaveText(ADDRESS);
  await expect(hint).toHaveText('The response shows here once the request is sent.');
  await windowPage.waitForTimeout(500);
  expect(carried.get('copy-post')).toEqual([FIRST]);

  // Under the address the copy's two panes fill its height: the lower one takes all the upper one leaves.
  const split = await copy.locator('.dt-stacked-split').boundingBox();
  const lower = await copy.locator('.dt-stacked-split > .dt-stacked-split-pane').last().boundingBox();
  if (!split || !lower) throw new Error('the copy’s two panes are not drawn');
  expect(Math.abs(split.y + split.height - (lower.y + lower.height))).toBeLessThan(1);

  // The copy is drawn at the size of the request's own tab.
  await section(/Headers/).click();
  await expect(headerValue('x-edit')).toHaveText('first');
  expect(await fontOf(bar)).toBe('11px');
  expect(await fontOf(send)).toBe('11px');
  expect(await fontOf(copy.locator('.ant-tabs-tab'))).toBe('11px');
  expect(await fontOf(headerValue('x-edit'))).toBe('11px');

  // A header and the body changed by hand: the tab says it holds changes not sent.
  await typeOver(headerValue('x-edit'), 'changed');
  await section(/Body/).click();
  await typeOverBody(copy, CHANGED);
  await expect(pill.locator('.dt-editor-tab-dirty')).toHaveCount(1);

  // Send asks first, a POST; with the yes the page makes the request once, as changed.
  await send.click();
  await expect(yes).toBeVisible();
  expect(carried.get('copy-post')).toEqual([FIRST]);
  await yes.click();
  await expect.poll(() => carried.get('copy-post'), { timeout: 10_000 }).toEqual([FIRST, CHANGED]);
  expect(arrivedAs.get('copy-post')?.map((each) => [each.method, each.note])).toEqual([
    ['POST', 'first'],
    ['POST', 'changed'],
  ]);

  // The request the send made is listed, and its details stand under the copy, with their own "Send again".
  await expect(rowsOf('copy-post')).toHaveCount(2);
  await expect(answer).toBeVisible({ timeout: 10_000 });
  await expect(hint).toHaveCount(0);
  await expect(answer).toContainText(ADDRESS);
  await expect(answer).toContainText('200');
  await expect(answer.getByTestId('send-again-menu')).toHaveText('Send again ▾');
  await expect(pill.locator('.dt-editor-tab-dirty')).toHaveCount(0);

  // Changed again and not sent, the copy asks before it closes; closed, its changes are dropped.
  await typeOver(bar, `${ADDRESS}&gift=yes`);
  await expect(pill.locator('.dt-editor-tab-dirty')).toHaveCount(1);
  await pill.locator('.dt-editor-tab-close').click();
  const guard = windowPage.locator('.ant-modal-confirm');
  await expect(guard).toContainText('Close this copy?');
  await expect(guard).toContainText('has changes that were not sent.');
  await guard.getByRole('button', { name: 'Close tab' }).click();
  await expect(guard).toHaveCount(0);
  await expect(copy).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  expect(carried.get('copy-post')).toHaveLength(2);
});

test('"Send again ▾" ends the row of sections on every section, opens the same two options, and stays grey with the reason where a request cannot be sent', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const BODY = '{"name":"John Doe"}';
  const general = windowPage.locator('.dt-headers-pane:visible details.dt-section').first();
  const strip = windowPage.locator('.dt-detail-sections:visible');
  const actions = windowPage.getByTestId('request-actions').filter({ visible: true });
  const button = actions.getByTestId('send-again-menu');
  const create = actions.locator('.dt-create-api');
  const options = actions.getByRole('menuitem');
  const why = actions.getByTestId('send-again-menu-why');
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const { send, bar } = copyShown();
  const openHeadersOf = async (row: Locator) => {
    await row.locator('.dt-col-name-text').click();
    await openSection('Headers');
    await expect(button).toHaveText('Send again ▾');
    // It leads with the triangle the copy's Send carries.
    await expect(button.locator('.anticon-caret-right')).toHaveCount(1);
  };

  // The debugger is on the tab, as the leg before left it. A GET of the page's own, opened on its Headers.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() => window.ohRequest('bar-get'));
  await expect(rowsOf('bar-get')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await openHeadersOf(rowsOf('bar-get').first());

  // The two buttons end the row of sections: "Send again ▾" left of "Create API request", on its line. The
  // General line holds neither.
  const session = await context.newCDPSession(windowPage);
  const sized = (width: number) =>
    session.send('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false });
  await sized(1512);
  await expect(create).toHaveText('Create API request');
  const row = await strip.boundingBox();
  const place = await button.boundingBox();
  const beside = await create.boundingBox();
  if (!row || !place || !beside) throw new Error('a button of the row of sections is not drawn');
  expect(place.x + place.width).toBeLessThanOrEqual(beside.x);
  expect(Math.abs(place.y - beside.y)).toBeLessThan(2);
  expect(row.x + row.width - (beside.x + beside.width)).toBeLessThan(16);
  await expect(actions).not.toHaveClass(/dt-detail-actions--marks/);
  await expect(general.getByTestId('send-again-menu')).toHaveCount(0);
  await expect(general.getByRole('button', { name: 'Create API request' })).toHaveCount(0);

  // They stand there on every section, and the options open on top of the section under the row.
  for (const section of ['Payload', 'Preview', 'Response', 'Headers']) {
    await openSection(section);
    await expect(button).toHaveText('Send again ▾');
    await expect(create).toHaveText('Create API request');
    await button.click();
    await expectOptionsOnTop(actions.getByRole('menu'));
    await button.click();
    await expect(options).toHaveCount(0);
  }

  // In a narrow window the sections' names leave the two labels no room: the buttons are their marks alone, whole
  // in the row, and "Send again" says its name on hover. With the room back the labels are back.
  const labelWidths = () =>
    actions
      .locator('.dt-detail-action-label')
      .evaluateAll((labels) => labels.map((each) => each.getBoundingClientRect().width));
  await sized(860);
  await expect(actions).toHaveClass(/dt-detail-actions--marks/);
  await expect(button).toHaveAttribute('title', 'Send again');
  expect(await labelWidths()).toEqual([0, 0]);
  const narrow = await strip.boundingBox();
  const mark = await create.boundingBox();
  if (!narrow || !mark) throw new Error('the row of sections is not drawn');
  expect(mark.x + mark.width).toBeLessThanOrEqual(narrow.x + narrow.width);
  // The marks stay: what is read does not turn on what is drawn.
  await windowPage.waitForTimeout(300);
  await expect(actions).toHaveClass(/dt-detail-actions--marks/);
  await button.click();
  await expect(options).toHaveText(['Edit and Send again', 'Send only']);
  await button.click();
  await session.send('Emulation.clearDeviceMetricsOverride');
  await sized(1512);
  await expect(actions).not.toHaveClass(/dt-detail-actions--marks/);
  expect((await labelWidths()).every((width) => width > 0)).toBe(true);
  await session.send('Emulation.clearDeviceMetricsOverride');
  await session.detach();

  // Folded, a section is its line alone, and the line of the next section stands right under it: the options of
  // "More ▾" open on top of that line, none under it.
  const fold = (section: Locator) => section.locator('> summary').click({ position: { x: 5, y: 9 } });
  await fold(general);
  await expect(general).toHaveJSProperty('open', false);
  const more = general
    .locator('.dt-header-cta-dropdown')
    .filter({ has: windowPage.getByRole('button', { name: 'More ▾' }) });
  await more.getByRole('button', { name: 'More ▾' }).click();
  await expectOptionsOnTop(more.getByRole('menu'));
  await more.getByRole('button', { name: 'More ▾' }).click();
  await expect(options).toHaveCount(0);
  await fold(general);
  await expect(general).toHaveJSProperty('open', true);
  // A folded header section's "Copy ▾" opens the same way over the section after it.
  const responseHeaders = windowPage.locator('.dt-headers-pane:visible details.dt-section').nth(1);
  const copyMenu = responseHeaders.locator('.dt-header-section-copy');
  await fold(responseHeaders);
  await expect(responseHeaders).toHaveJSProperty('open', false);
  await copyMenu.getByRole('button').first().click();
  await expectOptionsOnTop(copyMenu.getByRole('menu'));
  await copyMenu.getByRole('button').first().click();
  await fold(responseHeaders);
  await expect(responseHeaders).toHaveJSProperty('open', true);

  // A press opens the two options; "Send only" sends a GET at once.
  await expect(options).toHaveCount(0);
  await button.click();
  await expect(options).toHaveText(['Edit and Send again', 'Send only']);
  await actions.getByTestId('send-again-menu-only').click();
  await expect(options).toHaveCount(0);
  await expect(rowsOf('bar-get')).toHaveCount(2);
  await expect(question).toHaveCount(0);

  // For a POST "Send only" asks first, from the button: Cancel sends nothing, the yes sends it once.
  await heldPage.evaluate(
    (body) => fetch('/api/user?oh-case=bar-post', { method: 'POST', body }).then((answered) => answered.text()),
    BODY,
  );
  await expect(rowsOf('bar-post')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await openHeadersOf(rowsOf('bar-post').first());
  await button.click();
  await actions.getByTestId('send-again-menu-only').click();
  await expect(question).toContainText('Send this request again?');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  expect(carried.get('bar-post')).toEqual([BODY]);
  await button.click();
  await actions.getByTestId('send-again-menu-only').click();
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);
  await expect.poll(() => carried.get('bar-post'), { timeout: 10_000 }).toEqual([BODY, BODY]);
  await expect(rowsOf('bar-post')).toHaveCount(2);

  // "Edit and Send again" opens the request's copy, and sends nothing.
  await button.click();
  await actions.getByTestId('send-again-menu-edit').click();
  await expect(send).toBeVisible({ timeout: 15_000 });
  await expect(bar).toHaveText(`${origin}/api/user?oh-case=bar-post`);
  await windowPage.waitForTimeout(500);
  expect(carried.get('bar-post')).toHaveLength(2);

  // Once the tab has loaded another page the button stays, grey: its press opens the card that says why.
  await heldPage.reload();
  await heldPage.waitForLoadState('load');
  await openHeadersOf(rowsOf('bar-post').first());
  await expect(button).toHaveClass(/dt-send-again-cannot/);
  await expect(why).toHaveCount(0);
  await button.click();
  await expect(why).toHaveText('The page that made this request is gone, so it cannot be sent again.');
  await expect(options).toHaveCount(0);
  await button.click();
  await expect(why).toHaveCount(0);

  // The page's own document was never the page's code to send: grey the same way.
  await openHeadersOf(
    windowPage
      .locator('.dt-row')
      .filter({ has: windowPage.getByText('typed', { exact: true }) })
      .last(),
  );
  await expect(button).toHaveClass(/dt-send-again-cannot/);
  await button.click();
  await expect(why).toHaveText('Only a fetch or an XHR made by the code of the page is sent again.');
  await button.click();
  await expect(why).toHaveCount(0);
  expect(carried.get('bar-post')).toHaveLength(2);
  expect(carried.get('bar-get')).toHaveLength(2);
});

test('a reference typed into a request’s copy is filled in at the send, and a send that is refused says why under the copy', async () => {
  test.setTimeout(90_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const { copy, send, bar, section, answer, cannot, headerValue, yes } = copyShown();
  const openCopyOf = async (marker: string) => {
    const ways = await sendAgainWays(marker);
    await ways.getByRole('button', { name: 'Edit and Send again' }).click();
    await expect(send).toBeVisible({ timeout: 15_000 });
    await expect(bar).toContainText(`oh-case=${marker}`);
  };

  // The person's values: an environment that is the active one, a workspace variable, a vault entry.
  const variable = (uid: string, name: string, value: string) => ({ uid, name, value, type: 'default' as const });
  const imported = await workbench.rpc<{ success: boolean; error?: string }>('importWorkspace', {
    incoming: {
      kind: 'workspace-export',
      schemaVersion: 5,
      exportFormatVersion: 1,
      exportId: 'ohrefexp',
      exportedAt: '2026-01-01T00:00:00.000Z',
      source: { app: 'extension', appVersion: '2026.1.0', platform: 'chrome' },
      scope: 'workspace',
      workspace: { uid: 'ohrefwsp', name: 'Copy references' },
      entities: {
        collections: [],
        folders: [],
        rules: [],
        requests: [],
        templates: [],
        environments: [
          {
            schemaVersion: 5,
            uid: 'ohrefenv',
            name: 'Copy references',
            variables: [variable('ohrefva1', 'orderState', 'closed'), variable('ohrefva2', 'customerName', 'John Doe')],
          },
        ],
        workspaceVars: { schemaVersion: 5, variables: [variable('ohrefva3', 'clientName', 'web-2')] },
        liveWorkflows: [],
        liveVariables: [],
        specs: [],
        vault: {
          schemaVersion: 5,
          secrets: [{ uid: 'ohrefsec', kind: 'string', name: 'apiKey', value: 'k-john-doe' }],
        },
      },
      meta: {
        redactions: { vault: 'plaintext', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
        counts: {
          rules: 0,
          requests: 0,
          environments: 1,
          liveWorkflows: 0,
          liveVariables: 0,
          templates: 0,
          secrets: 1,
          specs: 0,
        },
      },
    },
    strategies: {},
    target: { mode: 'current' },
    sourceHash: 'sha256:copy-references-seed',
  });
  expect(imported.success, imported.error).toBe(true);
  const listed = await workbench.rpc<{ environments: Array<{ uid: string; name: string }> }>('listEnvironments');
  const environment = listed.environments.find((each) => each.name === 'Copy references')?.uid;
  if (!environment) throw new Error('the seeded environment did not land');
  const { workspace } = await workbench.rpc<{ workspace: { id: string } }>('getActiveWorkspace');
  await workbenchPage.evaluate(({ key, value }) => chrome.storage.local.set({ [key]: value }), {
    key: `oh.ws.${workspace.id}.activeEnvironmentId`,
    value: environment,
  });
  await expect
    .poll(
      async () => (await workbench.rpc<{ activeEnvironmentId: string | null }>('listEnvironments')).activeEnvironmentId,
    )
    .toBe(environment);

  // The debugger is on the tab, as the leg before left it. A GET and a POST of the page's own.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=ref-get&state=open', { headers: { 'x-edit': 'first' } }).then((answered) =>
      answered.text(),
    ),
  );
  await heldPage.evaluate(() =>
    fetch('/api/user?oh-case=ref-post', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"customer":"nobody yet"}',
    }).then((answered) => answered.text()),
  );
  await expect(rowsOf('ref-get')).toHaveCount(1);
  await expect(rowsOf('ref-post')).toHaveCount(1);
  await windowPage.waitForTimeout(500);

  // A GET: an environment's value in the address and a workspace variable in a header arrive filled in, and a
  // reference nothing answers goes out as written — the tab that holds it is marked.
  await openCopyOf('ref-get');
  await typeOver(bar, `${origin}/api/user?oh-case=ref-get&state={{orderState}}&q={{nope}}`);
  await section(/Headers/).click();
  await typeOver(headerValue('x-edit'), '{{clientName}}');
  await expect(
    copy.locator('.ant-tabs-tab').filter({ has: windowPage.getByTestId('oh-section-unresolved') }),
  ).toHaveText([/^Params/]);
  await send.click();
  await expect
    .poll(() => addressOf.get('ref-get'), { timeout: 10_000 })
    .toEqual(['/api/user?oh-case=ref-get&state=open', '/api/user?oh-case=ref-get&state=closed&q={{nope}}']);
  expect(arrivedAs.get('ref-get')?.map((each) => each.note)).toEqual(['first', 'web-2']);
  // The request the send made is found under the address that went out: its details stand under the copy.
  await expect(answer).toBeVisible({ timeout: 10_000 });
  await expect(answer).toContainText('state=closed&q={{nope}}');
  await expect(rowsOf('ref-get')).toHaveCount(2);

  // A POST: the body typed with an environment's value and a vault entry's arrives with both.
  await openCopyOf('ref-post');
  await section(/Body/).click();
  await typeOverBody(copy, '{"customer":"{{customerName}}","key":"{{vault.apiKey}}"}');
  await send.click();
  await yes.click();
  await expect
    .poll(() => carried.get('ref-post'), { timeout: 10_000 })
    .toEqual(['{"customer":"nobody yet"}', '{"customer":"John Doe","key":"k-john-doe"}']);
  await expect(answer).toBeVisible({ timeout: 10_000 });
  await answer
    .locator('.dt-detail-sections button')
    .filter({ hasText: /^Payload$/ })
    .click();
  await expect(answer).toContainText('k-john-doe', { timeout: 10_000 });

  // An address a page may not send to: no request is made, and the lower half says why.
  await typeOver(bar, 'ftp://127.0.0.1/api/user?oh-case=ref-refused');
  await send.click();
  await yes.click();
  await expect(cannot).toContainText(
    'The page cannot send this request as it is written: its address, its method or a header is not one a page may send.',
  );
  await expect(answer).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  expect(arrivedAs.get('ref-refused')).toBeUndefined();
  expect(carried.get('ref-post')).toHaveLength(2);
});

test('a request in flight when Debug mode is turned on ends with its status, and one in flight when it is turned off says its end is not known', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const tabId = held.tabId;
  const setDebugMode = (on: boolean): Promise<void> =>
    workbenchPage.evaluate(async (enabled) => {
      const kept = await chrome.storage.local.get('oh.settings.user');
      await chrome.storage.local.set({
        'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': enabled },
      });
    }, on);
  /** A request made by the page and left to wait: the server holds it, by its marker. */
  const make = (marker: string) =>
    heldPage.evaluate((name) => {
      void fetch(`/api/user?oh-case=${name}`)
        .then((answer) => answer.text())
        .catch(() => undefined);
    }, marker);
  const answerAll = () => {
    for (const waiting of unanswered.splice(0)) {
      waiting.writeHead(200, { 'content-type': 'application/json' }).end('{"name":"John Doe"}');
    }
    for (const answering of begun.splice(0)) answering.end('"}');
  };
  const letGo = /Debug mode stopped watching this tab/;
  const mark = (marker: string) => rowsOf(marker).getByRole('button', { name: 'Not followed to its end' });

  // Debug mode off, and a request the server does not answer: listed, pending.
  await setDebugMode(false);
  await expect.poll(debuggedTabs).toEqual([]);
  await make('unanswered-into-debug');
  await expect(rowsOf('unanswered-into-debug')).toHaveCount(1);
  await expect(rowsOf('unanswered-into-debug')).toContainText('(pending)');
  await expect.poll(() => unanswered.length).toBe(1);

  // Turned on with the request in flight, and answered after: its row ends with the status, as any other.
  await setDebugMode(true);
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await windowPage.waitForTimeout(300);
  await expect(rowsOf('unanswered-into-debug')).toContainText('(pending)');
  answerAll();
  await expect(rowsOf('unanswered-into-debug')).toContainText('200');
  await expect(rowsOf('unanswered-into-debug')).not.toContainText(/pending/i);
  await expect(mark('unanswered-into-debug')).toHaveCount(0);

  // Made with Debug mode on: one with no answer, one whose answer has begun.
  await make('unanswered-out-of-debug');
  await make('begun-out-of-debug');
  await expect(rowsOf('unanswered-out-of-debug')).toContainText('(pending)');
  await expect(rowsOf('begun-out-of-debug')).toContainText('200');
  await expect.poll(() => unanswered.length).toBe(1);
  await expect.poll(() => begun.length).toBe(1);
  await windowPage.waitForTimeout(300);

  // Turned off with both in flight: nothing hears how they end, and neither stays pending.
  await setDebugMode(false);
  await expect.poll(debuggedTabs).toEqual([]);
  const silent = rowsOf('unanswered-out-of-debug');
  await expect(silent.getByTitle(letGo)).toHaveText(['(unknown)', '(unknown)']);
  await expect(silent).not.toContainText(/pending/i);
  await expect(mark('unanswered-out-of-debug')).toHaveCount(1);
  const answering = rowsOf('begun-out-of-debug');
  await expect(answering).toContainText('200');
  await expect(answering).not.toContainText(/pending/i);
  await expect(mark('begun-out-of-debug')).toHaveCount(1);

  // Answered now, they read the same: the answer came with nobody watching.
  answerAll();
  await windowPage.waitForTimeout(1_000);
  await expect(silent.getByTitle(letGo)).toHaveText(['(unknown)', '(unknown)']);
  await expect(mark('begun-out-of-debug')).toHaveCount(1);

  // The request's Headers say why, in a sentence, and their Status Code line reads as the list does.
  await openRow('unanswered-out-of-debug');
  await openSection('Headers');
  await expect(
    windowPage.locator('.dt-header-insights:visible').filter({ hasText: 'Not followed to its end' }),
  ).toContainText(
    'Debug mode stopped watching this tab while this request was still in flight, so how it ended was never recorded.',
  );
  await expect(windowPage.locator('.dt-kv:visible').filter({ hasText: 'Status Code' })).toContainText('(unknown)');

  // Debug mode back on, as the leg found it: a row let go of stays as it read.
  await setDebugMode(true);
  await expect.poll(debuggedTabs).toEqual([tabId]);
  await expect(silent.getByTitle(letGo)).toHaveText(['(unknown)', '(unknown)']);
});

test('a Response opened while its answer is still arriving shows the whole answer, pretty printed, once it has ended', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const view = windowPage.locator('.dt-response-view:visible');
  const lines = view.locator('.view-lines');
  const toggle = view.locator('.dt-response-toolbar-btn').first();

  // The debugger is on the tab, as the leg before left it. An answer that begins and does not end.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() => {
    void fetch('/api/user?oh-case=begun-then-whole')
      .then((answer) => answer.text())
      .catch(() => undefined);
  });
  await expect(rowsOf('begun-then-whole')).toContainText('200');
  await expect.poll(() => begun.length).toBe(1);
  await windowPage.waitForTimeout(300);

  // Opened now, its Response is what has arrived: not a whole body, so drawn as sent.
  await openRow('begun-then-whole');
  await openSection('Response');
  await expect(lines).toContainText('{"name":"John Doe","case":"', { timeout: 15_000 });
  await expect(toggle).toHaveAttribute('title', 'Shown as sent: this body cannot be pretty printed');

  // The answer ends: the whole body takes its place, laid out, with nothing pressed.
  for (const answering of begun.splice(0)) answering.end('ended"}');
  await expect(toggle).toHaveAttribute('title', 'Pretty print', { timeout: 10_000 });
  await expect(toggle).toHaveClass(/active/);
  await expect(lines).toContainText('"ended"');
  await expect(lines.locator('.view-line')).toHaveCount(4);
});

test('under a copy, "Jump to request" stands at the right of the sections and shows the request in its own tab', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const { copy, send, answer } = copyShown();
  const jump = windowPage.getByTestId('jump-to-request').filter({ visible: true });

  // A GET of the page's own, its copy opened and sent as it is: the request the send made stands under the copy.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() => window.ohRequest('jump-get'));
  await expect(rowsOf('jump-get')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  const ways = await sendAgainWays('jump-get');
  await ways.getByRole('button', { name: 'Edit and Send again' }).click();
  await expect(send).toBeVisible({ timeout: 15_000 });
  await send.click();
  await expect(answer).toBeVisible({ timeout: 10_000 });
  await expect(rowsOf('jump-get')).toHaveCount(2);

  // The button ends the row of sections, right of the last of them.
  await expect(jump).toHaveText('Jump to request');
  const sections = answer.locator('.dt-detail-sections');
  const row = await sections.boundingBox();
  const last = await sections.getByRole('tab').last().boundingBox();
  const place = await jump.boundingBox();
  if (!row || !last || !place) throw new Error('the row of sections is not drawn');
  expect(place.x).toBeGreaterThan(last.x + last.width);
  expect(row.x + row.width - (place.x + place.width)).toBeLessThan(16);
  expect(place.y).toBeGreaterThanOrEqual(row.y);
  expect(place.y + place.height).toBeLessThanOrEqual(row.y + row.height);

  // A press shows the request the send made in its own tab: the copy steps back, and the button is not drawn there.
  await jump.click();
  await expect(copy).toHaveCount(0);
  await expect(windowPage.locator('.dt-detail-sections:visible')).toHaveCount(1);
  await expect(jump).toHaveCount(0);
  await openSection('Headers');
  await expect(windowPage.locator('.dt-headers-pane:visible')).toContainText('oh-case=jump-get');
});

test('a message written by hand is sent on the page’s socket after its question, and one handed to the page is heard there and listed as handed over — as text, and as the bytes of a binary message', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const view = windowPage.locator('.dt-ws-view:visible');
  const section = windowPage.getByTestId('stream-section-send').filter({ visible: true });
  const composer = windowPage.getByTestId('stream-send').filter({ visible: true });
  const editor = composer.locator('.monaco-editor').first();
  const send = composer.getByTestId('stream-send-button');
  const question = windowPage.locator('.dt-send-again-ask:visible');
  const rows = view.locator('.dt-ws-row:not(.dt-ws-row-header)');
  const SAID = '{"type":"say","by":"John Doe"}';
  const TICK = '{"type":"tick","for":"John Doe"}';
  const HEX = '00ff10 4a6f';
  const BYTES = '00ff104a6f';
  const format = composer.getByTestId('stream-send-format');
  const spelling = composer.getByTestId('stream-send-binary-encoding');
  const why = composer.getByTestId('stream-send-why');

  // The page opens a socket its server says nothing on, and writes down what it hears on it: a text
  // message as it is, a binary one as what it arrived as and its bytes in hex.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.ohHeard = [];
        const socket = new WebSocket(`ws://${location.host}/socket?oh-case=socket-said`);
        const hex = (bytes: ArrayBuffer) =>
          Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
        socket.onmessage = (event) => {
          const data: unknown = event.data;
          const heard = (said: string) => window.ohHeard?.push({ data: said, trusted: event.isTrusted });
          if (data instanceof Blob) void data.arrayBuffer().then((bytes) => heard(`blob ${hex(bytes)}`));
          else heard(data instanceof ArrayBuffer ? `buffer ${hex(data)}` : String(data));
        };
        socket.onopen = () => resolve();
        window.ohSocket = socket;
      }),
  );
  await expect(rowsOf('socket-said')).toHaveCount(1);
  await openRow('socket-said');
  await openSection('Messages');

  // Nothing is listed yet: the sentence stands under the bar, with the composer folded under "Message".
  await expect(view.getByText('No WebSocket frames exchanged yet.')).toBeVisible();
  await expect(view.locator('.dt-stream-toolbar .dt-btn')).toHaveText(['Send message', 'Override message']);
  await expect(section).toHaveJSProperty('open', false);

  // "Send message" unfolds it, with the cursor in its editor.
  await view.getByTestId('stream-send-open').click();
  await expect(section).toHaveJSProperty('open', true);
  await editor.waitFor({ state: 'visible', timeout: 15_000 });
  await expect.poll(() => editor.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await windowPage.keyboard.insertText(SAID);

  // To the server it asks first: Cancel sends nothing, the yes has the page's own socket send it.
  await expect(composer.getByTestId('stream-send-to')).toHaveValue('server');
  await send.click();
  await expect(question).toContainText('Send this message?');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  expect(saidToServer).toEqual([]);
  await send.click();
  await question.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(question).toHaveCount(0);
  await expect.poll(() => saidToServer).toEqual([SAID]);
  // It is listed as every message the page sends, by the debugger that watches the socket.
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveClass(/dt-ws-row--send/);
  await expect(rows.first()).not.toHaveClass(/dt-ws-row--synthetic/);
  await expect(rows.first().locator('.dt-ws-data')).toHaveText(SAID);
  expect(await heldPage.evaluate(() => window.ohHeard)).toEqual([]);

  // To the page it asks nothing: the page hears it on its socket, and the server reads nothing.
  await editor.click();
  await windowPage.keyboard.press('ControlOrMeta+A');
  await windowPage.keyboard.press('Backspace');
  await windowPage.keyboard.insertText(TICK);
  await composer.getByTestId('stream-send-to').selectOption('page');
  await send.click();
  await expect.poll(() => heldPage.evaluate(() => window.ohHeard)).toEqual([{ data: TICK, trusted: false }]);
  await expect(question).toHaveCount(0);
  // It is listed here, in italics, as handed over from here, with no rule's dot.
  await expect(rows).toHaveCount(2);
  await expect(rows.last()).toHaveClass(/dt-ws-row--recv/);
  await expect(rows.last()).toHaveClass(/dt-ws-row--synthetic/);
  await expect(rows.last().locator('.dt-ws-data')).toHaveText(TICK);
  await expect(rows.last()).toHaveAttribute('title', 'Handed to the page from here: it never crossed the wire');
  await expect(rows.last().locator('.dt-fire-dot')).toHaveCount(0);
  await windowPage.waitForTimeout(500);
  expect(saidToServer).toEqual([SAID]);

  // A second message to the server goes on the socket found for the first.
  await composer.getByTestId('stream-send-to').selectOption('server');
  await send.click();
  await question.getByRole('button', { name: 'Send', exact: true }).click();
  await expect.poll(() => saidToServer).toEqual([SAID, TICK]);
  await expect(rows).toHaveCount(3);

  // Read as "Binary", what is typed spells bytes: while it spells none Send is grey and says which
  // spelling it is not.
  await expect(spelling).toHaveCount(0);
  await format.click();
  await windowPage.getByRole('menuitem', { name: 'Binary' }).click();
  await expect(spelling).toContainText('Base64');
  await expect(send).toBeDisabled();
  await expect(why).toHaveText('Not valid Base64.');
  await spelling.click();
  await windowPage.getByRole('menuitem', { name: 'Hexadecimal' }).click();
  await expect(why).toHaveText('Not valid hexadecimal.');
  await expect(send).toBeDisabled();

  // Spelled in hex they go to the server as one binary message, after the question, and are listed as
  // every binary message the page sends.
  await editor.click();
  await windowPage.keyboard.press('ControlOrMeta+A');
  await windowPage.keyboard.press('Backspace');
  await windowPage.keyboard.insertText(HEX);
  await expect(why).toHaveCount(0);
  await send.click();
  await expect(question).toContainText('Send this message?');
  await question.getByRole('button', { name: 'Send', exact: true }).click();
  await expect.poll(() => bytesToServer).toEqual([BYTES]);
  expect(saidToServer).toEqual([SAID, TICK]);
  await expect(rows).toHaveCount(4);
  await expect(rows.last()).toHaveClass(/dt-ws-row--send/);
  await expect(rows.last()).not.toHaveClass(/dt-ws-row--synthetic/);
  await expect(rows.last().locator('.dt-ws-data')).toHaveText('Binary Message');
  await expect(rows.last().locator('.dt-ws-len')).toHaveText('5 B');

  // Handed to the page they arrive as its socket has binary messages: a blob until it is told, then a
  // buffer. Nothing is asked, and the server reads neither.
  await composer.getByTestId('stream-send-to').selectOption('page');
  await send.click();
  await expect
    .poll(() => heldPage.evaluate(() => window.ohHeard?.at(-1)))
    .toEqual({ data: `blob ${BYTES}`, trusted: false });
  await heldPage.evaluate(() => {
    if (window.ohSocket) window.ohSocket.binaryType = 'arraybuffer';
  });
  await send.click();
  await expect
    .poll(() => heldPage.evaluate(() => window.ohHeard?.at(-1)))
    .toEqual({ data: `buffer ${BYTES}`, trusted: false });
  await expect(question).toHaveCount(0);
  // Each is listed as a binary message of its size, handed over from here.
  await expect(rows).toHaveCount(6);
  await expect(view.locator('.dt-ws-row--synthetic')).toHaveCount(3);
  await expect(rows.last()).toHaveClass(/dt-ws-row--synthetic/);
  await expect(rows.last().locator('.dt-ws-data')).toHaveText('Binary Message');
  await expect(rows.last().locator('.dt-ws-len')).toHaveText('5 B');
  await expect(rows.last()).toHaveAttribute('title', 'Handed to the page from here: it never crossed the wire');
  await windowPage.waitForTimeout(500);
  expect(bytesToServer).toEqual([BYTES]);
  expect(await heldPage.evaluate(() => window.ohHeard?.length)).toBe(3);

  // Once the socket has closed Send is grey and says so, with what was typed still there.
  await heldPage.evaluate(() => window.ohSocket?.close());
  await expect(why).toHaveText('This socket has closed.');
  await expect(send).toBeDisabled();
  await expect(editor.locator('.view-line').first()).toHaveText(HEX);
});

test('an event written by hand is handed to the page’s event stream with its type and its id, heard there and listed as handed over', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const view = windowPage.locator('.dt-sse-view:visible');
  const section = windowPage.getByTestId('stream-section-send').filter({ visible: true });
  const composer = windowPage.getByTestId('stream-send').filter({ visible: true });
  const editor = composer.locator('.monaco-editor').first();
  const type = composer.getByTestId('stream-send-event-type');
  const id = composer.getByTestId('stream-send-event-id');
  const send = composer.getByTestId('stream-send-button');
  const rows = view.locator('.dt-sse-row:not(.dt-sse-row-header)');
  const ORDER = '{"total":129.5,"by":"John Doe"}';
  const typeOver = async (text: string) => {
    await editor.click();
    await windowPage.keyboard.press('ControlOrMeta+A');
    await windowPage.keyboard.press('Backspace');
    await windowPage.keyboard.insertText(text);
  };

  // The page opens an event stream its server says nothing on, and writes down what it hears on it.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.ohHeardEvents = [];
        const stream = new EventSource('/events?oh-case=stream-quiet');
        for (const heard of ['message', 'order']) {
          stream.addEventListener(heard, (event) =>
            window.ohHeardEvents?.push({
              type: event.type,
              id: event.lastEventId,
              data: String(event.data),
              trusted: event.isTrusted,
            }),
          );
        }
        stream.onopen = () => resolve();
        window.ohStream = stream;
      }),
  );
  await expect(rowsOf('stream-quiet')).toHaveCount(1);
  await openRow('stream-quiet');
  await openSection('EventStream');

  // Nothing is listed yet: the sentence stands under the bar, and "Send event" left of "Override event".
  await expect(view.getByText('No events received yet.')).toBeVisible();
  const listBar = view.locator('.dt-stream-toolbar:not(.dt-stream-send-fields):not(.dt-stream-send-bar)');
  await expect(listBar.locator('.dt-btn')).toHaveText(['Send event', 'Override event']);
  // The fold is one for sockets and streams: the leg before left it open, and it is open here.
  await expect(section).toHaveJSProperty('open', true);
  await expect(section.locator('summary')).toHaveText('Send event');

  // "Send event" puts the cursor in the editor. An event goes to the page alone: the bar has no choice.
  await view.getByTestId('stream-send-open').click();
  await editor.waitFor({ state: 'visible', timeout: 15_000 });
  await expect.poll(() => editor.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await expect(composer.getByTestId('stream-send-to')).toHaveCount(0);
  await expect(composer).toContainText('To the page');
  await windowPage.keyboard.insertText(ORDER);
  await type.fill('order');
  await id.fill('7');
  await send.click();

  // It asks nothing, and the page hears it on its stream as an event of that type and that id.
  await expect
    .poll(() => heldPage.evaluate(() => window.ohHeardEvents))
    .toEqual([{ type: 'order', id: '7', data: ORDER, trusted: false }]);
  await expect(windowPage.locator('.dt-send-again-ask:visible')).toHaveCount(0);
  // It is listed here with its id and its type, in italics, as handed over from here, with no rule's dot.
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveClass(/dt-sse-row--synthetic/);
  await expect(rows.first().locator('.dt-sse-id')).toHaveText('7');
  await expect(rows.first().locator('.dt-sse-type')).toHaveText('order');
  await expect(rows.first().locator('.dt-sse-data')).toHaveText(ORDER);
  await expect(rows.first()).toHaveAttribute('title', 'Handed to the page from here: it never crossed the wire');
  await expect(rows.first().locator('.dt-fire-dot')).toHaveCount(0);

  // Given neither a type nor an id it is a message with none, handed to the stream found for the first.
  await type.fill('');
  await id.fill('');
  await send.click();
  await expect
    .poll(() => heldPage.evaluate(() => window.ohHeardEvents?.slice(1)))
    .toEqual([{ type: 'message', id: '', data: ORDER, trusted: false }]);
  await expect(rows).toHaveCount(2);
  await expect(rows.last().locator('.dt-sse-type')).toHaveText('message');
  await expect(rows.last().locator('.dt-sse-id')).toHaveText('');

  // A stream its server sent on to another address is found at the one the page opened it at.
  await heldPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const moved = new EventSource('/events-moved?oh-case=stream-asked');
        moved.addEventListener('message', (event) =>
          window.ohHeardEvents?.push({
            type: 'moved',
            id: event.lastEventId,
            data: String(event.data),
            trusted: event.isTrusted,
          }),
        );
        moved.onopen = () => resolve();
        window.ohMovedStream = moved;
      }),
  );
  await expect(rowsOf('stream-landed')).toHaveCount(1);
  await openRow('stream-landed');
  await openSection('EventStream');
  await editor.waitFor({ state: 'visible', timeout: 15_000 });
  await typeOver('moved along');
  await send.click();
  await expect
    .poll(() => heldPage.evaluate(() => window.ohHeardEvents?.slice(2)))
    .toEqual([{ type: 'moved', id: '', data: 'moved along', trusted: false }]);
  await expect(rows).toHaveCount(1);

  // Once the page has closed its stream Send is grey and says so, with what was written still there.
  await openRow('stream-quiet');
  await openSection('EventStream');
  await editor.waitFor({ state: 'visible', timeout: 15_000 });
  await heldPage.evaluate(() => window.ohStream?.close());
  await expect(composer.getByTestId('stream-send-why')).toHaveText('This stream has ended.');
  await expect(send).toBeDisabled();
  await expect(editor.locator('.view-line').first()).toHaveText(ORDER);
  await heldPage.evaluate(() => window.ohMovedStream?.close());
});

test('"Clear network log" closes the tabs of the list’s requests and leaves a request’s copy open, which its page still sends', async () => {
  test.setTimeout(60_000);
  const held = await hold();
  const heldPage = context.pages().find((page) => page.url() === `${origin}/typed`);
  if (!heldPage || held?.tabId == null) throw new Error('the tab the window is on has no page');
  const { send, bar, answer } = copyShown();
  const pills = windowPage.locator('.dt-editor-tab[data-tab-id]');
  const copies = windowPage.locator('.dt-editor-tab[data-tab-id^="requestedit:"]');

  // A GET of the page's own, shown in its tab, and its copy opened beside that tab.
  await expect.poll(debuggedTabs).toEqual([held.tabId]);
  await heldPage.evaluate(() => window.ohRequest('clear-get'));
  await expect(rowsOf('clear-get')).toHaveCount(1);
  await windowPage.waitForTimeout(500);
  await openRow('clear-get');
  const ways = await sendAgainWays('clear-get');
  await ways.getByRole('button', { name: 'Edit and Send again' }).click();
  await expect(send).toBeVisible({ timeout: 15_000 });
  const copiesOpen = await copies.count();
  expect(copiesOpen).toBeGreaterThan(0);
  expect(await pills.count()).toBeGreaterThan(copiesOpen);

  // Clear empties the list and closes the requests' tabs alone: every copy stays, and the one shown is as it was.
  await windowPage.getByRole('button', { name: 'Clear network log', exact: true }).click();
  await expect(windowPage.locator('.dt-row')).toHaveCount(0);
  await expect(pills).toHaveCount(copiesOpen);
  await expect(copies).toHaveCount(copiesOpen);
  await expect(bar).toHaveText(`${origin}/api/user?oh-case=clear-get`);

  // The copy is still sent by its page, and the request its send made is listed in the cleared list.
  await send.click();
  await expect.poll(() => arrivedAs.get('clear-get')?.length, { timeout: 10_000 }).toBe(2);
  await expect(rowsOf('clear-get')).toHaveCount(1);
  await expect(answer).toBeVisible({ timeout: 10_000 });
});
