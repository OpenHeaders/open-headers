/**
 * A spec's editor in the served tab — a spawned headless server serves
 * the built web app and a headless browser signs in to it. The rules do
 * not check a spec's text in the tab, and where the keyboard's focus
 * goes in the Lint panel is the browser's, so the spec runs in more than
 * one engine (the config's projects):
 *
 *   T1  the SPECS section with no spec holds the Rules file row alone; a
 *       spec from the section's menu opens its tab under its name, with
 *       the toolbar row, and its outline stands under its row — a row
 *       puts the caret on its part.
 *   T2  Lint opens by the keyboard and its panel holds focus; In this
 *       editor says the rules did not check the text here and names the
 *       command that does; Command prints the line for the spec's own
 *       file; CI prints a provider's file around that line, picked by
 *       the keyboard; the panel's press opens the rules file.
 *   T3  the Rules file row is the first of Specs; its tab starts a rules
 *       file and saves it, with no strip where no rules run; Add rule
 *       writes an example under `rules` with its name selected, one undo
 *       takes it back, and it stands greyed over a text in JSON; the
 *       row's menu is Delete alone, behind the sidebar's confirm, and
 *       the row stays. Preview in a spec's header brings the Spec
 *       Preview window forward.
 *   T4  an AsyncAPI spec's groups offer their part on `+`; Add channel
 *       writes the entry into the text and its row joins the outline,
 *       one undo takes it back, and what is typed next replaces the
 *       new name — it arrives selected.
 *   T5  a GraphQL schema's groups offer theirs: Add field on Query
 *       writes it into the type and its row joins the fields; Add
 *       scalar writes a definition at the text's end.
 *   T6  a Protobuf document's Services, Messages and Enums offer
 *       theirs and a service's own row an rpc, written before the
 *       service's closing brace.
 *   T7  Spec Preview reads an AsyncAPI part from the document: an
 *       operation's direction, channel and messages; a name in the card
 *       leads to its part; a reusable message says its payload, an
 *       example and what refers to it.
 *   T8  Visual reads an AsyncAPI text as a page in place of the text:
 *       the section strip where the text's buttons were, a sidebar row
 *       and a name in a card leading the page as they lead the caret,
 *       Spec Preview following the caret and the row a press opens, the
 *       face kept by spec, and Code back on the same part, the window
 *       the caret's alone. A GraphQL spec (T5) has no face switch.
 *   T9  Visual adds a part where its kind stands: at a section's head,
 *       at a group's head, and at the head of a kind the text holds
 *       none of; the new part opens in view with its name a field, which
 *       writes the name alone; the sidebar's `+` names its part the
 *       same way; one undo in the text takes the last part back.
 *   T10 Visual deletes a part from its open row: at once where nothing
 *       refers to it, after a confirm that names who does; the page's
 *       undo and redo keys bring it back and take it again; a section's
 *       last part leaves the section standing, saying it holds none;
 *       "Show in code" leads to the part in the text.
 *   T11 Visual lists what an open part can also say behind one closed
 *       fold at its row's foot; a field's press writes it as the part's
 *       last lines and the row reads it, the fold open for the next; the
 *       page's undo and redo keys take a field back and write it again;
 *       a press at the foot of a row longer than the view leaves the
 *       page where it was.
 *   T12 Visual makes a plain value of an open row a field at its press:
 *       Enter writes the value's own stretch and the row reads it, the
 *       row still open and the focus back on the value; Escape and the
 *       same text write nothing; a field left for another control
 *       writes; the page's undo and redo keys take the text back and
 *       write it again; a text YAML would read as a number or a mapping
 *       stays a string; Spec Preview draws the same value as text.
 *   T13 Visual lists in an open row the values its line draws as its
 *       mark and its box, each under its own keyword and a field at its
 *       press: a host that starts with a variable is written quoted and
 *       the box reads it; a protocol's field holds it as the text writes
 *       it while the mark reads it in capitals; a pathname typed in
 *       place joins the box; a channel's address is read by the lines of
 *       the operations on it, whose own rows list none; the line stays
 *       one press; Spec Preview says them in its box and its mark alone.
 *   T14 Visual makes the document's own values a field at their press,
 *       where the page reads them: the title and the version on the
 *       head's line, a plain fact under its keyword. The caret goes to
 *       the value, so the head is the focus and a row that was open
 *       folds; the page's undo and redo keys take a value back and write
 *       it again with the head still the focus; a fact written low in a
 *       head taller than the view leaves the page where it was; Spec
 *       Preview draws the head as text.
 *   T15 Visual gives a row's name its room on the line: beside a host
 *       and pathname longer than the line the name reads whole on one
 *       line, folded and open, in a narrower window too; the box is one
 *       line cut short and says its whole text on hover.
 *   T16 Visual draws a value by what it can be written as: one of a few
 *       standing whole on its line, one of a longer set picked from its
 *       list, a number a field that never gives a text that is none.
 *   T17 Visual lets a part name another: the channel an operation or a
 *       reply is on, its name the link to it and a press beside it
 *       listing the document's channels.
 *   T18 Visual lets a part list the parts it names: a tick for every
 *       message of an operation's channel and for every server a
 *       channel can be on; a tick writes a reference as the list's last
 *       item, its key with the first, and takes an item's lines out, the
 *       key with the last; a listed message of another channel is drawn
 *       as the text writes it and its tick takes it out; the page's undo
 *       and redo keys step each from the tick.
 *   T19 Visual lets a reply list its messages and a part its traits: a
 *       tick for every reusable trait of an operation once the text
 *       holds one, and for every message of the channel a reply is on,
 *       in the reply's own field; nothing drawn where no name stands to
 *       tick; the page's undo and redo keys step each from the tick;
 *       Spec Preview draws the names alone.
 *   T20 Visual lets a value of an open set — a server's protocol, a
 *       content type — be typed with its known members under it: Enter
 *       writes the member the list marks, or the text as typed where it
 *       marks none; the arrow keys and a press take a member; what the
 *       text says is known at its other places; Escape writes nothing
 *       and a field left writes what was typed.
 *   T21 Visual lets a description be typed as markdown: a press beside
 *       it makes it a field of many lines; Enter makes a line and Enter
 *       with the command key writes the lines as a block under the key;
 *       the page's undo and redo keys step it from the press; Escape
 *       writes nothing and a field left writes; a picture is drawn as a
 *       link; Spec Preview draws the markdown with no press.
 *   T22 Visual renames a part from its open row: a server's, a
 *       channel's and an operation's name leads the row's body, a field
 *       at its press, and any other part's Rename makes the row's name
 *       one; Enter writes the name and every reference to the
 *       part as one edit, the row open under its new name; the page's
 *       undo and redo keys step the name and its references together; a
 *       name that holds a slash is written in a reference as a pointer
 *       writes it; a name its section holds and Escape write nothing.
 *   T23 Visual makes a schema's plain values a press where its row reads
 *       them: the type it writes first among its fields, its properties
 *       under their keyword; a field's type picked from the list of the
 *       seven, a fact that is a number a number's field, one that is a
 *       word any text; the page's undo and redo keys step each; a
 *       message's payload written in place and a channel's own message
 *       are drawn the same way, and read as text where a part only names
 *       them; Spec Preview draws the schema as text.
 *   T24 Visual marks a field its schema requires with a tick: every
 *       property of a schema its part writes holds in its fold a tick
 *       and the word, ticked where the schema's list names it, and says
 *       the word on its line there; a mark
 *       pressed takes the name's own line and a tick writes it as the
 *       list's last; the page's undo and redo keys step each from the
 *       tick; the last name takes the list's key and a first one writes
 *       it; a list in flow style takes and loses a name on its own
 *       line; a channel's own message is ticked in the channel's row;
 *       Spec Preview draws the word alone.
 *   T25 Visual lists the values a schema allows as chips: a chip's
 *       press takes its value out and the press after the last makes a
 *       field for a new one, written as the list's last item in the
 *       style the list stands in; a number joins a list of numbers as
 *       one, and a text that is none, or a value the list holds, is
 *       marked and never given; the page's undo and redo keys step each;
 *       the last value takes the list's key; a channel's own message is
 *       drawn the same way in the channel's row; Spec Preview reads the
 *       values as text.
 *   T26 Visual reads a field's own description as markdown under its
 *       line, in the row's letters, with the press a part's description
 *       has: the lines typed are written as a block under the field's
 *       key and a folded block stays folded for one line; the page's
 *       undo and redo keys step it from the press; a picture is drawn
 *       as a link; a channel's own message is drawn the same way in the
 *       channel's row, with no press where a part only names it; Spec
 *       Preview draws the markdown with no press.
 *   T27 Visual lists what a schema can also say by the type it says: a
 *       field of a schema its part writes has under its line a closed
 *       fold, and in it a line of the keywords it lacks, none where the
 *       field names a schema; a keyword's press writes it as the
 *       field's last lines with a value of the field's type, the fold
 *       open for the next and the page holding the focus; the page's
 *       undo and redo keys step it; a field that says no type takes one
 *       first; a reusable schema's own stand in the fold at its row's
 *       foot and follow its type; a channel's own message is drawn the
 *       same way, with no such line where a part only names it; Spec
 *       Preview draws none.
 *   T28 Visual lays a part out to be read down: what the document says
 *       of itself in a box beside its name and description, under them
 *       in a narrow window, each label in one column and each value in
 *       the next; a part a box of its own, an open one marked by its
 *       body alone with its tools at the end of its own line; a
 *       schema's fields in columns, every type, mark and fold starting
 *       where the one above it does; the document's contact and license
 *       a name that leads to its address, its tags marks.
 *   T29 Visual reads an OpenAPI text as a page and writes it: the
 *       sidebar's sections as tabs, a path a group of its operations, a
 *       sidebar row and a name on a row or in a card leading the page,
 *       an open operation's card; a response written under a status
 *       typed after the strip of its responses, its status typed anew on
 *       its own line and the response still the one shown, Delete at
 *       that line's end, and none for an operation's only response; a
 *       header typed at the foot of its headers, shown though it carries
 *       none yet, a content type typed at the foot of its schema, and
 *       its description typed at the press beside it, a step of undo
 *       each; an example typed in the box it is read in, what is no
 *       JSON said under the box and never written, one more written
 *       under a name typed — beside the one given with no name, which
 *       then takes a name — and one taken out at the mark in its box's
 *       corner, the last with the key of their map, a step of undo
 *       each; a
 *       summary typed is the row's name; a
 *       field from the fold at its foot is written as its last line; the
 *       type of a parameter the operation writes itself is picked from
 *       its line; the tags it names are chips, a tag typed after the
 *       last written into its list and taken out at its own press, and
 *       one the text says that it names no longer pressed in the list
 *       under the new tag's field; how a call signs in is rows of
 *       chips, and whose the ways are a choice of three beside their
 *       heading: its own writes the document's way out under the
 *       operation, none an empty list, the document's takes the list
 *       out, the page's undo key a step back; under its own ways a
 *       scheme is picked into a way and as a way more, and taken out at
 *       its chip's press, the list going with its last way; a scope is
 *       typed after a scheme's last and taken out at its own press, the
 *       last one leaving the scheme in its way, asking none;
 *       a row has Rename where its part goes by a name; a
 *       schema's property is ticked required from its fold, and a
 *       format is written under it from the same fold, then typed anew
 *       over the formats known for its type; a parameter's fold,
 *       "Properties", closed under its line and its description, holds
 *       its ticks, what it says beside its type, what it lacks and its
 *       examples, and a section stands under its heading, in no frame;
 *       Add path leaves
 *       the path's name a field at its head, which holds its Add of an
 *       operation and, while the caret stands on it, its Delete; a tag
 *       operations list is taken out after a confirm that names them, a
 *       server — an item of a list — at once, from the card of the
 *       head that holds the servers over what the document says of
 *       itself, which folds under "Info"; the page's undo key brings
 *       each back.
 *   T30 Visual lists the operations of the paths by the tags they
 *       name: the choice at the head of Paths / Endpoints, by paths at
 *       first; by tags a heading a tag with its count and no Add, a row
 *       led by its path and ended by its name; the choice kept over the
 *       text's face, and by paths again at a press.
 *   T31 A spec says the version its text declares: its tab, its sidebar
 *       row and its toolbar follow the text's own first line, to a
 *       later minor and to an earlier one than the spec was made as.
 *
 * Deliberately NOT here (the extension's `graphql-workbench.spec.ts`
 * holds them where the rules run): a rule's finding in the list, a
 * refused rules file, the Spec Preview window's cards of an OpenAPI
 * part, Generate Collection.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  editorText,
  type InvitedPerson,
  replaceEditorText,
  showRequestsView,
  signInOnNewDevice,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23637;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

const SPEC_NAME = 'Notes OpenAPI';
const NOT_CHECKED_HERE = 'The OpenAPI rules did not check this text here; the command oh spec lint does.';
const NO_RULES_FILE = 'This workspace has no spec rules of its own.';
// A house rule a spec's info must keep.
const HOUSE_RULES_TEXT =
  '{"extends":["spectral:oas"],"rules":{"house-owner":{"given":"$.info","severity":"error","then":{"field":"x-owner","function":"truthy"}}}}';

let server: ServedServer;
let page: Page;

const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null);
const copiedText = () => page.evaluate(() => (window as unknown as { __ohCopiedText?: string }).__ohCopiedText ?? '');

/**
 * Opens every part of an open row that stands folded: a server's, a channel's and an operation's start
 * folded, and what a part holds is there to press once it is open.
 */
async function unfoldParts(row: Locator): Promise<void> {
  const folded = row.locator('[data-testid="spec-card-fold"][aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
}

/**
 * Opens a row of the page that stands folded. A row stays open until its own press, whatever else opens
 * after it, so one that stands open is left as it is: a press would fold it.
 */
async function openRow(row: Locator): Promise<void> {
  if ((await row.getAttribute('data-open')) !== 'true') await row.getByTestId('spec-visual-row-press').click();
  await expect(row).toHaveAttribute('data-open', 'true');
}

/**
 * Leads the caret to the part of a row, and with it what follows the caret, the Spec Preview window: "Show
 * in code" from the open row, then the page again. A row's own press moves no caret.
 */
async function leadCaretTo(row: Locator): Promise<void> {
  await openRow(row);
  await row.getByTestId('spec-visual-row-code').click();
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(row).toHaveAttribute('data-open', 'true');
}

/**
 * Presses open every closed fold of a field in what a card is drawn in — an open row, the Spec Preview
 * window: what a field says beyond its line and its description is drawn once its "Properties" is pressed.
 */
async function unfoldFields(holder: Locator): Promise<void> {
  const closed = '[data-testid="spec-card-field-fold"][data-open="false"] > [data-testid="spec-card-field-fold-press"]';
  await holder.locator(closed).evaluateAll((presses) => {
    for (const press of presses) (press as HTMLElement).click();
  });
}

/** What a field's line says, a cell a kind of thing: its name, its type, the part it stands for, the word that it is required, its place. */
const lineCells = (field: Locator) => field.locator(':scope > span');

/** What a field says beside its type, in its fold. */
const factsIn = (field: Locator) => field.getByTestId('spec-card-field-facts');

/** What a field can also say, a press a keyword, in its fold. */
const offeredIn = (field: Locator) => field.getByTestId('spec-visual-field-add');
/** The words that stand where a part does not say a plain value yet, by the keyword the text would write it under. */
const promptOf = (holder: Locator, keyword: string) =>
  holder.locator(`[data-testid="spec-visual-prompt"][data-field="${keyword}"]`);
/**
 * Presses, in the section a row has for what its part does not say yet under a keyword, what writes its first:
 * the section's heading opens it where it stands folded.
 */
function firstOf(row: Locator, keyword: string) {
  // The row's own section: a message it writes in place has sections of its own, inside the message's.
  const section = row.locator(`[data-testid="spec-visual-row-body"] > section[data-lacks="${keyword}"]`);
  return {
    click: async () => {
      if ((await section.getAttribute('data-folded')) === 'true') await section.getByTestId('spec-card-fold').click();
      await section.getByTestId('spec-visual-first').click();
    },
  };
}
/** The fields a row's card draws of what its part says: one it does not say yet is none of them. */
const saidIn = (holder: Locator) => holder.locator('[data-testid="spec-card-field"]:not([data-lacked])');

function specRow() {
  return page.locator('[data-item-id^="spec-"]').filter({ hasText: SPEC_NAME }).filter({ visible: true }).first();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);

  // The first write mints the server's workspace.
  server = await startServedServer({ port: SERVER_PORT, label: 'specs' });
  await server.callTool('requests_save', {
    request: {
      name: 'specs: the first write',
      method: 'GET',
      url: 'https://api.openheaders.io/notes',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: listed.workspaces[0].id, role: 'owner' }],
    },
  ]);
  const admitted = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(admitted.ok, admitted.error).toBe(true);
  const [promoted] = await server.adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: admitted.userId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);

  page = await signInOnNewDevice(browser, server.origin, JOHN);
  // Capture-the-write clipboard stub: the text the tab hands the platform API is recorded in the tab.
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text: string) => {
      (window as unknown as { __ohCopiedText?: string }).__ohCopiedText = text;
      return Promise.resolve();
    };
  });
  await showRequestsView(page);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

// ── T1: the section, a spec's tab and its outline ───────────────────

test('T1 — Specs with no spec holds the Spec rules row alone; a spec from the menu opens its tab with the toolbar row and its outline under its row', async () => {
  // A fresh profile has Specs folded. Opened, it holds the one row and draws no empty block of its own.
  const emptyBlocks = page.locator('.rules-sidebar-empty-state').filter({ visible: true });
  const emptyBefore = await emptyBlocks.count();
  const specsHeader = page.getByRole('button', { name: /SPECS/ }).filter({ visible: true }).first();
  if ((await specsHeader.getAttribute('aria-expanded')) !== 'true') await specsHeader.click();
  await expect(page.locator('[data-item-id="rules-file"]').filter({ visible: true })).toHaveText('LINTSpec rules');
  await expect(page.locator('[data-item-id^="spec-"]')).toHaveCount(0);
  await expect(emptyBlocks).toHaveCount(emptyBefore);

  await page.getByTestId('sidebar-create-spec').filter({ visible: true }).first().click();
  await page
    .locator('.ant-dropdown')
    .filter({ visible: true })
    .getByRole('menuitem', { name: /OpenAPI 3\.1/ })
    .first()
    .click();
  // The create gesture's rename arrives focused with the default label selected.
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const el = document.activeElement;
          return el instanceof HTMLInputElement ? el.value : '';
        }),
      { timeout: 5_000 },
    )
    .toMatch(/^New Specification/);
  await page.keyboard.type(SPEC_NAME);
  await page.keyboard.press('Enter');

  // The header names the spec; Lint leads its buttons; the marks sit on the row under it.
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText(SPEC_NAME);
  await expect(page.getByTestId('spec-lint').filter({ visible: true })).toHaveText('Lint');
  const toolbar = page.getByTestId('spec-toolbar').filter({ visible: true }).first();
  await expect(toolbar.getByTestId('spec-format')).toHaveText('OpenAPI 3.1');
  await expect(toolbar.getByTestId('spec-syntax-label')).toHaveText('YAML');
  await expect(toolbar.getByTestId('spec-toolbar-buttons').getByRole('button')).toHaveText([
    'Go to symbol',
    'Find',
    'Replace',
    'Format',
    'Editor',
    'Copy',
  ]);

  // The starter text reads, and in the tab the strip says so with no word of the rules.
  await expect(page.getByTestId('spec-problems-clean').filter({ visible: true })).toHaveText('No problems found');
  await expect(page.getByTestId('spec-rules-sentence').filter({ visible: true })).toHaveCount(0);

  // The spec's own row ends with the request kind it feeds; the outline stands under it, a row a group that ends
  // with no count.
  await expect(specRow().locator('.rules-sidebar-item-badge')).toHaveText('HTTP');
  const specRowId = await specRow().getAttribute('data-item-id');
  await expect(page.locator(`[data-item-id^="${specRowId}:"]`).filter({ visible: true })).toHaveText([
    /^Servers$/,
    /^Paths \/ Endpoints$/,
    /^Components$/,
    /^Tags$/,
    /^Security$/,
    /^Files$/,
  ]);
  // A group's row puts the caret of the spec's tab on its part — the section bar marks it.
  await expect(page.locator('.oh-spec-nav-section')).toHaveCount(0);
  await page.locator(`[data-item-id="${specRowId}:paths"]`).filter({ visible: true }).first().click();
  await expect(page.locator('.oh-spec-nav-section').filter({ visible: true }).first()).toBeVisible();
});

// ── T2: the Lint button ─────────────────────────────────────────────

test('T2 — Lint opens by the keyboard and holds focus; In this editor says the rules did not check the text here; Command and CI print the line for the spec’s own file; the panel’s press opens the rules file', async () => {
  const lint = page.getByTestId('spec-lint').filter({ visible: true });
  const panel = page.getByTestId('spec-lint-panel').filter({ visible: true });
  await expect(lint).toHaveAttribute('aria-expanded', 'false');

  // Enter on the button opens the panel, and the panel holds focus.
  await lint.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toHaveCount(1);
  await expect.poll(focused).toBe('spec-lint-panel');
  await expect(lint).toHaveAttribute('aria-expanded', 'true');

  // In this editor, the first of the switch's three views: the strip's count, and that the rules did not
  // check the text in the tab with the command that does. The foot says the workspace has no rules file.
  await expect(panel.locator('[data-testid^="spec-lint-view-"]')).toHaveText(['In this editor', 'Command', 'CI']);
  await expect(panel.getByTestId('spec-lint-counts')).toHaveText('No problems found');
  await expect(panel.getByTestId('spec-lint-not-checked-here')).toHaveText(NOT_CHECKED_HERE);
  await expect(panel.getByTestId('spec-rules-sentence')).toHaveCount(0);
  await expect(panel.getByTestId('spec-lint-foot').getByTestId('spec-lint-no-rules-file')).toHaveText(NO_RULES_FILE);

  // The keyboard's next step is inside the panel; Escape closes it and the button holds focus again.
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('[data-testid="spec-lint-panel"]') !== null)).toBe(
    true,
  );
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect.poll(focused).toBe('spec-lint');
  await expect(lint).toHaveAttribute('aria-expanded', 'false');

  // Command, by the press beside the sentence: the line for this spec's own saved file, whole in its block,
  // and a copy mark that hands it over.
  await lint.click();
  await panel.getByTestId('spec-lint-show-command').click();
  await expect(panel.getByTestId('spec-lint-command-how')).toHaveText(
    'Run from the workspace folder’s root to check the saved file.',
  );
  const line = panel.getByTestId('spec-lint-command-line');
  // The folder keeps the name the spec was made with.
  await expect(line).toHaveText(/^oh spec lint specs\/new-specification-[a-z0-9]{8}\/index\.yaml$/);
  expect(await line.evaluate((block) => block.scrollWidth <= block.clientWidth)).toBe(true);
  await expect(panel.getByTestId('spec-lint-command-held')).toHaveCount(0);
  // A browser tab has no terminal: no press runs the line here.
  await expect(panel.getByTestId('spec-lint-command-run')).toHaveCount(0);
  const copy = panel.getByTestId('spec-lint-command-copy');
  await copy.click();
  await expect(copy.locator('.anticon-check')).toBeVisible();
  const lintLine = (await line.textContent()) ?? '';
  expect(await copiedText()).toBe(lintLine);

  // CI: the first provider's file under its name, around the same line. The list by the keyboard: Enter opens
  // it, Tab steps into it, an arrow moves, Enter picks; the list then stays closed and the picker holds focus.
  // The list moves its focus a frame after the arrow, so the leg waits for the row it means before the Enter.
  await panel.getByTestId('spec-lint-view-ci').click();
  const provider = panel.getByTestId('spec-lint-ci-provider');
  const file = panel.getByTestId('spec-lint-ci-file');
  const fileName = panel.getByTestId('spec-lint-ci-file-name');
  await expect(provider).toHaveText('GitHub Actions');
  await expect(fileName).toHaveText('.github/workflows/spec-lint.yml');
  await expect(file).toContainText('- uses: OpenHeaders/setup-oh@v1');
  await expect(file).toContainText(`- run: ${lintLine}`);
  const listed = page.getByRole('menuitem').filter({ visible: true });
  await provider.focus();
  await page.keyboard.press('Enter');
  await expect(listed).toHaveCount(8);
  await page.keyboard.press('Tab');
  await expect(listed.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(listed.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(provider).toHaveText('Jenkins');
  await expect(fileName).toHaveText('Jenkinsfile');
  await expect(listed).toHaveCount(0);
  await expect(panel).toHaveCount(1);
  await expect.poll(focused).toBe('spec-lint-ci-provider');
  await expect(file).toContainText('curl -fsSL https://updates.openheaders.com/install.sh | sh');
  await expect(file).toContainText(lintLine);
  // A long file's lines wrap inside the block, and the block scrolls it: the panel does not grow with it.
  expect(await file.evaluate((block) => block.scrollWidth <= block.clientWidth)).toBe(true);
  expect(await file.evaluate((block) => block.scrollHeight > block.clientHeight)).toBe(true);
  const copyFile = panel.getByTestId('spec-lint-ci-copy');
  await copyFile.click();
  await expect(copyFile.locator('.anticon-check')).toBeVisible();
  expect(await copiedText()).toBe(await file.textContent());

  // The foot's press, under this view as under the others, closes the panel and opens the rules file's tab.
  await panel.getByTestId('spec-lint-open-rules-file').click();
  await expect(panel).toHaveCount(0);
  await expect(
    page.getByTestId('rules-file-tab').filter({ visible: true }).getByTestId('rules-file-empty'),
  ).toBeVisible();
});

// ── T3: the workspace's rules file ──────────────────────────────────

test('T3 — the Spec rules row is the first of Specs; its tab starts and saves a rules file with no strip where no rules run; Add rule writes an example with its name selected and one undo takes it back; Delete on the row takes the file and the row stays', async () => {
  const rulesRow = page.locator('[data-item-id="rules-file"]').filter({ visible: true });
  const rulesRowMenu = rulesRow.locator('.rules-sidebar-item-menu');
  const rulesTab = page.getByTestId('rules-file-tab').filter({ visible: true });
  const lint = page.getByTestId('spec-lint').filter({ visible: true });
  const panel = page.getByTestId('spec-lint-panel').filter({ visible: true });

  // Leg T2 ended on the rules file's tab: its row is the selected one, the first of Specs, and with no rules
  // file it has no menu.
  await expect(page.locator('[data-item-id="rules-file"], [data-item-id^="spec-"]').first()).toHaveAttribute(
    'data-item-id',
    'rules-file',
  );
  await expect(rulesRow).toHaveClass(/(^|\s)selected(\s|$)/);
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(0);
  await expect(rulesTab.getByTestId('rules-file-header-name')).toHaveText('Spec rules');
  await expect(rulesTab.getByTestId('rules-file-empty-title')).toHaveText('No spec rules yet');

  // Start writes the starter into the editor; where no rules run the tab draws no strip under it.
  await rulesTab.getByTestId('rules-file-start-built-in').click();
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('spectral:oas');
  await expect(rulesTab.locator('[data-testid^="spec-problems"]')).toHaveCount(0);

  // Add rule leads the row's buttons and opens on the three examples; a pick writes its example under `rules`.
  const undo = process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z';
  const addRule = rulesTab.getByTestId('rules-file-add');
  // The editor's lines, each read alone: a start's text holds an example's words behind a `#` too, and an
  // engine may read the lines' element with no break between them.
  const editorLines = async () =>
    (await rulesTab.locator('.monaco-editor .view-line').allInnerTexts()).map((line) =>
      line.replace(/\u00a0/g, ' ').trim(),
    );
  await expect(rulesTab.getByTestId('spec-toolbar-buttons').locator('button').first()).toHaveText('Add rule');
  await addRule.click();
  await expect(addItems()).toHaveText(['Turn a built-in rule off', 'Grade a built-in rule', 'A rule of your own']);
  await addItems().nth(1).click();
  await expect.poll(editorLines, { timeout: 5_000 }).toContain('operation-description: error');

  // One undo in the editor, which holds focus, takes the example back.
  await page.keyboard.press(undo);
  await expect.poll(editorLines, { timeout: 5_000 }).not.toContain('operation-description: error');

  // Added again, the rule's name is what the next text replaces.
  await addRule.click();
  await addItems().nth(1).click();
  await expect.poll(editorLines, { timeout: 5_000 }).toContain('operation-description: error');
  await page.keyboard.insertText('operation-tags');
  await expect.poll(editorLines, { timeout: 5_000 }).toContain('operation-tags: error');

  // A house rule saved: the workspace has a rules file and the row its menu. Written in JSON, it takes no added
  // text: the press stands greyed.
  await replaceEditorText(page, HOUSE_RULES_TEXT);
  await expect(addRule).toBeDisabled();
  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await page
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible', timeout: 5_000 });
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(1);

  // The spec's tab: the house rule is not asked here, and the Lint panel says so and no longer says the
  // workspace has no rules file.
  await specRow().click();
  await expect(page.getByTestId('spec-problems-clean').filter({ visible: true })).toHaveText('No problems found');
  await lint.click();
  await panel.getByTestId('spec-lint-view-here').click();
  await expect(panel.getByTestId('spec-lint-not-checked-here')).toHaveText(NOT_CHECKED_HERE);
  await expect(panel.getByTestId('spec-lint-no-rules-file')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Delete is the row's whole menu, behind the sidebar's confirm: the file goes, the row stays with no menu
  // and the tab is back at its start.
  await rulesRow.hover();
  await rulesRowMenu.click();
  const menuItems = page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item');
  await expect(menuItems).toHaveText(['Delete']);
  await menuItems.first().click();
  // A click while the confirm still moves in lands on the moving layer.
  await expect(page.locator('.ant-modal[class*="zoom-"]')).toHaveCount(0);
  await page.locator('.ant-modal-confirm .ant-btn-dangerous').click();
  await expect(rulesRow).toHaveCount(1);
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(0);
  await rulesRow.click();
  await expect(rulesTab.getByTestId('rules-file-empty')).toBeVisible();

  // Preview in the spec's header brings the Spec Preview window forward, on the card of this spec's text.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await specRow().click();
  await expect(preview).toHaveCount(0);
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview).toHaveCount(1);
  await expect(preview.getByTestId('spec-preview-empty')).toHaveCount(0);
  await expect(preview.getByTestId('spec-preview-unread')).toHaveCount(0);
});

// ── T4, T5: a part added from an outline row ────────────────────────

const cleanStrip = () => page.getByTestId('spec-problems-clean').filter({ visible: true });
const addItems = () => page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item');

/** A spec made from the create menu's row and named; answers with its outline's rows and their `+`. */
async function createSpec(menuRow: RegExp, name: string) {
  await page.getByTestId('sidebar-create-spec').filter({ visible: true }).first().click();
  await page
    .locator('.ant-dropdown')
    .filter({ visible: true })
    .getByRole('menuitem', { name: menuRow })
    .first()
    .click();
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const el = document.activeElement;
          return el instanceof HTMLInputElement ? el.value : '';
        }),
      { timeout: 5_000 },
    )
    .toMatch(/^New Specification/);
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText(name);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The Specs list mounts the rows in view, and a named spec takes its place by its name: the sidebar's own press
  // brings the open tab's row back into view.
  await page.getByRole('button', { name: 'Select opened tab' }).filter({ visible: true }).first().click();
  const specRowId = await page
    .locator('[data-item-id^="spec-"]')
    .filter({ hasText: name })
    .filter({ visible: true })
    .first()
    .getAttribute('data-item-id');
  const row = (outlineKey: string) =>
    page.locator(`[data-item-id="${specRowId}:${outlineKey}"]`).filter({ visible: true });
  const plus = (outlineKey: string) => row(outlineKey).locator('.rules-sidebar-action-icon.anticon-plus');
  /** The end of the spec's own row: the request kinds it feeds. */
  const feeds = page.locator(`[data-item-id="${specRowId}"] .rules-sidebar-item-badge`);
  /** The row's `+` pressed and its one-item menu picked. */
  const add = async (outlineKey: string, label: string) => {
    await row(outlineKey).hover();
    await plus(outlineKey).click();
    await expect(addItems()).toHaveText([label]);
    await addItems().first().click();
  };
  return { row, plus, add, feeds };
}

test('T4 — an AsyncAPI spec’s groups offer their part on +; Add channel writes it into the text with its name selected, and one undo takes it back', async () => {
  const undo = process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z';
  // The first AsyncAPI row of the create menu is the WebSocket starter.
  const { row, plus, add, feeds } = await createSpec(/AsyncAPI 3\.0/, 'Note Events');
  // The row ends with the kind its servers speak, which its format's word does not say.
  await expect(feeds).toHaveText('WS');

  // Servers, Channels and Operations take a part; Components, a group of groups, and Files do not.
  for (const outlineKey of ['servers', 'channels', 'operations']) await expect(plus(outlineKey)).toHaveCount(1);
  for (const outlineKey of ['components', 'files']) await expect(plus(outlineKey)).toHaveCount(0);

  // Channels opened: the starter's two. Its `+` is a menu of the one part it takes.
  await row('channels').click();
  await expect(row('channel:noteEvents')).toHaveCount(1);
  await expect(row('channel:presence')).toHaveCount(1);
  await add('channels', 'Add channel');

  // The entry is in the text, written as its siblings are, and its row joins the outline with its message.
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('newChannel:');
  await expect(row('channel:newChannel')).toHaveText('/new-channel');
  await expect(cleanStrip()).toHaveText('No problems found');

  // One undo in the editor, which holds focus, takes the whole entry back.
  await page.keyboard.press(undo);
  await expect(row('channel:newChannel')).toHaveCount(0);
  await expect(row('channel:presence')).toHaveCount(1);

  // Added again, the new name is what the next text replaces — one insert, as a burst of keys with no gap
  // between them loses letters to the editor's suggestions.
  await add('channels', 'Add channel');
  await expect(row('channel:newChannel')).toHaveCount(1);
  await page.keyboard.insertText('alerts');
  await expect(row('channel:alerts')).toHaveText('/new-channel');
  await expect(row('channel:newChannel')).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');
});

test('T5 — a GraphQL schema’s groups offer theirs: Query a field, written before its type’s closing brace, and Scalars a scalar at the text’s end', async () => {
  const { row, plus, add, feeds } = await createSpec(/GraphQL/, 'Notes Schema');
  await expect(feeds).toHaveText('GQL');
  // A format with no page to read has no face switch.
  await expect(page.getByTestId('spec-face').filter({ visible: true })).toHaveCount(0);

  // Every group of a schema written in SDL takes a part; Files does not.
  const groups = ['query', 'mutation', 'subscription', 'types', 'interfaces', 'unions', 'enums', 'inputs', 'scalars'];
  for (const outlineKey of [...groups, 'directives']) await expect(plus(outlineKey)).toHaveCount(1);
  await expect(plus('files')).toHaveCount(0);

  // Query opened: the starter's three fields. A field added joins them, and the next text renames it.
  await row('query').click();
  await expect(row('field:Query.search')).toHaveCount(1);
  await add('query', 'Add field');
  await expect(row('field:Query.newField')).toContainText('newField');
  await page.keyboard.insertText('pinned');
  await expect(row('field:Query.pinned')).toContainText('String');
  await expect(row('field:Query.newField')).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A definition goes to the text's end, which the editor brings into view.
  await row('scalars').click();
  await add('scalars', 'Add scalar');
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('scalar NewScalar');
  await expect(row('type:NewScalar')).toHaveCount(1);
  await page.keyboard.insertText('Cursor');
  await expect(row('type:Cursor')).toHaveText('Cursor');
  await expect(cleanStrip()).toHaveText('No problems found');
});

test('T6 — a Protobuf document’s groups offer theirs, and a service’s own row an rpc, written before the service’s closing brace', async () => {
  const { row, plus, add, feeds } = await createSpec(/Protobuf 3/, 'Notes Proto');
  await expect(feeds).toHaveText('gRPC');
  const service = 'service:sample.notes.v1.NotesService';
  const rpcRow = (name: string) => row(`rpc:sample.notes.v1.NotesService.${name}`);

  // Services, Messages and Enums take a part; Package, Imports and Files do not.
  for (const outlineKey of ['services', 'messages', 'enums']) await expect(plus(outlineKey)).toHaveCount(1);
  for (const outlineKey of ['package', 'imports', 'files']) await expect(plus(outlineKey)).toHaveCount(0);

  // The service's row, opened to its four rpcs, takes a fifth; the next text renames it.
  await row('services').click();
  await row(service).click();
  await expect(rpcRow('SyncNotes')).toHaveCount(1);
  await add(service, 'Add rpc');
  await expect(rpcRow('NewMethod')).toContainText('NewMethod');
  await page.keyboard.insertText('PinNote');
  await expect(rpcRow('PinNote')).toContainText('PinNote');
  await expect(rpcRow('NewMethod')).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A block goes to the text's end, which the editor brings into view.
  await row('enums').click();
  await add('enums', 'Add enum');
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('NEW_ENUM_UNSPECIFIED = 0;');
  await expect(row('enum:sample.notes.v1.NewEnum')).toHaveText('NewEnum');
  await expect(cleanStrip()).toHaveText('No problems found');
});

// ── T7: an AsyncAPI part read in Spec Preview ───────────────────────

test('T7 — Spec Preview reads an AsyncAPI part from the document: an operation’s direction, channel and messages; a name in the card leads to its part; a reusable message says its payload, an example and what refers to it', async () => {
  const { row } = await createSpec(/AsyncAPI 3\.0/, 'Note Cards');
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview).toHaveCount(1);
  const card = preview.getByTestId('spec-card');
  const go = (outlineKey: string) => card.locator(`[data-testid="spec-card-go"][data-outline-key="${outlineKey}"]`);

  // An operation's row puts the caret on it. Its card says its direction and the address its channel
  // has, and reads every message of the channel, since the operation lists none.
  await row('operations').click();
  await row('asyncOperation:sendSubscribe').click();
  await expect(card.getByTestId('spec-card-title')).toHaveText('sendSubscribe');
  await expect(card.getByTestId('spec-card-action')).toHaveText('↑ Send');
  await expect(card.getByTestId('spec-card-url')).toHaveText('/notes/events');
  await expect(card.getByTestId('spec-card-note')).toHaveText(
    'No message is listed, so every message of the channel applies.',
  );
  await expect(card.getByTestId('spec-card-heading')).toHaveText([
    'Messages',
    'subscribe→ Subscribe',
    'noteEvent→ NoteEventNoteEvent',
  ]);

  // The channel's name in the card leads to the channel: the caret moves and the card is the channel's,
  // with the operations that name it, each under its direction.
  await go('channel:noteEvents').click();
  await expect(card.getByTestId('spec-card-title')).toHaveText('noteEvents');
  await expect(card.getByTestId('spec-card-url')).toHaveText('/notes/events');
  await expect(card.getByTestId('spec-card-note')).toHaveText('On every server of the document.');
  await expect(card.getByTestId('spec-card-link')).toHaveText([
    '↑sendSubscribeFollow the notes carrying a tag',
    '↓onNoteEventA note was created, updated or deleted',
  ]);

  // The reusable message a listed one stands for: its payload, an example made from the schema, and
  // the channel that refers to it.
  await go('message:Subscribe').click();
  await expect(card.getByTestId('spec-card-where')).toHaveText('Components › Messages › Subscribe');
  await expect(card.getByTestId('spec-card-heading')).toHaveText(['Payload', 'Example', 'Used by']);
  await expect(card.getByTestId('spec-card-note')).toHaveText('Made from the schema.');
  await expect(card.getByTestId('spec-card-lines')).toContainText('"format": "full"');
  await expect(card.getByTestId('spec-card-link')).toHaveText(['noteEventschannels']);
  await expect(cleanStrip()).toHaveText('No problems found');
});

// ── T8: an AsyncAPI spec's Visual face ──────────────────────────────

test('T8 — Visual reads an AsyncAPI text as a page in place of the text and of its row of marks and buttons: the sections’ tabs in the page, a sidebar row and a name leading the page as they lead the caret, a section’s tab bringing it to the top and the tab marked following the view, Spec Preview following, the face kept by spec, and Code back on the same part', async () => {
  const { row } = await createSpec(/AsyncAPI 3\.0/, 'Note Page');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const editor = page.locator('.monaco-editor').filter({ visible: true });
  const toolbar = page.getByTestId('spec-toolbar').filter({ visible: true });
  const strip = visual.getByTestId('spec-visual-strip');
  const stripSection = (section: string) =>
    strip.locator(`[data-testid="spec-visual-strip-section"][data-section="${section}"]`);
  const heading = (outlineKey: string) => visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid])`);
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const openRows = visual.locator('[data-testid="spec-visual-row"][data-open="true"]');
  // A spec's tab in the tab strip: its sidebar row would fold the outline under it.
  const specTab = (name: RegExp) => page.getByRole('tab', { name }).filter({ visible: true }).first();
  /** How far a heading stands under the tabs: the room a part brought to the top keeps over it. */
  const underTabs = async (outlineKey: string) => {
    const tabs = await strip.boundingBox();
    const head = await heading(outlineKey).boundingBox();
    if (tabs === null || head === null) throw new Error(`the page draws no tabs or no heading ${outlineKey}`);
    return head.y - (tabs.y + tabs.height);
  };

  // The switch leads the header's buttons. Visual takes the text's place and that of the row over it: the
  // page alone, its sections' tabs under its head. The view starts in the first section.
  await expect(editor).toHaveCount(1);
  await expect(toolbar).toHaveCount(1);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual).toHaveCount(1);
  await expect(editor).toHaveCount(0);
  await expect(toolbar).toHaveCount(0);
  await expect(strip.getByTestId('spec-visual-strip-section')).toHaveText([
    'Servers2',
    'Channels2',
    'Operations3',
    'Components4',
    'Tags1',
  ]);
  await expect(stripSection('servers')).toHaveAttribute('aria-current', 'true');
  expect(await underTabs('servers')).toBeGreaterThan(0);
  // The caret is in the document's head: no row is open.
  await expect(visual.getByTestId('spec-visual-title')).not.toHaveText('');
  await expect(openRows).toHaveCount(0);

  // In a view shorter than the page, a section's tab brings its heading to the top, under the tabs, which
  // stay there with the head scrolled away; pressed again it stays; the tab marked follows a scroll by
  // hand, and the same press brings the heading back; no part is opened by any of it.
  const size = page.viewportSize();
  if (size === null) throw new Error('the page has no viewport to shorten');
  await page.setViewportSize({ width: size.width, height: 420 });
  try {
    await stripSection('channels').click();
    await expect(stripSection('channels')).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => underTabs('channels')).toBeLessThan(16);
    expect(await underTabs('channels')).toBeGreaterThanOrEqual(0);
    await expect(visual.getByTestId('spec-visual-title')).not.toBeInViewport();
    await expect(strip).toBeInViewport();
    await stripSection('channels').click();
    expect(await underTabs('channels')).toBeGreaterThanOrEqual(0);
    expect(await underTabs('channels')).toBeLessThan(16);
    await visual.hover();
    await page.mouse.wheel(0, -4000);
    await expect(stripSection('servers')).toHaveAttribute('aria-current', 'true');
    await expect(stripSection('channels')).not.toHaveAttribute('aria-current', 'true');
    await expect(visual.getByTestId('spec-visual-title')).toBeInViewport();
    await stripSection('channels').click();
    await expect(stripSection('channels')).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => underTabs('channels')).toBeLessThan(16);
    await expect(openRows).toHaveCount(0);
    await page.mouse.wheel(0, -4000);
    await expect(stripSection('servers')).toHaveAttribute('aria-current', 'true');
  } finally {
    await page.setViewportSize(size);
  }

  // A sidebar row leads the page as it leads the caret: the operation's row opens, in view, on its card.
  await row('operations').click();
  await row('asyncOperation:sendSubscribe').click();
  const operation = visualRow('asyncOperation:sendSubscribe');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(operation.getByTestId('spec-visual-row-action')).toHaveText('Send');
  await expect(operation.getByTestId('spec-visual-row-place')).toHaveText('/notes/events');
  await expect(operation.getByTestId('spec-card-note')).toHaveText(
    'No message is listed, so every message of the channel applies.',
  );
  await expect(operation.getByTestId('spec-visual-row-press')).toBeInViewport();

  // A row's own press is the page's alone, here in a view shorter than the open row: the row opens where
  // it stands and the page stays where it was, the row opened before stays open, and the sidebar still
  // marks the part its own row led to.
  const marked = /(^|\s)selected(\s|$)/;
  const received = visualRow('asyncOperation:onNoteEvent');
  await expect(row('asyncOperation:sendSubscribe')).toHaveClass(marked);
  await page.setViewportSize({ width: size.width, height: 420 });
  try {
    const line = received.getByTestId('spec-visual-row-press');
    await line.scrollIntoViewIfNeeded();
    const stood = await line.boundingBox();
    await line.click();
    await expect(received).toHaveAttribute('data-open', 'true');
    await expect(operation).toHaveAttribute('data-open', 'true');
    const stands = await line.boundingBox();
    if (stood === null || stands === null) throw new Error('the pressed row draws no line');
    expect(Math.round(stands.y)).toBe(Math.round(stood.y));
    const room = await visual.boundingBox();
    const body = await received.boundingBox();
    if (room === null || body === null) throw new Error('the page draws no room or no open row');
    expect(body.y + body.height).toBeGreaterThan(room.y + room.height);
    await expect(row('asyncOperation:sendSubscribe')).toHaveClass(marked);
    await expect(row('asyncOperation:onNoteEvent')).not.toHaveClass(marked);
  } finally {
    await page.setViewportSize(size);
  }

  // A name in the open card leads to its part: the channel's row opens and the rows open before it stay
  // open. The channel's line says its name and its address alone; its open card lists the operations on it.
  await operation.locator('[data-testid="spec-card-go"][data-outline-key="channel:noteEvents"]').click();
  const channel = visualRow('channel:noteEvents');
  await expect(channel).toHaveAttribute('data-open', 'true');
  await expect(openRows).toHaveCount(3);
  // The name led the page and the caret, and no mark: the sidebar still marks the row its own press marked.
  await expect(row('asyncOperation:sendSubscribe')).toHaveClass(marked);
  await expect(channel.getByTestId('spec-visual-row-relation')).toHaveCount(0);
  await expect(channel.locator('[data-testid="spec-card-go"][data-outline-key^="asyncOperation:"]')).toHaveText([
    /sendSubscribe$/,
    /onNoteEvent$/,
  ]);

  // An open row's own press folds it, and it alone; a section's tab leads to it; a folded row's press
  // opens it, and folds no other.
  await channel.getByTestId('spec-visual-row-press').click();
  await expect(channel).toHaveAttribute('data-open', 'false');
  await expect(openRows).toHaveCount(2);
  await stripSection('components').click();
  await expect(stripSection('components')).toHaveAttribute('aria-current', 'true');
  const message = visualRow('message:Subscribe');
  await openRow(message);
  await expect(message.getByTestId('spec-card-heading')).toHaveText(['Payload', 'Example', 'Used by']);
  await expect(openRows).toHaveCount(3);

  // Spec Preview follows the caret under Visual: the part a sidebar row leads to. A row's own press that
  // folds it leaves the window where it is; the press that opens it moves no caret and no mark, and the
  // window shows that row's part, also once the row is folded again. A sidebar row pressed for the part the
  // caret stands in already makes the window the caret's again.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  const previewed = preview.getByTestId('spec-card').getByTestId('spec-card-title');
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await row('asyncOperation:sendSubscribe').click();
  await expect(previewed).toHaveText('sendSubscribe');
  await message.getByTestId('spec-visual-row-press').click();
  await expect(message).toHaveAttribute('data-open', 'false');
  await expect(previewed).toHaveText('sendSubscribe');
  await message.getByTestId('spec-visual-row-press').click();
  await expect(message).toHaveAttribute('data-open', 'true');
  await expect(previewed).toHaveText('Subscribe');
  await expect(row('asyncOperation:sendSubscribe')).toHaveClass(marked);
  await message.getByTestId('spec-visual-row-press').click();
  await expect(message).toHaveAttribute('data-open', 'false');
  await expect(previewed).toHaveText('Subscribe');
  await row('asyncOperation:sendSubscribe').click();
  await expect(previewed).toHaveText('sendSubscribe');
  // A name in an open card leads the caret: the window is the caret's part again, not the row a press
  // opened before it.
  await message.getByTestId('spec-visual-row-press').click();
  await expect(previewed).toHaveText('Subscribe');
  await operation.locator('[data-testid="spec-card-go"][data-outline-key="channel:noteEvents"]').click();
  await expect(previewed).toHaveText('noteEvents');
  await message.getByTestId('spec-visual-row-press').click();
  await expect(message).toHaveAttribute('data-open', 'false');

  // The face is kept by spec: another spec shows its text, and this one its page on the way back.
  await specTab(/Note Cards/).click();
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText('Note Cards');
  await expect(visual).toHaveCount(0);
  await expect(editor).toHaveCount(1);
  await specTab(/Note Page/).click();
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText('Note Page');
  await expect(visual).toHaveCount(1);

  // Back on Code the caret is on the part the page was on, in view; the text was never changed.
  // The sidebar's Components group is folded until now; its own row leads to the section and opens no part.
  const open = await openRows.count();
  await row('components').click();
  await expect(stripSection('components')).toHaveAttribute('aria-current', 'true');
  await expect(openRows).toHaveCount(open);
  await row('components:messages').click();
  await row('message:Subscribe').click();
  await expect(visualRow('message:Subscribe')).toHaveAttribute('data-open', 'true');
  // On Code the window is the caret's alone: the row a press opened under the page is shown no longer.
  await received.getByTestId('spec-visual-row-press').click();
  await received.getByTestId('spec-visual-row-press').click();
  await expect(received).toHaveAttribute('data-open', 'true');
  await expect(previewed).toHaveText('onNoteEvent');
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await expect(editor).toHaveCount(1);
  await expect(previewed).toHaveText('Subscribe');
  await expect(toolbar.getByTestId('spec-format')).toHaveText('AsyncAPI 3.0');
  await expect(toolbar.getByTestId('spec-toolbar-buttons')).toHaveCount(1);
  await expect(page.locator('.oh-spec-nav-section').filter({ visible: true }).first()).toBeVisible();
  await expect(editor.locator('.view-lines')).toContainText('Subscribe:');
  await expect(cleanStrip()).toHaveText('No problems found');
});

// ── T9: parts added on the Visual face ──────────────────────────────

test('T9 — Visual adds a part where its kind stands: at a section’s head, at a group’s head, and at the head of a kind the text holds none of; the new part opens in view with its name a field; the sidebar’s + names its part the same way; one undo in the text takes the last part back', async () => {
  const undo = process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z';
  const { row, add } = await createSpec(/AsyncAPI 3\.0/, 'Note Adds');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const editor = page.locator('.monaco-editor').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const headAdd = (outlineKey: string) =>
    visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid]) [data-testid="spec-visual-add"]`);
  const nameField = visual.getByTestId('spec-visual-row-name-input');
  const empties = visual.getByTestId('spec-visual-empty');
  const groupOf = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-group"][data-group="${outlineKey}"]`);
  /** The row an Add has just written: open, marked, in view, its name a field that holds the focus. */
  const expectNew = async (outlineKey: string, name: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await expect(visualRow(outlineKey)).toHaveAttribute('data-fresh', 'true');
    await expect(nameField).toHaveCount(1);
    await expect(nameField).toHaveValue(name);
    await expect(nameField).toBeFocused();
    await expect(nameField).toBeInViewport();
  };

  // Each head that takes a part says its Add as the sidebar's `+` does; Components, a group of groups, has none.
  // The kinds of reusable part the text holds none of stand after the two it holds, each with its Add.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-add')).toHaveText([
    'Add server',
    'Add channel',
    'Add operation',
    'Add schema',
    'Add message',
    'Add security scheme',
    'Add server',
    'Add server variable',
    'Add channel',
    'Add operation',
    'Add reply',
    'Add reply address',
    'Add parameter',
    'Add correlation ID',
    'Add operation trait',
    'Add message trait',
    'Add tag',
    'Add external docs',
    'Add server binding',
    'Add channel binding',
    'Add operation binding',
    'Add message binding',
    'Add tag',
  ]);

  // Add channel at the section's head: the channel is written under the last one and its row is the open one.
  await headAdd('channels').click();
  await expectNew('channel:newChannel', 'newChannel');
  await expect(visual.locator('[data-testid="spec-visual-strip-section"][data-section="channels"]')).toHaveText(
    'Channels3',
  );
  await expect(visualRow('channel:newChannel').getByTestId('spec-visual-row-place')).toHaveText('/new-channel');

  // The name typed in the field replaces the name alone, at Enter; the row then reads as any other.
  await page.keyboard.insertText('alerts');
  await page.keyboard.press('Enter');
  await expect(visualRow('channel:alerts')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('channel:newChannel')).toHaveCount(0);
  await expect(nameField).toHaveCount(0);
  await expect(visualRow('channel:alerts').getByTestId('spec-visual-row-name')).toHaveText('alerts');
  await expect(visualRow('channel:alerts').getByTestId('spec-visual-row-place')).toHaveText('/new-channel');

  // A kind of reusable part the text holds none of is a group of Components all the same: its name, no part,
  // its Add, and the sentence that says so. No fold stands at the page's end. Its Add writes its section and
  // its first part: the kind then stands among the ones the text holds, its sentence gone.
  await expect(visual.getByTestId('spec-visual-more')).toHaveCount(0);
  await expect(empties).toHaveCount(17);
  await expect(groupOf('components:replies')).toHaveText('Replies0Add replyNo replies defined.');
  await headAdd('components:replies').click();
  await expectNew('component:replies:newReply', 'newReply');
  await expect(groupOf('components:replies').getByTestId('spec-visual-empty')).toHaveCount(0);
  await expect(empties).toHaveCount(16);
  await expect(visual.getByTestId('spec-visual-group').nth(2)).toHaveAttribute('data-group', 'components:replies');
  await expect(visual.getByTestId('spec-visual-group').nth(3)).toHaveAttribute(
    'data-group',
    'components:securitySchemes',
  );
  // Escape keeps the name the Add wrote.
  await page.keyboard.press('Escape');
  await expect(nameField).toHaveCount(0);
  await expect(visualRow('component:replies:newReply').getByTestId('spec-visual-row-name')).toHaveText('newReply');

  // The new group's head adds a second of its kind, under the first.
  await expect(headAdd('components:replies')).toHaveText('Add reply');
  await headAdd('components:replies').click();
  await expectNew('component:replies:newReply2', 'newReply2');
  await page.keyboard.press('Escape');

  // The sidebar's `+` on the new group is the same act, and under Visual its part is named the same way.
  await row('components').click();
  await add('components:replies', 'Add reply');
  await expectNew('component:replies:newReply3', 'newReply3');
  await page.keyboard.press('Escape');
  await expect(cleanStrip()).toHaveText('No problems found');

  // Back on the text the caret is in the last part added, and one undo there takes that part alone: the
  // page, read again, holds every part added before it.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(editor.locator('.view-lines')).toContainText('newReply3:');
  await page.keyboard.press(undo);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visualRow('component:replies:newReply2')).toHaveCount(1);
  await expect(visualRow('component:replies:newReply3')).toHaveCount(0);
  await expect(visualRow('component:replies:newReply')).toHaveCount(1);
  await expect(visualRow('channel:alerts')).toHaveCount(1);
  await expect(nameField).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');
});

// ── T10: a part deleted on the Visual face ──────────────────────────

test('T10 — Visual deletes a part from its open row: at once where nothing refers to it, after a confirm that names who does; the page’s undo and redo keys bring it back and take it again; a section’s last part leaves the section standing, saying it holds none; “Show in code” leads to the part in the text', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Deletes');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const editor = page.locator('.monaco-editor').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const openRows = visual.locator('[data-testid="spec-visual-row"][data-open="true"]');
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const remove = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-row-delete');
  const stripSection = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-strip-section"][data-section="${outlineKey}"]`);
  const serversSection = visual.locator('[data-testid="spec-visual-section"][data-section="servers"]');
  const asking = page.locator('.ant-popconfirm').filter({ visible: true });

  // A folded row has neither control; the open row ends with both.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-row').first()).toBeVisible();
  await expect(visual.getByTestId('spec-visual-row-delete')).toHaveCount(0);
  await open('server:development');
  await expect(visual.getByTestId('spec-visual-row-code')).toHaveText(['Show in code']);
  await expect(visual.getByTestId('spec-visual-row-delete')).toHaveText(['Delete']);

  // Nothing refers to a server: it is gone at the press, no other row opens, and the page holds the focus.
  const beside = (await openRows.count()) - 1;
  await remove('server:development').click();
  await expect(visualRow('server:development')).toHaveCount(0);
  await expect(asking).toHaveCount(0);
  await expect(stripSection('servers')).toHaveText('Servers1');
  await expect(openRows).toHaveCount(beside);
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key brings the part back, its row the open one; redo takes it again.
  await page.keyboard.press(undo);
  await expect(visualRow('server:development')).toHaveAttribute('data-open', 'true');
  await expect(stripSection('servers')).toHaveText('Servers2');
  await page.keyboard.press(redo);
  await expect(visualRow('server:development')).toHaveCount(0);
  await expect(stripSection('servers')).toHaveText('Servers1');
  await expect(openRows).toHaveCount(beside);

  // The section's last part takes the section's own line out of the text, and the text left has no problem.
  // The section stands on the page all the same, where it stood: its tab says no part, and under its head,
  // which keeps its Add, the sentence that says it holds none.
  await expect(serversSection.getByTestId('spec-visual-empty')).toHaveCount(0);
  await open('server:production');
  const besideLast = (await openRows.count()) - 1;
  await remove('server:production').click();
  await expect(visualRow('server:production')).toHaveCount(0);
  await expect(stripSection('servers')).toHaveText('Servers0');
  await expect(serversSection).toHaveText('Servers0Add serverNo servers defined.');
  await expect(visual.getByTestId('spec-visual-section').first()).toHaveAttribute('data-section', 'servers');
  await expect(openRows).toHaveCount(besideLast);
  await expect(cleanStrip()).toHaveText('No problems found');
  // Its tab brings it to the top as any section's does, though the text holds no line of it.
  await stripSection('servers').click();
  await expect(stripSection('servers')).toHaveAttribute('aria-current', 'true');
  // Two undos bring both servers back, the sentence gone with the first.
  await page.keyboard.press(undo);
  await expect(stripSection('servers')).toHaveText('Servers1');
  await expect(serversSection.getByTestId('spec-visual-empty')).toHaveCount(0);
  await page.keyboard.press(undo);
  await expect(stripSection('servers')).toHaveText('Servers2');

  // An operation names the channel: Delete asks first and says who refers to it. Cancel keeps the part.
  await open('channel:presence');
  await remove('channel:presence').click();
  await expect(asking).toContainText('Delete presence?');
  await expect(asking).toContainText('The references to it in sendPing stay as written.');
  await asking.getByRole('button', { name: 'Cancel' }).click();
  await expect(asking).toHaveCount(0);
  await expect(visualRow('channel:presence')).toHaveCount(1);
  // The yes takes it out; the operation that named it stays, its reference as written.
  const besideChannel = (await openRows.count()) - 1;
  await remove('channel:presence').click();
  await asking.getByRole('button', { name: 'Delete' }).click();
  await expect(visualRow('channel:presence')).toHaveCount(0);
  await expect(stripSection('channels')).toHaveText('Channels1');
  await expect(visualRow('asyncOperation:sendPing')).toHaveCount(1);
  await expect(openRows).toHaveCount(besideChannel);
  await page.keyboard.press(undo);
  await expect(visualRow('channel:presence')).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // "Show in code" is the text's face with the caret on the part and its section marked.
  await open('channel:noteEvents');
  await visualRow('channel:noteEvents').getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(editor.locator('.view-lines')).toContainText('noteEvents:');
  await expect(page.locator('.oh-spec-nav-section').filter({ visible: true }).first()).toBeVisible();
});

// ── T11: a field added on the Visual face ───────────────────────────

test('T11 — Visual lists what an open part can also say behind one closed fold at its row’s foot; a field’s press writes it as the part’s last lines and the row reads it, the fold open for the next; the page’s undo and redo keys take a field back and write it again; a press at the foot of a row longer than the view leaves the page where it was', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  // A reusable message: a server's, a channel's and an operation's row stand what they lack in their body (T40).
  const message = 'message:NoteEvent';
  await createSpec(/AsyncAPI 3\.0/, 'Note Fields');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const row = visual.locator(`[data-testid="spec-visual-row"][data-part-key="${message}"]`);
  const rowPress = row.getByTestId('spec-visual-row-press');
  const fold = row.getByTestId('spec-visual-fields-press');
  const presses = row.getByTestId('spec-visual-field-add');
  const field = (keyword: string) => row.locator(`[data-testid="spec-visual-field-add"][data-field="${keyword}"]`);
  const body = row.getByTestId('spec-visual-row-body');

  // No row is open, so the page holds no fold; the open row has one, closed, with its count.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-row').first()).toBeVisible();
  await expect(visual.getByTestId('spec-visual-fields')).toHaveCount(0);
  await rowPress.click();
  await expect(row).toHaveAttribute('data-open', 'true');
  await expect(visual.getByTestId('spec-visual-fields')).toHaveCount(1);
  await expect(fold).toHaveText('More fields9');
  await expect(presses).toHaveCount(0);

  // Open, it says one sentence and a press a field the message does not say, by the text's own keywords.
  await fold.click();
  await expect(row).toContainText('What this part can also say, and does not yet.');
  await expect(presses).toHaveText([
    'headers',
    'correlationId',
    'contentType',
    'name',
    'title',
    'description',
    'tags',
    'externalDocs',
    'bindings',
  ]);

  // A press writes the field under the message's last line. The row stays the open one and reads it, the fold
  // stays open with one field fewer, and the page holds the focus the press had.
  await field('tags').click();
  await expect(body).toContainText('newTag');
  await expect(row).toHaveAttribute('data-open', 'true');
  await expect(fold).toHaveText('More fields8');
  await expect(field('tags')).toHaveCount(0);
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // A field of plain values under a key of its own is read by the card as the rest of the part is.
  await field('externalDocs').click();
  await expect(fold).toHaveText('More fields7');
  await expect(body).toContainText('https://openheaders.com/docs');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key takes the last field back, then the one before; redo writes the first again.
  await page.keyboard.press(undo);
  await expect(fold).toHaveText('More fields8');
  await expect(body).not.toContainText('https://openheaders.com/docs');
  await expect(row).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(fold).toHaveText('More fields9');
  await expect(body).not.toContainText('newTag');
  await page.keyboard.press(redo);
  await expect(fold).toHaveText('More fields8');
  await expect(body).toContainText('newTag');
  await expect(row).toHaveAttribute('data-open', 'true');

  // In a view shorter than the row, with the row's own line scrolled out above its fold, a press leaves the
  // page where it is: the fold is still in view and the row's line still out of it.
  const size = page.viewportSize();
  if (size === null) throw new Error('the page has no viewport to shorten');
  await page.setViewportSize({ width: size.width, height: 420 });
  try {
    await fold.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(rowPress).not.toBeInViewport();
    await expect(fold).toBeInViewport();
    await field('title').click();
    await expect(fold).toHaveText('More fields7');
    await expect(fold).toBeInViewport();
    await expect(rowPress).not.toBeInViewport();
  } finally {
    await page.setViewportSize(size);
  }
  await expect(cleanStrip()).toHaveText('No problems found');

  // The text's own face holds both fields in the message's lines, and the docs undone are not there.
  await row.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  await expect(lines).toContainText('- name: newTag');
  await expect(lines).toContainText('title: Message title');
  await expect(lines).not.toContainText('externalDocs');
});

// ── T12: a plain value edited on the Visual face ────────────────────

test('T12 — Visual makes a plain value of an open row a field at its press: Enter writes the value alone and the row reads it, open, the focus back on the value; Escape and the same text write nothing; a field left for another control writes; the page’s undo and redo keys take the text back and write it again; a text YAML would read as something else stays a string; Spec Preview draws the value as text', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  const WAS = 'Follow the notes carrying a tag';
  const { row } = await createSpec(/AsyncAPI 3\.0/, 'Note Values');
  const marked = /(^|\s)selected(\s|$)/;
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const operation = visualRow('asyncOperation:sendSubscribe');
  const value = operation
    .locator('[data-testid="spec-card-field"][data-field="summary"]')
    .getByTestId('spec-visual-value');
  const input = visual.getByTestId('spec-visual-value-input');

  // No row is open, so the rows hold no value to press: the head's own are T14's.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-row').first()).toBeVisible();
  await expect(visual.getByTestId('spec-visual-row').getByTestId('spec-visual-value')).toHaveCount(0);

  // The open row's card draws the summary under its keyword: with the operation's name, the values to press.
  await openRow(operation);
  await expect(value).toHaveText([WAS]);
  await expect(operation.getByTestId('spec-visual-value')).toHaveText(['sendSubscribe', WAS]);

  // A press makes it a field over the text it says, whole: what is typed replaces it.
  await value.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(WAS);
  await page.keyboard.type('Follow notes: by tag');
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(value).toHaveText(['Follow notes: by tag']);
  // The row's line says no summary: the open row's field is where it is read.
  await expect(operation.getByTestId('spec-visual-row-summary')).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(value).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  // The value written took the caret to the operation, and no mark: the sidebar marks no row of Operations.
  await expect(row('operations')).not.toHaveClass(marked);

  // The page's undo key, from the value, brings the text back; redo writes it again. The row stays open.
  await page.keyboard.press(undo);
  await expect(value).toHaveText([WAS]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(value).toHaveText(['Follow notes: by tag']);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // Escape writes nothing, and neither does the text the value says already.
  await value.click();
  await page.keyboard.type('Never written');
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
  await expect(value).toHaveText(['Follow notes: by tag']);
  await expect(value).toBeFocused();
  await value.click();
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(value).toHaveText(['Follow notes: by tag']);

  // A field left for another control writes what was typed, and the focus stays where it went.
  await value.click();
  await page.keyboard.type('Follow the notes of a tag');
  await visual.getByTestId('spec-visual-head').getByText('Live changes to notes, over WebSocket').click();
  await expect(input).toHaveCount(0);
  await expect(value).toHaveText(['Follow the notes of a tag']);
  await expect(value).not.toBeFocused();
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A value typed where the server did not say it yet is then a value like any other: a version typed as a
  // number stays text.
  const server = visualRow('server:production');
  await openRow(server);
  const version = server
    .locator('[data-testid="spec-card-field"][data-field="protocolVersion"]')
    .getByTestId('spec-visual-value');
  await expect(version).toHaveCount(0);
  await promptOf(server, 'protocolVersion').click();
  await page.keyboard.type('1.0');
  await page.keyboard.press('Enter');
  await expect(version).toHaveText(['1.0']);
  await version.click();
  await page.keyboard.type('2.0');
  await page.keyboard.press('Enter');
  await expect(version).toHaveText(['2.0']);
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the same part and draws the value as text: the window changes nothing.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('production');
  await expect(preview.getByTestId('spec-card-field')).toHaveText(['Protocol version2.0']);
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);

  // The text's own face holds each value on its own line, quoted where YAML would read it as something else.
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  await expect(row('servers')).not.toHaveClass(marked);
  await server.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText("protocolVersion: '2.0'");
  // On the text the sidebar marks the caret's part again: the server's row is folded, so its group stands for it.
  await expect(row('servers')).toHaveClass(marked);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await operation.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('summary: Follow the notes of a tag');
  await expect(lines).not.toContainText('Never written');
  await expect(lines).not.toContainText('Follow notes: by tag');
});

test('T13 — Visual lists in an open row the values its line draws as its mark and its box, each under its own keyword and a field at its press: a host that starts with a variable is written quoted and the box reads it; a protocol’s field holds it as the text writes it while the mark reads it in capitals; a pathname typed in place joins the box; a channel’s address is read by the lines of the operations on it, whose own rows list none; the line stays one press; the page’s undo and redo keys take a value back and write it again; Spec Preview says them in its box and its mark alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await createSpec(/AsyncAPI 3\.0/, 'Note Lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const fieldOf = (outlineKey: string, keyword: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`);
  const valuePress = (outlineKey: string, keyword: string) =>
    fieldOf(outlineKey, keyword).getByTestId('spec-visual-value');
  const placeOf = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-row-place');
  const input = visual.getByTestId('spec-visual-value-input');
  const SERVER = 'server:production';
  const CHANNEL = 'channel:noteEvents';
  const server = visualRow(SERVER);
  const mark = server.getByTestId('spec-visual-row-protocol');
  const HOST = '{region}.ws.openheaders.com';

  // Folded, the line reads the host in its box and the protocol as its mark, and the rows hold no value.
  const rowValues = visual.getByTestId('spec-visual-row').getByTestId('spec-visual-value');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(placeOf(SERVER)).toHaveText('ws.openheaders.com');
  await expect(mark).toHaveText('wss');
  await expect(rowValues).toHaveCount(0);

  // Open, the row lists them first among its fields, each under its keyword and as the text writes it.
  await openRow(server);
  await expect(saidIn(server)).toHaveText(['Nameproduction', 'Hostws.openheaders.com', 'Protocolwss']);
  await expect(server.getByTestId('spec-visual-value')).toHaveText(['production', 'ws.openheaders.com', 'wss']);
  await expect(placeOf(SERVER)).toHaveText('ws.openheaders.com');
  await expect(mark).toHaveText('wss');

  // A host typed with a variable at its start: the box reads it, the row stays open, the focus is back on the value.
  await valuePress(SERVER, 'host').click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('ws.openheaders.com');
  await page.keyboard.type(HOST);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(valuePress(SERVER, 'host')).toHaveText(HOST);
  await expect(placeOf(SERVER)).toHaveText(HOST);
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(valuePress(SERVER, 'host')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the value, takes the host back on the line and in the body; redo writes it again.
  await page.keyboard.press(`${mod}+Z`);
  await expect(placeOf(SERVER)).toHaveText('ws.openheaders.com');
  await expect(valuePress(SERVER, 'host')).toHaveText('ws.openheaders.com');
  await expect(server).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(`${mod}+Shift+Z`);
  await expect(placeOf(SERVER)).toHaveText(HOST);
  await expect(valuePress(SERVER, 'host')).toHaveText(HOST);

  // The protocol's field holds it as the text writes it; the mark reads what is typed.
  await valuePress(SERVER, 'protocol').click();
  await expect(input).toHaveValue('wss');
  await page.keyboard.type('ws');
  await page.keyboard.press('Enter');
  await expect(valuePress(SERVER, 'protocol')).toHaveText('ws');
  await expect(mark).toHaveText('ws');
  await expect(server).toHaveAttribute('data-open', 'true');

  // A pathname typed where the server said none stands between them, a value like the others, and joins the box.
  await promptOf(server, 'pathname').click();
  await page.keyboard.type('/v1');
  await page.keyboard.press('Enter');
  await expect(saidIn(server)).toHaveText(['Nameproduction', `Host${HOST}`, 'Path/v1', 'Protocolws']);
  await expect(placeOf(SERVER)).toHaveText(`${HOST}/v1`);
  await valuePress(SERVER, 'pathname').click();
  await expect(input).toHaveValue('/v1');
  await page.keyboard.type('/v2');
  await page.keyboard.press('Enter');
  await expect(valuePress(SERVER, 'pathname')).toHaveText('/v2');
  await expect(placeOf(SERVER)).toHaveText(`${HOST}/v2`);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The line is one press, its box with it: the row folds, and a folded row holds no value.
  await placeOf(SERVER).click();
  await expect(server).toHaveAttribute('data-open', 'false');
  await expect(rowValues).toHaveCount(0);
  await expect(placeOf(SERVER)).toHaveText(`${HOST}/v2`);

  // A channel lists its address; the lines of the operations on it read what is typed.
  const channel = visualRow(CHANNEL);
  await openRow(channel);
  await expect(fieldOf(CHANNEL, 'address')).toHaveText('Address/notes/events');
  await valuePress(CHANNEL, 'address').click();
  await expect(input).toHaveValue('/notes/events');
  await page.keyboard.type('/notes/changes');
  await page.keyboard.press('Enter');
  await expect(valuePress(CHANNEL, 'address')).toHaveText('/notes/changes');
  await expect(placeOf(CHANNEL)).toHaveText('/notes/changes');
  await expect(placeOf('asyncOperation:sendSubscribe')).toHaveText('/notes/changes');
  await expect(placeOf('asyncOperation:onNoteEvent')).toHaveText('/notes/changes');
  await expect(placeOf('asyncOperation:sendPing')).toHaveText('/notes/presence');
  await expect(channel).toHaveAttribute('data-open', 'true');

  // An operation's box is its channel's address: its own row lists no field for it.
  const operation = visualRow('asyncOperation:sendSubscribe');
  await openRow(operation);
  await expect(fieldOf('asyncOperation:sendSubscribe', 'address')).toHaveCount(0);
  await expect(operation.getByTestId('spec-visual-value')).toHaveText([
    'sendSubscribe',
    'Follow the notes carrying a tag',
  ]);

  // Spec Preview reads the server and says the three in its box and its mark alone: the window changes nothing.
  await leadCaretTo(server);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('production');
  await expect(preview.getByTestId('spec-card-url')).toHaveText(`${HOST}/v2`);
  await expect(preview.getByTestId('spec-card-chip')).toHaveText('WS');
  await expect(preview.getByTestId('spec-card-field')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);

  // The text's own face holds each value on its own line, the host quoted since it starts with a brace.
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  await server.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText(`host: '${HOST}'`);
  await expect(lines).toContainText('pathname: /v2');
  // The starter's one `wss` was this server's: the development server says `ws` already.
  await expect(lines).not.toContainText('protocol: wss');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(channel);
  await channel.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('address: /notes/changes');
  await expect(lines).not.toContainText('address: /notes/events');
});

// ── T14: the document's own values edited on the Visual face ────────

test('T14 — Visual makes the document’s own values a field at their press, where the page reads them: the title and the version on the head’s line, a plain fact under its keyword; Enter writes the value alone and the head reads it, the focus back on the value; the caret goes to the value, and a row that was open stays open; the page’s undo and redo keys take a value back and write it again with the head still the focus; Escape writes nothing and a field left for another control writes; a fact written low in a head taller than the view leaves the page where it was; Spec Preview draws the head as text', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Head');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');

  // The document's id typed as the text's second line: the starter's head says no plain fact of its own.
  await lines.locator('.view-line').first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('id: urn:openheaders:notes');
  await page.keyboard.press('Escape');
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('id: urn:openheaders:notes');
  await expect(cleanStrip()).toHaveText('No problems found');

  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const head = visual.getByTestId('spec-visual-head');
  const title = visual.getByTestId('spec-visual-title').getByTestId('spec-visual-value');
  const version = visual.getByTestId('spec-visual-version').getByTestId('spec-visual-value');
  const id = head.locator('[data-testid="spec-card-field"][data-field="id"]').getByTestId('spec-visual-value');
  const input = visual.getByTestId('spec-visual-value-input');
  const server = visual.locator('[data-testid="spec-visual-row"][data-part-key="server:production"]');

  // With no row open the head holds the page's values: the title, the version and the id, and nothing else of it.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(head.getByTestId('spec-visual-value')).toHaveText(['Note Events API', '1.0.0', 'urn:openheaders:notes']);
  await expect(visual.getByTestId('spec-visual-row').getByTestId('spec-visual-value')).toHaveCount(0);

  // A row open, then the title pressed: a field over the title, whole. Enter writes it, quoted as the text needs.
  await openRow(server);
  await title.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('Note Events API');
  await page.keyboard.type('Notes: live events');
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(title).toHaveText('Notes: live events');
  await expect(title).toBeFocused();
  // The caret went to the title: the head is the page's focus, and the row that was open stays open.
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the value, brings the title back under the eye: the head stays the focus and the
  // row open. Redo writes the title again.
  await page.keyboard.press(undo);
  await expect(title).toHaveText('Note Events API');
  await expect(title).toBeInViewport();
  await expect(server).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(title).toHaveText('Notes: live events');
  await expect(server).toHaveAttribute('data-open', 'true');

  // The version beside it: a text YAML would read as a number stays a string, and stays a value to press.
  await version.click();
  await expect(input).toHaveValue('1.0.0');
  await page.keyboard.type('2.0');
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(version).toHaveText('2.0');
  await expect(version).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // Escape writes nothing; a field left for another control writes what was typed.
  await title.click();
  await page.keyboard.type('Never written');
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
  await expect(title).toHaveText('Notes: live events');
  await expect(title).toBeFocused();
  await title.click();
  await page.keyboard.type('Note Events');
  await head.getByText('Live changes to notes, over WebSocket').click();
  await expect(input).toHaveCount(0);
  await expect(title).toHaveText('Note Events');
  await expect(title).not.toBeFocused();

  // In a view shorter than the head, with the title scrolled out above the id, the id written leaves the page
  // where it is, and so do the undo and redo keys from it.
  const size = page.viewportSize();
  if (size === null) throw new Error('the page has no viewport to shorten');
  await page.setViewportSize({ width: size.width, height: 420 });
  try {
    await id.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(title).not.toBeInViewport();
    await id.click();
    await expect(input).toHaveValue('urn:openheaders:notes');
    await page.keyboard.type('urn:openheaders:notes:v2');
    await page.keyboard.press('Enter');
    await expect(id).toHaveText('urn:openheaders:notes:v2');
    await expect(id).toBeFocused();
    await expect(id).toBeInViewport();
    await expect(title).not.toBeInViewport();
    await page.keyboard.press(undo);
    await expect(id).toHaveText('urn:openheaders:notes');
    await expect(id).toBeInViewport();
    await expect(title).not.toBeInViewport();
    await page.keyboard.press(redo);
    await expect(id).toHaveText('urn:openheaders:notes:v2');
    await expect(title).not.toBeInViewport();
  } finally {
    await page.setViewportSize(size);
  }
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the head, the caret's place, and draws it as text: the window changes nothing.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('Note Events');
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);

  // The text's own face holds each value on its own line, quoted where YAML would read it as something else.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('title: Note Events');
  await expect(lines).toContainText("version: '2.0'");
  await expect(lines).toContainText('id: urn:openheaders:notes:v2');
  await expect(lines).not.toContainText('Never written');
  await expect(lines).not.toContainText('Notes: live events');
});

// ── T15: a row's name beside a box longer than the line ─────────────

test('T15 — Visual gives a row’s name its room on the line: beside a host and pathname longer than the line the name reads whole on one line, folded and open, and the box is one line cut short that says its whole text on hover; in a narrower window too; the open row’s body lists the values whole', async () => {
  await createSpec(/AsyncAPI 3\.0/, 'Note Room');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const server = visual.locator('[data-testid="spec-visual-row"][data-part-key="server:production"]');
  const place = server.getByTestId('spec-visual-row-place');
  const valuePress = (keyword: string) =>
    server.locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`).getByTestId('spec-visual-value');
  const HOST = '{region}.{tenant}.ws.eu-central-1.broker.openheaders.com:8443';
  const PATHNAME = '/v2/tenants/{tenant}/events';
  /** How the name and the box stand on the line: the name's box, and whether either is cut or broken over lines. */
  const line = () =>
    server.evaluate((row) => {
      const part = (id: string) => {
        const node = row.querySelector<HTMLElement>(`[data-testid="${id}"]`);
        if (node === null) throw new Error(`the row draws no ${id}`);
        return node;
      };
      const nameNode = part('spec-visual-row-name');
      const placeNode = part('spec-visual-row-place');
      return {
        nameWidth: Math.round(nameNode.getBoundingClientRect().width),
        nameHeight: Math.round(nameNode.getBoundingClientRect().height),
        placeHeight: Math.round(placeNode.getBoundingClientRect().height),
        placeCut: placeNode.scrollWidth > placeNode.clientWidth,
      };
    });

  // With the starter's short host the name and the box each read whole on one line: the measure of both.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(place).toHaveText('ws.openheaders.com');
  const short = await line();
  expect(short.placeCut).toBe(false);

  const size = page.viewportSize();
  if (size === null) throw new Error('the page has no viewport to narrow');

  // A host and a pathname longer than the line, written from the open row.
  await openRow(server);
  await valuePress('host').click();
  await page.keyboard.type(HOST);
  await page.keyboard.press('Enter');
  await expect(valuePress('host')).toHaveText(HOST);
  await promptOf(server, 'pathname').click();
  await page.keyboard.type(PATHNAME);
  await page.keyboard.press('Enter');
  await expect(place).toHaveText(`${HOST}${PATHNAME}`);

  // Open, beside its tools: the name as wide and as high as it was, the box one line, cut, its text on hover.
  const cutShort = {
    nameWidth: short.nameWidth,
    nameHeight: short.nameHeight,
    placeHeight: short.placeHeight,
    placeCut: true,
  };
  expect(await line()).toEqual(cutShort);
  await expect(place).toHaveAttribute('title', `${HOST}${PATHNAME}`);
  // The body lists what the box cuts, whole.
  await expect(valuePress('host')).toHaveText(HOST);
  await expect(valuePress('pathname')).toHaveText(PATHNAME);

  // Folded, the same; the box is still the line's press.
  await place.click();
  await expect(server).toHaveAttribute('data-open', 'false');
  expect(await line()).toEqual(cutShort);

  // In a narrower window the name still keeps its room, open and folded.
  await page.setViewportSize({ width: 1100, height: size.height });
  try {
    expect(await line()).toEqual(cutShort);
    await place.click();
    await expect(server).toHaveAttribute('data-open', 'true');
    expect(await line()).toEqual(cutShort);
  } finally {
    await page.setViewportSize(size);
  }
});

// ── T16: a value of a kind edited on the Visual face ────────────────

test('T16 — Visual draws a value by what it can be written as: an operation’s direction stands whole on its line, a press on its other member writes it and the row’s line follows; true or false stands whole too and is written plain; a number is a field that marks and never gives a text that is none; a security scheme’s type opens its list, and a member picked by the keyboard or by a press is written with the focus back on the value; where a key is carried is a set by the scheme’s type, and a text outside it opens the list; the page’s undo and redo keys step each from where the focus is; Spec Preview says the direction in its mark alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Kinds');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);

  // A number and a true or false typed under the production server, each under a keyword of its own. Its
  // row's "Show in code" puts the caret on the server's own line: its protocol is written two lines under it.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(visualRow('server:production'));
  await visualRow('server:production').getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('protocol: wss');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('x-retries: 3');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('x-internal: true');
  await page.keyboard.press('Escape');
  await expect(lines).toContainText('x-retries: 3');
  await expect(lines).toContainText('x-internal: true');
  await expect(cleanStrip()).toHaveText('No problems found');

  const fieldOf = (outlineKey: string, keyword: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`);
  const valuePress = (outlineKey: string, keyword: string) =>
    fieldOf(outlineKey, keyword).getByTestId('spec-visual-value');
  /** A set that stands whole on its value's line, the member it marks, and a member's own press. */
  const choice = (outlineKey: string, keyword: string) =>
    fieldOf(outlineKey, keyword).getByTestId('spec-visual-value-choice');
  const marked = (outlineKey: string, keyword: string, member: string) =>
    choice(outlineKey, keyword).getByRole('radio', { name: member, exact: true });
  const memberOf = (outlineKey: string, keyword: string, member: string) =>
    choice(outlineKey, keyword).locator(`[data-testid="spec-visual-value-choice-option"][data-value="${member}"]`);
  const input = visual.getByTestId('spec-visual-value-input');
  /** The list a press opens over a value of a longer set; its members are drawn over the page. */
  const pick = visual.getByTestId('spec-visual-value-pick');
  const listed = page.getByTestId('spec-visual-value-pick-option');
  const listedMember = (member: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${member}"]`);
  const OPERATION = 'asyncOperation:sendSubscribe';
  const SERVER = 'server:production';
  const SCHEME = 'component:securitySchemes:newSecurityScheme';
  const operation = visualRow(OPERATION);
  const lead = operation.getByTestId('spec-visual-row-action');

  // An operation's direction stands whole in its open row, the member the text says marked; the line's lead
  // reads it as before, and the summary is still the row's one value a press makes a field.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await expect(choice(OPERATION, 'action').getByTestId('spec-visual-value-choice-option')).toHaveText([
    'send',
    'receive',
  ]);
  await expect(marked(OPERATION, 'action', 'send')).toBeChecked();
  await expect(lead).toHaveText('Send');
  await expect(operation.getByTestId('spec-visual-value')).toHaveText([
    'sendSubscribe',
    'Follow the notes carrying a tag',
  ]);

  // A press on the other member writes it: the mark and the line's lead follow, and the row stays open.
  await memberOf(OPERATION, 'action', 'receive').click();
  await expect(marked(OPERATION, 'action', 'receive')).toBeChecked();
  await expect(lead).toHaveText('Receive');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the set, takes the direction back; redo writes it again.
  await page.keyboard.press(undo);
  await expect(marked(OPERATION, 'action', 'send')).toBeChecked();
  await expect(lead).toHaveText('Send');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(marked(OPERATION, 'action', 'receive')).toBeChecked();
  await expect(lead).toHaveText('Receive');

  // The server lists its number as a value to press and its true or false whole, each as the text writes it.
  const server = visualRow(SERVER);
  await openRow(server);
  await expect(saidIn(server)).toHaveText([
    'Nameproduction',
    'Hostws.openheaders.com',
    'Protocolwss',
    'x-retries3',
    'x-internaltruefalse',
  ]);
  await expect(marked(SERVER, 'x-internal', 'true')).toBeChecked();
  await memberOf(SERVER, 'x-internal', 'false').click();
  await expect(marked(SERVER, 'x-internal', 'false')).toBeChecked();
  await expect(server).toHaveAttribute('data-open', 'true');

  // The number's field marks a text that is no number and never gives it; a number is written, the focus back.
  const retries = valuePress(SERVER, 'x-retries');
  await retries.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('3');
  await page.keyboard.type('three');
  await expect(input).toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(retries).toHaveText('3');
  await retries.click();
  await page.keyboard.type('5');
  await expect(input).not.toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(retries).toHaveText('5');
  await expect(retries).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // A security scheme, from the head of its kind, which the text holds none of: its type reads as text until
  // it is pressed.
  await visual
    .locator('[data-part-key="components:securitySchemes"]:not([data-testid]) [data-testid="spec-visual-add"]')
    .click();
  const scheme = visualRow(SCHEME);
  await expect(scheme).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  const type = valuePress(SCHEME, 'type');
  const mark = scheme.getByTestId('spec-visual-row-chip');
  await expect(type).toHaveText('userPassword');
  await expect(pick).toHaveCount(0);

  // A press opens the list of the set over the value, on the member the text says, and the list holds the focus.
  await type.click();
  await expect(pick).toHaveCount(1);
  await expect(pick.getByRole('combobox')).toBeFocused();
  await expect(listed).toHaveText([
    'userPassword',
    'apiKey',
    'X509',
    'symmetricEncryption',
    'asymmetricEncryption',
    'httpApiKey',
    'http',
    'oauth2',
    'openIdConnect',
    'plain',
    'scramSha256',
    'scramSha512',
    'gssapi',
  ]);

  // By the keyboard: the next member, at Enter. The list is gone and stays gone, and the value holds the focus.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(type).toHaveText('apiKey');
  await expect(mark).toHaveText('apiKey');
  await expect(pick).toHaveCount(0);
  await expect(type).toBeFocused();
  await expect(scheme).toHaveAttribute('data-open', 'true');

  // The page's undo key, from the value, takes the type back; redo writes it again.
  await page.keyboard.press(undo);
  await expect(type).toHaveText('userPassword');
  await expect(mark).toHaveText('userPassword');
  await page.keyboard.press(redo);
  await expect(type).toHaveText('apiKey');

  // Escape, and the list left for another control, write nothing.
  await type.click();
  await expect(pick).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(pick).toHaveCount(0);
  await expect(type).toHaveText('apiKey');
  await expect(type).toBeFocused();
  await type.click();
  await expect(pick).toHaveCount(1);
  await visual.getByTestId('spec-visual-head').getByText('Live changes to notes, over WebSocket').click();
  await expect(pick).toHaveCount(0);
  await expect(type).toHaveText('apiKey');
  await expect(type).not.toBeFocused();

  // A scheme of this type says where its key is carried: More fields writes it, and the set of its type
  // stands whole.
  await scheme.getByTestId('spec-visual-fields-press').click();
  await scheme.locator('[data-testid="spec-visual-field-add"][data-field="in"]').click();
  await expect(choice(SCHEME, 'in').getByTestId('spec-visual-value-choice-option')).toHaveText(['user', 'password']);
  await expect(marked(SCHEME, 'in', 'user')).toBeChecked();
  await memberOf(SCHEME, 'in', 'password').click();
  await expect(marked(SCHEME, 'in', 'password')).toBeChecked();

  // By a press: another type from the list. What the key was carried in is none of the new type's set, so it
  // reads as text, and its press lists that set.
  await type.click();
  await listedMember('httpApiKey').click();
  await expect(pick).toHaveCount(0);
  await expect(type).toHaveText('httpApiKey');
  await expect(mark).toHaveText('httpApiKey');
  await expect(type).toBeFocused();
  await expect(choice(SCHEME, 'in')).toHaveCount(0);
  const carried = valuePress(SCHEME, 'in');
  await expect(carried).toHaveText('password');
  await carried.click();
  await expect(listed).toHaveText(['query', 'header', 'cookie']);
  await listedMember('header').click();
  await expect(pick).toHaveCount(0);
  await expect(marked(SCHEME, 'in', 'header')).toBeChecked();

  // The set now stands whole where the press was, and holds the focus the press held: the undo key, from
  // it, makes the value a text outside its set again, the focus on its press; redo, a member.
  await expect(choice(SCHEME, 'in')).toBeFocused();
  await page.keyboard.press(undo);
  await expect(carried).toHaveText('password');
  await expect(carried).toBeFocused();
  await page.keyboard.press(redo);
  await expect(marked(SCHEME, 'in', 'header')).toBeChecked();
  await expect(choice(SCHEME, 'in')).toBeFocused();

  // Spec Preview reads the operation and says its direction in its mark alone: the window changes nothing.
  await leadCaretTo(operation);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('sendSubscribe');
  await expect(preview.getByTestId('spec-card-action')).toHaveText('↓ Receive');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="action"]')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-value-choice')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);

  // The text's own face holds each value as its kind writes it: a number and false plain, a member unquoted.
  await openRow(server);
  await server.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('x-retries: 5');
  await expect(lines).toContainText('x-internal: false');
  await expect(lines).not.toContainText('three');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(scheme);
  await scheme.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('type: httpApiKey');
  await expect(lines).toContainText('in: header');
});

test('T17 — Visual lets a part name another: the channel an operation is on reads as its name, the link that leads to it, with a press beside it that opens the list of the document’s channels, each with its address; a channel picked by the keyboard or by a press is written as a pointer on the reference’s own line, the row’s line following and the focus back on the press; Escape, the channel it names and the list left write nothing; the page’s undo and redo keys step it from the press; a channel the page adds joins the list; a reusable reply’s channel, written by More fields naming the document’s last, is picked the same way; Spec Preview draws the link alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Relations');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const OPERATION = 'asyncOperation:sendSubscribe';
  const REPLY = 'component:replies:newReply';
  /** The channel an open row says it is on: its field, the name that leads there, and the press beside the name. */
  const channelOf = (outlineKey: string) =>
    visualRow(outlineKey).locator('[data-testid="spec-card-field"][data-field="channel"]');
  const leadOf = (outlineKey: string) => channelOf(outlineKey).getByTestId('spec-card-go');
  const namesOf = (outlineKey: string) => channelOf(outlineKey).getByTestId('spec-visual-value-names');
  /** The list a press opens over the name; its members are drawn over the page. */
  const pick = visual.getByTestId('spec-visual-value-pick');
  const listed = page.getByTestId('spec-visual-value-pick-option');
  const listedPart = (written: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${written}"]`);
  const operation = visualRow(OPERATION);
  const place = operation.getByTestId('spec-visual-row-place');

  // An operation's open row says its channel by its name, the address beside it; the name is the link it
  // was, and the press beside it is named by the channel. The row's values typed are still its name and its summary.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await expect(channelOf(OPERATION)).toHaveText('ChannelnoteEvents/notes/events');
  await expect(leadOf(OPERATION)).toHaveAttribute('data-outline-key', 'channel:noteEvents');
  await expect(namesOf(OPERATION)).toHaveAttribute('aria-label', 'noteEvents');
  await expect(operation.getByTestId('spec-visual-value')).toHaveText([
    'sendSubscribe',
    'Follow the notes carrying a tag',
  ]);
  await expect(pick).toHaveCount(0);

  // The press opens the list over the name, on the channel the text names: every channel of the document,
  // each with where it is reached. The list holds the focus.
  await namesOf(OPERATION).click();
  await expect(pick).toHaveCount(1);
  await expect(pick.getByRole('combobox')).toBeFocused();
  await expect(pick).toHaveText('noteEvents');
  await expect(listed).toHaveText(['noteEvents/notes/events', 'presence/notes/presence']);
  await expect(leadOf(OPERATION)).toHaveCount(0);

  // By the keyboard: the next channel, at Enter. The reference alone is written; the name, the address
  // beside it and the row's line follow, the row stays open, and the press holds the focus.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(channelOf(OPERATION)).toHaveText('Channelpresence/notes/presence');
  await expect(leadOf(OPERATION)).toHaveAttribute('data-outline-key', 'channel:presence');
  await expect(place).toHaveText('/notes/presence');
  await expect(pick).toHaveCount(0);
  await expect(namesOf(OPERATION)).toBeFocused();
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the press, puts the operation back on its channel; redo moves it again.
  await page.keyboard.press(undo);
  await expect(channelOf(OPERATION)).toHaveText('ChannelnoteEvents/notes/events');
  await expect(place).toHaveText('/notes/events');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(channelOf(OPERATION)).toHaveText('Channelpresence/notes/presence');
  await expect(place).toHaveText('/notes/presence');

  // Escape, the channel the text names already, and the list left for another control write nothing.
  await namesOf(OPERATION).click();
  await expect(pick).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(pick).toHaveCount(0);
  await expect(namesOf(OPERATION)).toBeFocused();
  await namesOf(OPERATION).click();
  await page.keyboard.press('Enter');
  await expect(pick).toHaveCount(0);
  await expect(channelOf(OPERATION)).toHaveText('Channelpresence/notes/presence');
  await namesOf(OPERATION).click();
  await expect(pick).toHaveCount(1);
  await visual.getByTestId('spec-visual-head').getByText('Live changes to notes, over WebSocket').click();
  await expect(pick).toHaveCount(0);
  await expect(channelOf(OPERATION)).toHaveText('Channelpresence/notes/presence');
  await expect(namesOf(OPERATION)).not.toBeFocused();

  // By a press: the first channel again, from the list.
  await namesOf(OPERATION).click();
  await listedPart('#/channels/noteEvents').click();
  await expect(pick).toHaveCount(0);
  await expect(channelOf(OPERATION)).toHaveText('ChannelnoteEvents/notes/events');
  await expect(place).toHaveText('/notes/events');
  await expect(namesOf(OPERATION)).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // A channel added on the page is one the list holds from then on; no other reference names it.
  await visual.locator('[data-part-key="channels"]:not([data-testid]) [data-testid="spec-visual-add"]').click();
  await expect(visualRow('channel:newChannel')).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  await openRow(operation);
  await namesOf(OPERATION).click();
  await expect(listed).toHaveText(['noteEvents/notes/events', 'presence/notes/presence', 'newChannel/new-channel']);
  await listedPart('#/channels/newChannel').click();
  await expect(channelOf(OPERATION)).toHaveText('ChannelnewChannel/new-channel');
  await expect(place).toHaveText('/new-channel');
  await expect(cleanStrip()).toHaveText('No problems found');

  // A reusable reply, from the head of its kind, which the text holds none of, says no channel: More fields
  // writes one, naming the document's last channel, and it is picked as an operation's is.
  await visual
    .locator('[data-part-key="components:replies"]:not([data-testid]) [data-testid="spec-visual-add"]')
    .click();
  const reply = visualRow(REPLY);
  await expect(reply).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  await expect(channelOf(REPLY)).toHaveCount(0);
  await reply.getByTestId('spec-visual-fields-press').click();
  await reply.locator('[data-testid="spec-visual-field-add"][data-field="channel"]').click();
  await expect(channelOf(REPLY)).toHaveText('ChannelnewChannel/new-channel');
  await expect(reply.locator('[data-testid="spec-visual-field-add"][data-field="channel"]')).toHaveCount(0);
  await namesOf(REPLY).click();
  await expect(pick).toHaveText('newChannel');
  await expect(listed).toHaveText(['noteEvents/notes/events', 'presence/notes/presence', 'newChannel/new-channel']);
  await listedPart('#/channels/noteEvents').click();
  await expect(channelOf(REPLY)).toHaveText('ChannelnoteEvents/notes/events');
  await expect(namesOf(REPLY)).toBeFocused();
  await expect(reply).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The name still leads to its channel: the channel's row opens, and the reply's stays open.
  await leadOf(REPLY).click();
  await expect(visualRow('channel:noteEvents')).toHaveAttribute('data-open', 'true');
  await expect(reply).toHaveAttribute('data-open', 'true');

  // Spec Preview reads the operation and draws its channel as the link alone: the window changes nothing.
  await leadCaretTo(operation);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('sendSubscribe');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="channel"]')).toHaveText(
    'ChannelnewChannel/new-channel',
  );
  await expect(preview.getByTestId('spec-visual-value-names')).toHaveCount(0);
  await expect(visual.getByTestId('spec-visual-value-names')).toHaveCount(1);

  // The text's own face holds the operation's reference as a pointer on its own line, quoted: the one
  // reference to the channel the page added.
  await operation.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText("$ref: '#/channels/newChannel'");
});

// ── T18: a list of names ticked on the Visual face ──────────────────

test('T18 — Visual lets a part list the parts it names: an operation that lists no message draws an empty box that says what its press adds, under the note; the press opens the messages of its channel, and one picked writes the list with its first item: a chip, the operation reads that message alone, the row open and the focus on the press; the page’s undo and redo keys step it from the press; the keyboard lists another, a chip’s press takes its item out, and the last one takes the list with it; a listed message of the channel the operation was on is a chip as the text writes it, and its press takes it out with the page holding the focus; a channel’s servers are a box among its own fields, a name in a chip still leading to its part; Spec Preview draws the names alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  const { row } = await createSpec(/AsyncAPI 3\.0/, 'Note Lists');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const OPERATION = 'asyncOperation:sendSubscribe';
  const CHANNEL = 'channel:noteEvents';
  const SUBSCRIBE = '#/channels/noteEvents/messages/subscribe';
  const NOTE_EVENT = '#/channels/noteEvents/messages/noteEvent';
  const PING = '#/channels/presence/messages/ping';
  const PRODUCTION = '#/servers/production';
  const DEVELOPMENT = '#/servers/development';
  const EVERY_MESSAGE = 'No message is listed, so every message of the channel applies.';
  const EVERY_SERVER = 'On every server of the document.';
  /** The box an open row draws its one list of names in, the chips of the parts it lists, and one of them by the pointer to it. */
  const boxOf = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-names');
  const chipsOf = (outlineKey: string) => boxOf(outlineKey).getByTestId('spec-visual-names-part');
  const chipOf = (outlineKey: string, written: string) =>
    boxOf(outlineKey).locator(`[data-testid="spec-visual-names-part"][data-value="${written}"]`);
  /** The press of a chip that takes its part out, and the box's own press that lists one more. */
  const outOf = (outlineKey: string, written: string) => chipOf(outlineKey, written).getByRole('button');
  const moreOf = (outlineKey: string) => boxOf(outlineKey).getByTestId('spec-visual-names-add');
  /** The parts the pressed box offers, and one of them by the pointer to it. */
  const offered = page.getByTestId('spec-visual-value-pick-option');
  const offer = (written: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${written}"]`);
  /** What a box holds that is none of its parts. */
  const straysOf = (outlineKey: string) => boxOf(outlineKey).getByTestId('spec-visual-names-stray');
  /** The note a row's list says; a message the row says whole says of its own example where that came from. */
  const noteOf = (outlineKey: string) =>
    visualRow(outlineKey).getByTestId('spec-card-note').filter({ hasNotText: 'Made from the schema.' });
  const operation = visualRow(OPERATION);
  const channel = visualRow(CHANNEL);
  // The headings of what the operation says: one of what it does not say yet is always there, and none of these.
  const headings = operation.locator('section:not([data-lacks]) > [data-testid="spec-card-heading"]');

  // An operation that lists no message: a box with no chip, which says what its press adds, under the note
  // that says what that means; the card reads every message, and the press offers each.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await unfoldParts(operation);
  await expect(chipsOf(OPERATION)).toHaveCount(0);
  await expect(moreOf(OPERATION)).toHaveText('Add messages');
  await expect(noteOf(OPERATION)).toHaveText(EVERY_MESSAGE);
  await expect(headings).toHaveText(['Messages', /^subscribe/, /^noteEvent/]);
  await moreOf(OPERATION).click();
  await expect(offered).toHaveText(['subscribe', 'noteEvent']);

  // A message picked writes the list with that one message: its chip stands, named by the message, the note
  // is gone, the card reads that message alone, the row stays open and the press holds the focus.
  await offer(SUBSCRIBE).click();
  await expect(chipsOf(OPERATION)).toHaveText(['subscribe']);
  await expect(outOf(OPERATION, SUBSCRIBE)).toHaveAttribute('aria-label', 'Remove subscribe');
  await expect(noteOf(OPERATION)).toHaveCount(0);
  await expect(headings).toHaveText(['Messages', /^subscribe/]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(moreOf(OPERATION)).toBeFocused();
  // After a chip the press is its mark alone.
  await expect(moreOf(OPERATION)).toHaveText('');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the press, takes the list back; redo writes it again. The press keeps the focus.
  await page.keyboard.press(undo);
  await expect(chipsOf(OPERATION)).toHaveCount(0);
  await expect(noteOf(OPERATION)).toHaveText(EVERY_MESSAGE);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(moreOf(OPERATION)).toBeFocused();
  await page.keyboard.press(redo);
  await expect(chipsOf(OPERATION)).toHaveText(['subscribe']);
  await expect(noteOf(OPERATION)).toHaveCount(0);
  await expect(moreOf(OPERATION)).toBeFocused();

  // By the keyboard: the press at Enter, then the one message left to name at Enter. The list holds both, and
  // no part is left to name: the press is gone with it, and the page holds the focus.
  await page.keyboard.press('Enter');
  await expect(offered).toHaveText(['noteEvent']);
  await page.keyboard.press('Enter');
  await expect(chipsOf(OPERATION)).toHaveText(['subscribe', 'noteEvent']);
  await expect(headings).toHaveText(['Messages', /^subscribe/, /^noteEvent/]);
  await expect(moreOf(OPERATION)).toHaveCount(0);
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // A chip's press takes its item out and no other; undo brings it back, redo takes it again, the row open.
  await outOf(OPERATION, SUBSCRIBE).click();
  await expect(chipsOf(OPERATION)).toHaveText(['noteEvent']);
  await expect(headings).toHaveText(['Messages', /^noteEvent/]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await page.keyboard.press(undo);
  await expect(chipsOf(OPERATION)).toHaveText(['subscribe', 'noteEvent']);
  await expect(headings).toHaveText(['Messages', /^subscribe/, /^noteEvent/]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(chipsOf(OPERATION)).toHaveText(['noteEvent']);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The last chip's press takes the list with it: the note is back, and the card reads every message.
  await outOf(OPERATION, NOTE_EVENT).click();
  await expect(chipsOf(OPERATION)).toHaveCount(0);
  await expect(noteOf(OPERATION)).toHaveText(EVERY_MESSAGE);
  await expect(headings).toHaveText(['Messages', /^subscribe/, /^noteEvent/]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The operation lists a message, then is put on another channel: the message it still lists is none of
  // that channel's. The box draws it after its parts, a chip as the text writes it; nothing else says so.
  await moreOf(OPERATION).click();
  await offer(SUBSCRIBE).click();
  await expect(chipsOf(OPERATION)).toHaveText(['subscribe']);
  await operation
    .locator('[data-testid="spec-card-field"][data-field="channel"]')
    .getByTestId('spec-visual-value-names')
    .click();
  await page.locator('[data-testid="spec-visual-value-pick-option"][data-value="#/channels/presence"]').click();
  await expect(chipsOf(OPERATION)).toHaveCount(0);
  await expect(straysOf(OPERATION)).toHaveText([SUBSCRIBE]);
  await expect(straysOf(OPERATION).locator('[data-ruled-out]')).toHaveAttribute('data-ruled-out', 'true');
  await moreOf(OPERATION).click();
  await expect(offered).toHaveText(['ping']);
  await page.keyboard.press('Escape');
  await expect(offered).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // Its press takes it out: it leaves the row, the page holds the focus, and the operation takes every
  // message of the channel it is on. The page's undo key brings it back, redo takes it again.
  await straysOf(OPERATION).getByRole('button').click();
  await expect(straysOf(OPERATION)).toHaveCount(0);
  await expect(visual).toBeFocused();
  await expect(noteOf(OPERATION)).toHaveText(EVERY_MESSAGE);
  // The channel writes that message in place: the operation's row says it whole under its name.
  await expect(headings).toHaveText(['Messages', /^ping/, 'Payload', 'Example']);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(straysOf(OPERATION)).toHaveText([SUBSCRIBE]);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(straysOf(OPERATION)).toHaveCount(0);
  await moreOf(OPERATION).click();
  await offer(PING).click();
  await expect(chipsOf(OPERATION)).toHaveText(['ping']);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A channel that names no server: the box stands on a line of the channel's own fields, under no heading,
  // with no chip and the words of what its press adds, over its own note. A server picked writes the list
  // as the channel's last lines; the row stays open and the press holds the focus.
  await openRow(channel);
  const servers = channel.locator('[data-testid="spec-card-field"][data-field="servers"]');
  await expect(servers.getByTestId('spec-card-fact-label')).toHaveText('Servers');
  await expect(servers.getByTestId('spec-visual-names')).toHaveCount(1);
  await expect(channel.getByTestId('spec-card-heading').filter({ hasText: /^Servers/ })).toHaveCount(0);
  await expect(chipsOf(CHANNEL)).toHaveCount(0);
  await expect(moreOf(CHANNEL)).toHaveText('Add servers');
  await expect(servers.getByTestId('spec-card-field-note')).toHaveText(EVERY_SERVER);
  await moreOf(CHANNEL).click();
  await expect(offered).toHaveText(['production', 'development']);
  await offer(DEVELOPMENT).click();
  await expect(chipsOf(CHANNEL)).toHaveText(['development']);
  await expect(servers.getByTestId('spec-card-field-note')).toHaveCount(0);
  await expect(channel).toHaveAttribute('data-open', 'true');
  await expect(moreOf(CHANNEL)).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the channel and draws the server it names as a name that leads there: no box.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('noteEvents');
  await expect(preview.getByTestId('spec-card-link').filter({ hasText: 'development' })).toHaveCount(1);
  await expect(preview.getByTestId('spec-visual-names')).toHaveCount(0);
  await expect(channel.getByTestId('spec-visual-names')).toHaveCount(1);

  // The name in a chip is still the link that leads to its part: the server's row opens, the channel's
  // stays open.
  await chipOf(CHANNEL, DEVELOPMENT).getByTestId('spec-card-go').click();
  await expect(visualRow('server:development')).toHaveAttribute('data-open', 'true');
  await expect(channel).toHaveAttribute('data-open', 'true');

  // The text's own face holds each list as items of its own lines, a quoted pointer each: the one reference
  // to that server, and the one to that message.
  await openRow(channel);
  await channel.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText(`- $ref: '${DEVELOPMENT}'`);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await operation.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText(`- $ref: '${PING}'`);
  await expect(lines).not.toContainText(SUBSCRIBE);

  // A list written as its section's last lines, the next section's key straight under it: the blank line
  // above Operations is taken out in the text, and the last channel lists a server. That name taken out
  // again leaves the caret in the channel that listed it, not on the group its lines stood above: the row
  // stays open, and the page's undo key brings the list back to the same open row.
  const PRESENCE = 'channel:presence';
  const presence = visualRow(PRESENCE);
  await row('operations').click();
  await page.keyboard.press('Backspace');
  await expect(cleanStrip()).toHaveText('No problems found');
  // The tab has read the text typed once the sidebar marks the group the caret stands on again; the page
  // then opens no row.
  await expect(row('operations')).toHaveClass(/(^|\s)selected(\s|$)/);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.locator('[data-testid="spec-visual-row"][data-open="true"]')).toHaveCount(0);
  await openRow(presence);
  await moreOf(PRESENCE).click();
  await offer(PRODUCTION).click();
  await expect(chipsOf(PRESENCE)).toHaveText(['production']);
  await expect(presence).toHaveAttribute('data-open', 'true');
  await outOf(PRESENCE, PRODUCTION).click();
  await expect(presence).toHaveAttribute('data-open', 'true');
  await expect(presence.getByTestId('spec-card-field-note')).toHaveText(EVERY_SERVER);
  await expect(chipsOf(PRESENCE)).toHaveCount(0);
  await page.keyboard.press(undo);
  await expect(chipsOf(PRESENCE)).toHaveText(['production']);
  await expect(presence).toHaveAttribute('data-open', 'true');
});

// ── T19: a reply's messages and a part's traits ticked on the Visual face ──

test('T19 — Visual lets a reply list its messages and a part its traits: an operation draws no traits while the text holds no trait of an operation, and a box with its press alone once it holds one, with no sentence; the trait picked writes the list, its chip stands and the row stays open, the page holding the focus once no trait is left to name; the page’s undo and redo keys step it, and the chip’s press takes the list out; a reusable reply draws no messages until it says a channel, then a box over the messages of that channel in its own field; put on another channel, the message it still lists is a chip as the text writes it and its press takes it out with the page holding the focus; Spec Preview draws the names alone, and no traits for an operation that takes none', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Traits');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const OPERATION = 'asyncOperation:sendSubscribe';
  const OTHER = 'asyncOperation:onNoteEvent';
  const TRAIT = '#/components/operationTraits/newOperationTrait';
  const REPLY = 'component:replies:newReply';
  const PING = '#/channels/presence/messages/ping';
  const SUBSCRIBE = '#/channels/noteEvents/messages/subscribe';
  const operation = visualRow(OPERATION);
  const other = visualRow(OTHER);
  const reply = visualRow(REPLY);
  /** The Add at the head of a kind of reusable part, which writes its first where the text holds none. */
  const kindAdd = (group: string) =>
    visual.locator(`[data-part-key="${group}"]:not([data-testid]) [data-testid="spec-visual-add"]`);
  /** The traits an open row draws, under their heading: the chips of the ones it lists, and the press that lists one more. */
  const traitsOf = (outlineKey: string) =>
    visualRow(outlineKey)
      .locator('section')
      // A part that starts folded says how many it holds after its words.
      .filter({ has: page.getByTestId('spec-card-heading').filter({ hasText: /^Operation Traits\d*$/ }) });
  const traitChips = (outlineKey: string) => traitsOf(outlineKey).getByTestId('spec-visual-names-part');
  const traitMore = (outlineKey: string) => traitsOf(outlineKey).getByTestId('spec-visual-names-add');
  /** The parts a pressed box offers, and one of them by the pointer to it. */
  const offered = page.getByTestId('spec-visual-value-pick-option');
  const offer = (written: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${written}"]`);
  /** The messages the reply's open row lists: its field, the chips in it, its press, and what is none of its parts. */
  const messages = reply.locator('[data-testid="spec-card-field"][data-field="messages"]');
  const messageChips = messages.getByTestId('spec-visual-names-part');
  const messageMore = messages.getByTestId('spec-visual-names-add');
  const strays = messages.getByTestId('spec-visual-names-stray');

  // The text holds no trait of an operation: an operation's open row draws no traits, and its one box is
  // its messages'.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(operation);
  await unfoldParts(operation);
  await expect(traitsOf(OPERATION)).toHaveCount(0);
  await expect(operation.getByTestId('spec-visual-names')).toHaveCount(1);

  // A trait of an operation, from the head of its kind, which the text holds none of: every operation's open
  // row then draws a box for its traits, with no chip and the words of what its press adds, and no sentence
  // under the heading.
  await kindAdd('components:operationTraits').click();
  await expect(visualRow('component:operationTraits:newOperationTrait')).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  await openRow(operation);
  await unfoldParts(operation);
  await expect(traitChips(OPERATION)).toHaveCount(0);
  await expect(traitMore(OPERATION)).toHaveText('Add operation traits');
  await expect(traitsOf(OPERATION).getByTestId('spec-card-note')).toHaveCount(0);

  // The press opens the traits there are to name, and the one picked writes the list with it: its chip
  // stands, named by the trait, the row stays open, and — no trait left to name — the press is gone and the
  // page holds the focus.
  await traitMore(OPERATION).click();
  await expect(offered).toHaveText(['newOperationTrait']);
  await offer(TRAIT).click();
  await expect(traitChips(OPERATION)).toHaveText(['newOperationTrait']);
  await expect(traitChips(OPERATION).getByRole('button')).toHaveAttribute('aria-label', 'Remove newOperationTrait');
  await expect(traitMore(OPERATION)).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key takes the list back; redo writes it again. The row stays open.
  await page.keyboard.press(undo);
  await expect(traitChips(OPERATION)).toHaveCount(0);
  await expect(traitMore(OPERATION)).toHaveText('Add operation traits');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(traitChips(OPERATION)).toHaveText(['newOperationTrait']);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The chip's press takes the trait out, and the list with it: the box stands with its press alone under
  // its heading. Undo brings it back.
  await traitChips(OPERATION).getByRole('button').click();
  await expect(traitChips(OPERATION)).toHaveCount(0);
  await expect(traitMore(OPERATION)).toHaveText('Add operation traits');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await page.keyboard.press(undo);
  await expect(traitChips(OPERATION)).toHaveText(['newOperationTrait']);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // A reusable reply, from the head of its kind, says no channel: no message stands to name, and it draws no
  // `messages` at all.
  await kindAdd('components:replies').click();
  await expect(reply).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  await expect(messages).toHaveCount(0);
  await expect(reply.getByTestId('spec-visual-names')).toHaveCount(0);

  // More fields writes its channel, naming the document's last: the reply then draws a box over the
  // messages of that channel in its `messages` field, with no chip and no sentence.
  await reply.getByTestId('spec-visual-fields-press').click();
  await reply.locator('[data-testid="spec-visual-field-add"][data-field="channel"]').click();
  await expect(messageChips).toHaveCount(0);
  await expect(messageMore).toHaveText('Add messages');
  await expect(reply.getByTestId('spec-card-note')).toHaveCount(0);

  // The message picked writes the list as the reply's own lines; undo and redo step it from the page.
  await messageMore.click();
  await expect(offered).toHaveText(['ping']);
  await offer(PING).click();
  await expect(messageChips).toHaveText(['ping']);
  await expect(reply).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  await page.keyboard.press(undo);
  await expect(messageChips).toHaveCount(0);
  await expect(reply).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(messageChips).toHaveText(['ping']);
  await expect(reply).toHaveAttribute('data-open', 'true');

  // The reply is put on another channel: its box offers that channel's messages, and the message it still
  // lists is none of them. It is a chip as the text writes it, ruled out.
  await reply
    .locator('[data-testid="spec-card-field"][data-field="channel"]')
    .getByTestId('spec-visual-value-names')
    .click();
  await page.locator('[data-testid="spec-visual-value-pick-option"][data-value="#/channels/noteEvents"]').click();
  await expect(messageChips).toHaveCount(0);
  await expect(strays).toHaveText([PING]);
  await expect(strays.locator('[data-ruled-out]')).toHaveAttribute('data-ruled-out', 'true');
  await messageMore.click();
  await expect(offered).toHaveText(['subscribe', 'noteEvent']);
  await page.keyboard.press('Escape');
  await expect(offered).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // Its press takes it out, and the list with it: the page holds the focus, the row stays open, and the
  // field stays with its box. A message picked then writes the list anew.
  await strays.getByRole('button').click();
  await expect(strays).toHaveCount(0);
  await expect(visual).toBeFocused();
  await expect(reply).toHaveAttribute('data-open', 'true');
  await expect(messageMore).toHaveText('Add messages');
  await messageMore.click();
  await offer(SUBSCRIBE).click();
  await expect(messageChips).toHaveText(['subscribe']);
  await expect(reply).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the reply and draws the message it lists as a name in its field: no box.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('newReply');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="messages"]')).toHaveText(
    'Messagessubscribe',
  );
  await expect(preview.getByTestId('spec-visual-names')).toHaveCount(0);

  // An operation that takes no trait: the page draws the box it could list one in, Spec Preview no traits
  // at all.
  await leadCaretTo(other);
  await unfoldParts(other);
  await expect(traitChips(OTHER)).toHaveCount(0);
  await expect(traitMore(OTHER)).toHaveText('Add operation traits');
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('onNoteEvent');
  await expect(preview.getByTestId('spec-card-heading').filter({ hasText: /^Operation Traits$/ })).toHaveCount(0);

  // The one that takes the trait reads in Spec Preview as the trait's name under the heading: no box.
  await leadCaretTo(operation);
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('sendSubscribe');
  await expect(preview.getByTestId('spec-card-heading').filter({ hasText: /^Operation Traits$/ })).toHaveCount(1);
  await expect(preview.getByTestId('spec-card-link').filter({ hasText: 'newOperationTrait' })).toHaveCount(1);
  await expect(preview.getByTestId('spec-visual-names')).toHaveCount(0);

  // The text's own face holds each list as items of its own lines, a quoted pointer each.
  await operation.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText(`- $ref: '${TRAIT}'`);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(reply);
  await reply.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText(`- $ref: '${SUBSCRIBE}'`);
  await expect(lines).not.toContainText(PING);
});

// ── T20: a value of an open set typed with its known members under it ──

test('T20 — Visual lets a value of an open set be typed with its known members under it: a server’s protocol opens as a field over the list of protocols, the one the text says marked; a typed text a member starts with marks that member and Enter writes it, the focus back on the value; a text no member starts with is written as typed and joins the list of the text’s other server; the arrow keys and a press take a member; Escape writes nothing and a field left for another control writes what was typed; the page’s undo and redo keys step it from the value; a content type More fields wrote lists the format’s one and what the text says; Spec Preview says the protocol in its mark alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await createSpec(/AsyncAPI 3\.0/, 'Note Sets');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const fieldOf = (outlineKey: string, keyword: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`);
  const valuePress = (outlineKey: string, keyword: string) =>
    fieldOf(outlineKey, keyword).getByTestId('spec-visual-value');
  const input = visual.getByTestId('spec-visual-value-input');
  const known = visual.getByTestId('spec-visual-value-known');
  // The list is a layer of the page's own, outside the face.
  const listed = page.getByTestId('spec-visual-value-known-option').filter({ visible: true });
  const marked = page
    .locator('.ant-select-item-option-active')
    .filter({ visible: true })
    .getByTestId('spec-visual-value-known-option');
  const listedMember = (member: string) =>
    page.locator(`[data-testid="spec-visual-value-known-option"][data-value="${member}"]`).filter({ visible: true });
  const SERVER = 'server:production';
  const OTHER = 'server:development';
  const server = visualRow(SERVER);
  const other = visualRow(OTHER);
  const protocol = valuePress(SERVER, 'protocol');
  const mark = server.getByTestId('spec-visual-row-protocol');

  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(server);
  await expect(protocol).toHaveText('wss');
  await expect(known).toHaveCount(0);

  // A press makes it a field over the text it says, whole, with every known protocol under it and the
  // text's own marked.
  await protocol.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('wss');
  await expect(known).toHaveCount(1);
  await expect(listed).toHaveCount(26);
  await expect(marked).toHaveText(['wss']);

  // What is typed replaces the text; the list holds the members that hold it and marks the first it starts.
  // Enter writes the marked member, once: the field is gone and stays gone, the value holds the focus.
  await page.keyboard.type('kaf');
  await expect(input).toHaveValue('kaf');
  await expect(listed).toHaveText(['kafka', 'kafka-secure']);
  await expect(marked).toHaveText(['kafka']);
  await page.keyboard.press('Enter');
  await expect(protocol).toHaveText('kafka');
  await expect(mark).toHaveText('kafka');
  await expect(known).toHaveCount(0);
  await expect(protocol).toBeFocused();
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the value, takes the protocol back; redo writes it again.
  await page.keyboard.press(`${mod}+Z`);
  await expect(protocol).toHaveText('wss');
  await expect(mark).toHaveText('wss');
  await expect(server).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(`${mod}+Shift+Z`);
  await expect(protocol).toHaveText('kafka');

  // A text no member starts with marks none, lists none, and Enter writes it as typed.
  await protocol.click();
  await page.keyboard.type('x-house');
  await expect(input).toHaveValue('x-house');
  await expect(listed).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(protocol).toHaveText('x-house');
  await expect(mark).toHaveText('x-house');
  await expect(known).toHaveCount(0);
  await expect(protocol).toBeFocused();

  // The text's other server lists it among the protocols: what the text says is known. By the keyboard:
  // the member after the one the text says, at Enter.
  await openRow(other);
  const otherProtocol = valuePress(OTHER, 'protocol');
  await expect(otherProtocol).toHaveText('ws');
  await otherProtocol.click();
  await expect(input).toHaveValue('ws');
  await expect(listed).toHaveCount(27);
  await expect(listedMember('x-house')).toHaveCount(1);
  await expect(marked).toHaveText(['ws']);
  await page.keyboard.press('ArrowDown');
  await expect(marked).toHaveText(['wss']);
  await page.keyboard.press('Enter');
  await expect(otherProtocol).toHaveText('wss');
  await expect(known).toHaveCount(0);
  await expect(otherProtocol).toBeFocused();
  await expect(other).toHaveAttribute('data-open', 'true');

  // By a press on a member: written, the focus back on the value.
  await otherProtocol.click();
  await listedMember('mqtt').click();
  await expect(otherProtocol).toHaveText('mqtt');
  await expect(known).toHaveCount(0);
  await expect(otherProtocol).toBeFocused();

  // Escape writes nothing, whatever was typed.
  await otherProtocol.click();
  await page.keyboard.type('never');
  await page.keyboard.press('Escape');
  await expect(known).toHaveCount(0);
  await expect(otherProtocol).toHaveText('mqtt');
  await expect(otherProtocol).toBeFocused();

  // A field left for another control writes what was typed — not the member it marks — and the focus stays
  // where it went.
  await otherProtocol.click();
  await page.keyboard.type('amq');
  await expect(marked).toHaveText(['amqp']);
  await visual.getByTestId('spec-visual-head').getByText('Live changes to notes, over WebSocket').click();
  await expect(known).toHaveCount(0);
  await expect(otherProtocol).toHaveText('amq');
  await expect(otherProtocol).not.toBeFocused();
  await expect(other).toHaveAttribute('data-open', 'true');

  // A content type More fields writes for a message is of a set too: the format's one, and no other while
  // the text says none. One typed is written, and the next message's list holds it.
  const EVENT = 'message:NoteEvent';
  const SUBSCRIBE = 'message:Subscribe';
  const CLOUD = 'application/cloudevents+json';
  const addContentType = async (outlineKey: string) => {
    const row = visualRow(outlineKey);
    await openRow(row);
    await row.getByTestId('spec-visual-fields-press').click();
    await row.locator('[data-testid="spec-visual-field-add"][data-field="contentType"]').click();
    await expect(valuePress(outlineKey, 'contentType')).toHaveText('application/json');
  };
  await addContentType(EVENT);
  await valuePress(EVENT, 'contentType').click();
  await expect(input).toHaveValue('application/json');
  await expect(listed).toHaveText(['application/json']);
  await page.keyboard.type(CLOUD);
  await expect(listed).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(valuePress(EVENT, 'contentType')).toHaveText(CLOUD);
  await expect(valuePress(EVENT, 'contentType')).toBeFocused();
  await addContentType(SUBSCRIBE);
  await valuePress(SUBSCRIBE, 'contentType').click();
  await expect(listed).toHaveText([CLOUD, 'application/json']);
  await listedMember(CLOUD).click();
  await expect(valuePress(SUBSCRIBE, 'contentType')).toHaveText(CLOUD);
  await expect(valuePress(SUBSCRIBE, 'contentType')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the server and says its protocol in its mark alone: the window changes nothing.
  await leadCaretTo(server);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('production');
  await expect(preview.getByTestId('spec-card-chip')).toHaveText('X-HOUSE');
  await expect(preview.getByTestId('spec-card-field')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-value-known')).toHaveCount(0);

  // The text's own face holds each value on its own line, as typed or as picked.
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  await server.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('protocol: x-house');
  await expect(lines).toContainText('protocol: amq');
  await expect(lines).not.toContainText('never');
  await expect(lines).not.toContainText('protocol: kafka');
});

// ── T21: a description typed as markdown on the Visual face ─────────

test('T21 — Visual lets a description be typed as markdown: the document’s own reads as markdown with a press beside it, and a press on the markdown opens nothing; the press makes it a field of many lines over the text it says, the caret at its end; Enter makes a line, and Enter with the command key writes the lines as a block under the key, which the head reads as markdown with the focus back on the press; the page’s undo and redo keys step it from the press; Escape writes nothing and a field left for another control writes; a block that stands stays one for one line; a picture is drawn as a link; an open row’s description is written as its own and the row stays open; Spec Preview draws the markdown with no press', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const WAS = 'Live changes to notes, over WebSocket';
  const PICTURE = '![the logo](https://openheaders.io/logo.png) and the [docs](https://openheaders.io/docs)';
  await createSpec(/AsyncAPI 3\.0/, 'Note Words');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const head = visual.getByTestId('spec-visual-head');
  const headText = head.getByTestId('spec-card-description');
  const markdown = headText.locator('.oh-markdown');
  const press = headText.getByTestId('spec-visual-text-press');
  const field = visual.getByTestId('spec-visual-text-input');
  const server = visual.locator('[data-testid="spec-visual-row"][data-part-key="server:production"]');

  // The head's description reads as markdown, with the page's one such press beside it: no row is open.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(markdown).toHaveText(WAS);
  await expect(visual.getByTestId('spec-visual-text-press')).toHaveCount(1);
  // The markdown is no press: it may hold links of its own.
  await markdown.click();
  await expect(field).toHaveCount(0);

  // The press makes it a field over the text it says, the caret at its end: what is typed adds to it, and
  // Enter makes a line.
  await press.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(WAS);
  await page.keyboard.type('.');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- **created**');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- deleted');
  await expect(field).toHaveValue(`${WAS}.\n\n- **created**\n- deleted`);

  // Enter with the command key writes the lines; the head reads them as markdown and the press has the focus.
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(markdown.locator('li')).toHaveText(['created', 'deleted']);
  await expect(markdown.locator('strong')).toHaveText('created');
  await expect(press).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the press, takes the lines back; redo writes them again.
  await page.keyboard.press(`${mod}+Z`);
  await expect(markdown.locator('li')).toHaveCount(0);
  await expect(markdown).toHaveText(WAS);
  await page.keyboard.press(`${mod}+Shift+Z`);
  await expect(markdown.locator('li')).toHaveText(['created', 'deleted']);

  // The text's own face holds them as a block under the key, each line in from it.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('description: |-');
  await expect(lines).toContainText(`${WAS}.`);
  await expect(lines).toContainText('- **created**');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(markdown.locator('li')).toHaveCount(2);

  // Escape writes nothing, whatever was typed, and the press has the focus back.
  await press.click();
  await expect(field).toHaveValue(`${WAS}.\n\n- **created**\n- deleted`);
  await page.keyboard.type(' Never written');
  await page.keyboard.press('Escape');
  await expect(field).toHaveCount(0);
  await expect(markdown.locator('li')).toHaveText(['created', 'deleted']);
  await expect(press).toBeFocused();

  // A field left for another place of the page writes what was typed, and takes no focus back.
  await press.click();
  await page.keyboard.type(' today');
  await visual.locator('[data-part-key="servers"]').click({ position: { x: 4, y: 8 } });
  await expect(field).toHaveCount(0);
  await expect(markdown.locator('li')).toHaveText(['created', 'deleted today']);
  await expect(press).not.toBeFocused();
  await expect(server).toHaveAttribute('data-open', 'false');

  // One line typed over the block: a picture it names is drawn as a link, beside a link of its own.
  await press.click();
  await page.keyboard.press(`${mod}+A`);
  await page.keyboard.type(PICTURE);
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(markdown.locator('a')).toHaveText(['the logo', 'docs']);
  await expect(headText.locator('img')).toHaveCount(0);
  await expect(press).toBeFocused();

  // The text's own face, the caret in the head: the block kept its mark for the one line, and holds no other.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('description: |-');
  await expect(lines).toContainText(PICTURE);
  await expect(lines).not.toContainText('Never written');
  await expect(lines).not.toContainText('deleted today');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(markdown.locator('a')).toHaveCount(2);

  // An open row's description is its part's own: written on its key's line, and the row stays open.
  await openRow(server);
  const serverText = server.getByTestId('spec-card-description');
  const serverPress = serverText.getByTestId('spec-visual-text-press');
  await expect(serverText.locator('.oh-markdown')).toHaveText('Public event stream');
  await expect(visual.getByTestId('spec-visual-text-press')).toHaveCount(2);
  await serverPress.click();
  await expect(field).toHaveValue('Public event stream');
  await page.keyboard.type(', **live**');
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(serverText.locator('.oh-markdown strong')).toHaveText('live');
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(serverPress).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // Spec Preview reads the same part and draws its markdown, with no press: the window changes nothing.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('production');
  await expect(preview.getByTestId('spec-card-description').locator('strong')).toHaveText('live');
  await expect(preview.getByTestId('spec-visual-text-press')).toHaveCount(0);

  // The text's own face, the caret in the server: its description stands on its key's line.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await expect(lines).toContainText('description: Public event stream, **live**');
});

// ── T22: a part renamed on the Visual face ──────────────────────────

// An AsyncAPI text on one line: the reusable message `Created` is named by a reference before it, on its line.
const ONE_LINE_TEXT =
  "{asyncapi: 3.0.0, info: {title: Flow, version: 1.0.0}, channels: {notes: {address: /notes, messages: {created: {$ref: '#/components/messages/Created'}}}}, components: {messages: {First: {summary: first}, Created: {summary: made}}}}";

test('T22 — Visual renames a part from its open row: a channel’s name leads its row’s body and is a field at its press, a reusable message’s Rename makes the row’s name one, and neither asks anything; Enter writes the name and every reference to the part as one edit, so the operations on a channel still read its address, the row stays open under its new name and the page holds the focus; one undo takes the name and its references back and redo writes them again; a part whose references stand above it opens under its new name; a name that holds a slash is written in a reference as a pointer writes it; a name its section holds and Escape write nothing; a field left for another control writes', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await createSpec(/AsyncAPI 3\.0/, 'Note Names');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const openRows = visual.locator('[data-testid="spec-visual-row"][data-open="true"]');
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const rename = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-row-rename');
  /**
   * The name a server's, a channel's and an operation's open row leads its body with: the press for another.
   * It is the body's first field: a message the part writes in place may say a name of its own further down.
   */
  const named = (outlineKey: string) =>
    visualRow(outlineKey).getByTestId('spec-card-field').first().getByTestId('spec-visual-value');
  const typedName = visual.getByTestId('spec-visual-value-input');
  const place = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-row-place');
  /** The operations an open channel's card lists as on it. */
  const on = (outlineKey: string) =>
    visualRow(outlineKey).locator('[data-testid="spec-card-go"][data-outline-key^="asyncOperation:"]');
  const nameField = visual.getByTestId('spec-visual-row-name-input');
  const asking = page.locator('.ant-popconfirm').filter({ visible: true });
  const showCode = async (outlineKey: string) => {
    await open(outlineKey);
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();

  // A folded row has no Rename. An open channel's body leads with its name, the press for another: its line
  // ends with "Show in code" and Delete alone.
  await showPage();
  await expect(visual.getByTestId('spec-visual-row').first()).toBeVisible();
  await expect(visual.getByTestId('spec-visual-row-rename')).toHaveCount(0);
  await open('channel:noteEvents');
  await expect(
    visualRow('channel:noteEvents').locator(
      '[data-testid="spec-visual-row-code"], [data-testid="spec-visual-row-rename"], [data-testid="spec-visual-row-delete"]',
    ),
  ).toHaveText(['Show in code', 'Delete']);
  await expect(visualRow('channel:noteEvents').getByTestId('spec-card-field').first()).toHaveText('NamenoteEvents');
  // Two operations are on the channel: each reads its address through its reference to it.
  await expect(on('channel:noteEvents')).toHaveText([/sendSubscribe$/, /onNoteEvent$/]);
  await expect(place('asyncOperation:sendSubscribe')).toHaveText('/notes/events');
  await expect(place('asyncOperation:onNoteEvent')).toHaveText('/notes/events');

  // Its press makes the name a field over the name, whole, and asks nothing first.
  await named('channel:noteEvents').click();
  await expect(typedName).toBeFocused();
  await expect(typedName).toHaveValue('noteEvents');
  await expect(asking).toHaveCount(0);
  await expect(visualRow('channel:noteEvents')).toHaveAttribute('data-open', 'true');

  // Enter writes the name, and with it every reference to the channel: the row is open under its new name,
  // the operations on it still read its address, and the page holds the focus.
  await page.keyboard.insertText('events');
  await page.keyboard.press('Enter');
  await expect(visualRow('channel:events')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('channel:noteEvents')).toHaveCount(0);
  await expect(typedName).toHaveCount(0);
  await expect(visualRow('channel:events').getByTestId('spec-visual-row-name')).toHaveText('events');
  await expect(named('channel:events')).toHaveText('events');
  await expect(on('channel:events')).toHaveText([/sendSubscribe$/, /onNoteEvent$/]);
  await expect(place('asyncOperation:sendSubscribe')).toHaveText('/notes/events');
  await expect(place('asyncOperation:onNoteEvent')).toHaveText('/notes/events');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key takes the name and its references back as one step; redo writes them again.
  await page.keyboard.press(`${mod}+Z`);
  await expect(visualRow('channel:noteEvents')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('channel:events')).toHaveCount(0);
  await expect(on('channel:noteEvents')).toHaveText([/sendSubscribe$/, /onNoteEvent$/]);
  await expect(place('asyncOperation:onNoteEvent')).toHaveText('/notes/events');
  await page.keyboard.press(`${mod}+Shift+Z`);
  await expect(visualRow('channel:events')).toHaveAttribute('data-open', 'true');
  await expect(on('channel:events')).toHaveText([/sendSubscribe$/, /onNoteEvent$/]);
  await expect(place('asyncOperation:sendSubscribe')).toHaveText('/notes/events');

  // The text's own face, the caret in an operation: its reference says the new name, in the quotes it stood in.
  await showCode('asyncOperation:sendSubscribe');
  await expect(lines).toContainText("$ref: '#/channels/events'");
  await showPage();

  // A reusable message a channel names above it: its row's body leads with no name, so Rename stands on its
  // line, between "Show in code" and Delete, and makes the line's name a field. The reference above grows, and
  // the row that opens is the message's, under its new name. A schema of the same name is another part.
  await open('message:NoteEvent');
  const stood = await openRows.count();
  await expect(
    visualRow('message:NoteEvent').locator(
      '[data-testid="spec-visual-row-code"], [data-testid="spec-visual-row-rename"], [data-testid="spec-visual-row-delete"]',
    ),
  ).toHaveText(['Show in code', 'Rename', 'Delete']);
  await rename('message:NoteEvent').click();
  await expect(nameField).toBeFocused();
  await expect(nameField).toHaveValue('NoteEvent');
  await page.keyboard.insertText('NoteEventChanged');
  await page.keyboard.press('Enter');
  await expect(visualRow('message:NoteEventChanged')).toHaveAttribute('data-open', 'true');
  await expect(openRows).toHaveCount(stood);
  await expect(visualRow('message:NoteEvent')).toHaveCount(0);
  await expect(visualRow('schema:NoteEvent')).toHaveCount(1);
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode('channel:events');
  await expect(lines).toContainText("$ref: '#/components/messages/NoteEventChanged'");
  await showPage();

  // A name that holds a slash: the key says it as typed, and the reference as a pointer writes one.
  await open('channel:presence');
  await expect(place('asyncOperation:sendPing')).toHaveText('/notes/presence');
  await named('channel:presence').click();
  await page.keyboard.insertText('notes/presence');
  await page.keyboard.press('Enter');
  await expect(visualRow('channel:notes/presence')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('channel:notes/presence').getByTestId('spec-visual-row-name')).toHaveText('notes/presence');
  await expect(on('channel:notes/presence')).toHaveText([/sendPing$/]);
  await expect(place('asyncOperation:sendPing')).toHaveText('/notes/presence');
  await showCode('asyncOperation:sendPing');
  await expect(lines).toContainText("$ref: '#/channels/notes~1presence'");
  await showPage();

  // A name its section holds is marked and never written; Escape writes nothing either.
  await open('channel:notes/presence');
  await named('channel:notes/presence').click();
  await page.keyboard.insertText('events');
  await expect(typedName).toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(typedName).toHaveCount(0);
  await expect(visualRow('channel:notes/presence')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('channel:events')).toHaveCount(1);
  await named('channel:notes/presence').click();
  await page.keyboard.insertText('never');
  await expect(typedName).not.toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Escape');
  await expect(typedName).toHaveCount(0);
  await expect(visualRow('channel:notes/presence').getByTestId('spec-visual-row-name')).toHaveText('notes/presence');
  await expect(visualRow('channel:never')).toHaveCount(0);
  await expect(on('channel:notes/presence')).toHaveText([/sendPing$/]);

  // A field left for another place of the page writes the name typed.
  await open('server:development');
  await named('server:development').click();
  await page.keyboard.insertText('local');
  await visual.locator('[data-part-key="channels"]:not([data-testid])').click({ position: { x: 4, y: 8 } });
  await expect(typedName).toHaveCount(0);
  await expect(visualRow('server:local')).toHaveCount(1);
  await expect(visualRow('server:development')).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A text written on one line: a reference stands before the part's name on the name's own line. Both are
  // written by the one edit, each at its own place, and the part's row is open under its new name.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await replaceEditorText(page, ONE_LINE_TEXT);
  await showPage();
  await expect(visualRow('message:First')).toHaveCount(1);
  // The caret stands at the end of the text typed, in its last part: that part's row is the open one.
  await expect(visualRow('message:Created')).toHaveAttribute('data-open', 'true');
  await rename('message:Created').click();
  await page.keyboard.insertText('Made');
  await page.keyboard.press('Enter');
  await expect(visualRow('message:Made')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('message:Created')).toHaveCount(0);
  await expect(visualRow('message:First')).toHaveCount(1);
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(lines).toContainText("{created: {$ref: '#/components/messages/Made'}}");
  await expect(lines).toContainText('{First: {summary: first}, Made: {summary: made}}');
});

test('T23 — Visual makes a schema’s plain values a press where its row reads them: the type it writes leads its fields and its properties stand under their keyword; a field’s type opens the list of the seven types, and one picked by the keyboard or by a press is written alone, the focus back on the value; a fact the text writes as a number is a number’s field that never gives a text that is none, and one it writes as a word takes any text; the page’s undo and redo keys step each from the value; the payload a message writes in place and a channel’s own message are drawn the same way, and read as text in the row of a part that only names them; Spec Preview draws the schema as text', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Schemas');
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  /** "Show in code" of the open row: a press on an open row's own line would fold it. */
  const showCode = async (outlineKey: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  /** The text's own face reads the lines in view: the caret brings the lines under a part's own into it. */
  const caretDown = async (count: number) => {
    for (let line = 0; line < count; line++) await page.keyboard.press('ArrowDown');
  };
  const fieldOf = (outlineKey: string, name: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  /** What a field draws as a press, in the order it reads them: its type first, then its facts. */
  const pressesOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-value');
  const input = visual.getByTestId('spec-visual-value-input');
  const pick = visual.getByTestId('spec-visual-value-pick');
  const listed = page.getByTestId('spec-visual-value-pick-option');
  const listedMember = (member: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${member}"]`);
  const EVENT = 'schema:NoteEvent';
  const SUBSCRIBE = 'message:Subscribe';
  const PRESENCE = 'channel:presence';

  // A fact the text writes as a number, typed under the schema's `sequence`: "Show in code" puts the caret
  // on the schema's own line, and the field's type is written twelve lines under it.
  await showPage();
  await open(EVENT);
  await showCode(EVENT);
  await expect(lines).toContainText('- sequence');
  await caretDown(12);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('minimum: 1');
  await page.keyboard.press('Escape');
  await expect(lines).toContainText('minimum: 1');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The schema's row: the type it writes leads its fields under its own keyword, and its properties stand
  // under theirs. A type and a fact that is one value are each a press; the values a field allows and a
  // schema named are none.
  await showPage();
  const event = visualRow(EVENT);
  await expect(event).toHaveAttribute('data-open', 'true');
  // A field's line says its name, its type and the word that its schema requires it; what it says beside its
  // type stands in its fold.
  await unfoldFields(event);
  await expect(event.getByTestId('spec-card-field').first()).toHaveText('Typeobject');
  await expect(lineCells(fieldOf(EVENT, 'change'))).toHaveText(['change', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'change'))).toHaveText('enum: createdupdateddeleted');
  await expect(lineCells(fieldOf(EVENT, 'note'))).toHaveText(['note', 'Note', 'Required']);
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'sequence'))).toHaveText('minimum: 1');
  await expect(event.getByTestId('spec-card-heading').first()).toHaveText('properties');
  await expect(pressesOf(EVENT, 'type')).toHaveText(['object']);
  await expect(pressesOf(EVENT, 'change')).toHaveCount(0);
  await expect(pressesOf(EVENT, 'note')).toHaveCount(0);
  await expect(pressesOf(EVENT, 'sequence')).toHaveText(['integer', '1']);
  const chip = event.getByTestId('spec-visual-row-chip');
  await expect(chip).toHaveText('object');

  // A field's type opens the list of the seven over the value, and the list holds the focus.
  const sequenceType = pressesOf(EVENT, 'sequence').nth(0);
  await sequenceType.click();
  await expect(pick).toHaveCount(1);
  await expect(pick.getByRole('combobox')).toBeFocused();
  await expect(listed).toHaveText(['array', 'boolean', 'integer', 'null', 'number', 'object', 'string']);

  // By the keyboard: two members down from the one the text says, at Enter. The type alone is written, the
  // list is gone, the value holds the focus and the row stays open.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(pick).toHaveCount(0);
  await expect(pressesOf(EVENT, 'sequence')).toHaveText(['number', '1']);
  await expect(sequenceType).toBeFocused();
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the value, takes the type back; redo writes it again.
  await page.keyboard.press(undo);
  await expect(pressesOf(EVENT, 'sequence')).toHaveText(['integer', '1']);
  await page.keyboard.press(redo);
  await expect(pressesOf(EVENT, 'sequence')).toHaveText(['number', '1']);

  // Escape writes nothing.
  await sequenceType.click();
  await expect(pick).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(pick).toHaveCount(0);
  await expect(pressesOf(EVENT, 'sequence')).toHaveText(['number', '1']);
  await expect(sequenceType).toBeFocused();

  // The fact is a number's field: a text that is none is marked and never given; a number is written.
  const sequenceMinimum = pressesOf(EVENT, 'sequence').nth(1);
  await sequenceMinimum.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('1');
  await page.keyboard.type('one');
  await expect(input).toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(sequenceMinimum).toHaveText('1');
  await sequenceMinimum.click();
  await page.keyboard.type('5');
  await expect(input).not.toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'number', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'sequence'))).toHaveText('minimum: 5');
  await expect(offeredIn(fieldOf(EVENT, 'sequence'))).toHaveCount(8);
  await expect(sequenceMinimum).toBeFocused();
  await page.keyboard.press(undo);
  await expect(sequenceMinimum).toHaveText('1');
  await page.keyboard.press(redo);
  await expect(sequenceMinimum).toHaveText('5');

  // The schema's own type, by a press on a member: the field and the row's mark follow, the row still open.
  const ownType = pressesOf(EVENT, 'type').nth(0);
  await ownType.click();
  await listedMember('array').click();
  await expect(pick).toHaveCount(0);
  await expect(ownType).toHaveText('array');
  await expect(chip).toHaveText('array');
  await expect(ownType).toBeFocused();
  await expect(event).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(ownType).toHaveText('object');
  await expect(chip).toHaveText('object');

  // The text's own face holds each value as its kind writes it; the caret is brought to the field's lines.
  await showCode(EVENT);
  await caretDown(13);
  await expect(lines).toContainText('type: number');
  await expect(lines).toContainText('minimum: 5');
  await expect(lines).not.toContainText('minimum: one');
  await showPage();

  // A message that writes its payload in place: an array reads as its items' type, written under its items,
  // and a fact the text writes as a word takes any text.
  await open(SUBSCRIBE);
  await unfoldFields(visualRow(SUBSCRIBE));
  await expect(pressesOf(SUBSCRIBE, 'tags')).toHaveText(['string']);
  await pressesOf(SUBSCRIBE, 'tags').nth(0).click();
  await listedMember('integer').click();
  await expect(fieldOf(SUBSCRIBE, 'tags')).toContainText('integer[]');
  await expect(pressesOf(SUBSCRIBE, 'format')).toHaveText(['full']);
  await pressesOf(SUBSCRIBE, 'format').nth(0).click();
  await expect(input).toHaveValue('full');
  await page.keyboard.insertText('compact');
  await page.keyboard.press('Enter');
  await expect(fieldOf(SUBSCRIBE, 'format')).toContainText('default: compact · enum: fullcompact');
  await expect(visualRow(SUBSCRIBE)).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode(SUBSCRIBE);
  await caretDown(13);
  await expect(lines).toContainText('type: integer');
  await expect(lines).toContainText('default: compact');
  await showPage();

  // A channel that lists the message by reference reads it: the fields are the message's to change.
  await open('channel:noteEvents');
  await expect(fieldOf('channel:noteEvents', 'tags')).toContainText('integer[]');
  await expect(visualRow('channel:noteEvents').getByTestId('spec-visual-value')).toHaveText([
    'noteEvents',
    '/notes/events',
  ]);

  // A channel's own message is the channel's: its payload's fact is a press in the channel's row.
  await open(PRESENCE);
  await unfoldFields(visualRow(PRESENCE));
  await expect(pressesOf(PRESENCE, 'op')).toHaveText(['ping']);
  await pressesOf(PRESENCE, 'op').nth(0).click();
  await page.keyboard.insertText('pong');
  await page.keyboard.press('Enter');
  // The channel writes the schema: its field's fold holds the tick of what the schema requires, what the
  // field says beside its type, and what it can also say.
  await expect(lineCells(fieldOf(PRESENCE, 'op'))).toHaveText(['op']);
  await expect(fieldOf(PRESENCE, 'op').getByTestId('spec-visual-mark')).toHaveCount(1);
  await expect(factsIn(fieldOf(PRESENCE, 'op'))).toHaveText('const: pong');
  await expect(offeredIn(fieldOf(PRESENCE, 'op'))).toHaveCount(3);
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  // The operation on that channel reads the message and changes none of it.
  await open('asyncOperation:sendPing');
  await unfoldFields(visualRow('asyncOperation:sendPing'));
  await expect(lineCells(fieldOf('asyncOperation:sendPing', 'op'))).toHaveText(['op']);
  await expect(factsIn(fieldOf('asyncOperation:sendPing', 'op'))).toHaveText('const: pong');
  await expect(pressesOf('asyncOperation:sendPing', 'op')).toHaveCount(0);

  // Spec Preview draws the schema as text: its type in its mark, its properties under their keyword.
  await leadCaretTo(visualRow(EVENT));
  await open(EVENT);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('NoteEvent');
  await expect(preview.getByTestId('spec-card-chip')).toHaveText('object');
  await expect(preview.getByTestId('spec-card-heading').first()).toHaveText('properties');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="type"]')).toHaveCount(0);
  const previewSequence = preview.locator('[data-testid="spec-card-field"][data-field="sequence"]');
  await expect(lineCells(previewSequence)).toHaveText(['sequence', 'number', 'Required']);
  await unfoldFields(preview);
  await expect(factsIn(previewSequence)).toHaveText('minimum: 5');
  await expect(preview.getByTestId('spec-visual-value')).toHaveCount(0);
});

// ── T24: a field its schema requires, marked with a tick on the Visual face ──

test('T24 — Visual marks a field its schema requires with a tick: every property of a schema its part writes holds in its fold a tick and the word, ticked where the schema’s list names it, and says the word on its line there; a mark pressed takes the name’s own line out and a tick writes it as the list’s last, the row open and the focus on the tick; the page’s undo and redo keys step each from the tick; the last name takes the list’s key with it and a first one writes it as the schema’s last lines; a list in flow style takes and loses a name on its own line; a channel’s own message is ticked in the channel’s row and reads the word alone in the row of an operation on it; Spec Preview draws the word alone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Marks');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  /** "Show in code" of the open row: a press on an open row's own line would fold it. */
  const showCode = async (outlineKey: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  /** The whole text, as the Code face's own Copy hands it to the platform. */
  const textNow = async () => {
    await page.getByTestId('spec-copy').filter({ visible: true }).click();
    return copiedText();
  };
  const fieldOf = (outlineKey: string, name: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  const tickOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-mark');
  const EVENT = 'schema:NoteEvent';
  const SUBSCRIBE = 'message:Subscribe';
  const PRESENCE = 'channel:presence';
  const SEND_PING = 'asyncOperation:sendPing';

  // A schema's row: every property holds in its fold a tick and the word, ticked where the schema's list
  // names it, and says the word on its line there too. What the schema says of itself is no property and
  // draws none.
  await showPage();
  await open(EVENT);
  const event = visualRow(EVENT);
  await expect(event.getByTestId('spec-card-field').first()).toHaveText('Typeobject');
  await expect(lineCells(fieldOf(EVENT, 'change'))).toHaveText(['change', 'Required']);
  await expect(lineCells(fieldOf(EVENT, 'note'))).toHaveText(['note', 'Note', 'Required']);
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(event.getByTestId('spec-visual-mark')).toHaveCount(3);
  for (const name of ['change', 'note', 'sequence']) await expect(tickOf(EVENT, name)).toBeChecked();
  await expect(tickOf(EVENT, 'note')).toHaveAccessibleName('Required');

  // A mark pressed takes that name out and no other: the tick follows the text and holds the focus, the row
  // stays open, the word still stands beside the tick, and the field's line says it no longer.
  await tickOf(EVENT, 'note').click();
  await expect(tickOf(EVENT, 'note')).not.toBeChecked();
  await expect(tickOf(EVENT, 'change')).toBeChecked();
  await expect(tickOf(EVENT, 'sequence')).toBeChecked();
  await expect(tickOf(EVENT, 'note')).toHaveAccessibleName('Required');
  await expect(lineCells(fieldOf(EVENT, 'note'))).toHaveText(['note', 'Note']);
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(tickOf(EVENT, 'note')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the tick, brings the name back; redo takes it again. The tick keeps the focus.
  await page.keyboard.press(undo);
  await expect(tickOf(EVENT, 'note')).toBeChecked();
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(tickOf(EVENT, 'note')).toBeFocused();
  await page.keyboard.press(redo);
  await expect(tickOf(EVENT, 'note')).not.toBeChecked();
  await expect(tickOf(EVENT, 'note')).toBeFocused();

  // The text holds the list as it was written, as lines, less the name's own line.
  await showCode(EVENT);
  expect(await textNow()).toContain('      required:\n        - change\n        - sequence\n      properties:\n');

  // By the keyboard: the tick, at Space. The name is written as the list's last item.
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await unfoldFields(event);
  await tickOf(EVENT, 'note').focus();
  await page.keyboard.press('Space');
  await expect(tickOf(EVENT, 'note')).toBeChecked();
  await expect(tickOf(EVENT, 'note')).toBeFocused();
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode(EVENT);
  expect(await textNow()).toContain(
    '      required:\n        - change\n        - sequence\n        - note\n      properties:\n',
  );

  // A message that writes its payload in place: the last name pressed takes the list's key with it.
  await showPage();
  await open(SUBSCRIBE);
  const subscribe = visualRow(SUBSCRIBE);
  await unfoldFields(subscribe);
  await expect(tickOf(SUBSCRIBE, 'tags')).toBeChecked();
  await expect(tickOf(SUBSCRIBE, 'format')).not.toBeChecked();
  await tickOf(SUBSCRIBE, 'tags').click();
  await expect(tickOf(SUBSCRIBE, 'tags')).not.toBeChecked();
  await expect(subscribe).toHaveAttribute('data-open', 'true');
  await expect(tickOf(SUBSCRIBE, 'tags')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // A first name writes the key with it: the other field's tick, the row open, and undo and redo from it.
  await tickOf(SUBSCRIBE, 'format').click();
  await expect(tickOf(SUBSCRIBE, 'format')).toBeChecked();
  await expect(tickOf(SUBSCRIBE, 'tags')).not.toBeChecked();
  await expect(subscribe).toHaveAttribute('data-open', 'true');
  await expect(tickOf(SUBSCRIBE, 'format')).toBeFocused();
  await page.keyboard.press(undo);
  await expect(tickOf(SUBSCRIBE, 'format')).not.toBeChecked();
  await expect(subscribe).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(tickOf(SUBSCRIBE, 'format')).toBeChecked();
  await expect(subscribe).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  // The key that stood over the properties is gone; the list stands anew as the payload's last lines.
  await showCode(SUBSCRIBE);
  const afterSubscribe = await textNow();
  expect(afterSubscribe).toContain('      payload:\n        type: object\n        properties:\n          tags:\n');
  expect(afterSubscribe).toContain(
    '            default: full\n        required:\n          - format\n    NoteEvent:\n',
  );

  // A list in flow style, typed under the payload of a channel's own message: "Show in code" puts the caret
  // on the channel's line, and the payload's type is written six lines under it.
  await showPage();
  await open(PRESENCE);
  const presence = visualRow(PRESENCE);
  await showCode(PRESENCE);
  for (let line = 0; line < 6; line++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('required: []');
  await page.keyboard.press('Escape');
  await expect(cleanStrip()).toHaveText('No problems found');
  expect(await textNow()).toContain('          type: object\n          required: []\n          properties:\n');

  // The channel's row ticks its own message's field: the name is written between the list's brackets.
  await showPage();
  await expect(presence).toHaveAttribute('data-open', 'true');
  await unfoldParts(presence);
  await unfoldFields(presence);
  await expect(tickOf(PRESENCE, 'op')).not.toBeChecked();
  await tickOf(PRESENCE, 'op').click();
  await expect(tickOf(PRESENCE, 'op')).toBeChecked();
  await expect(presence).toHaveAttribute('data-open', 'true');
  await expect(tickOf(PRESENCE, 'op')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  // The operation on that channel reads the message: the word alone, on the field's line, and no tick.
  await open(SEND_PING);
  await unfoldFields(visualRow(SEND_PING));
  await expect(lineCells(fieldOf(SEND_PING, 'op'))).toHaveText(['op', 'Required']);
  await expect(factsIn(fieldOf(SEND_PING, 'op'))).toHaveText('const: ping');
  await expect(visualRow(SEND_PING).getByTestId('spec-visual-mark')).toHaveCount(0);
  await open(PRESENCE);
  await showCode(PRESENCE);
  expect(await textNow()).toContain('          type: object\n          required: [op]\n          properties:\n');

  // The mark pressed takes the list's only name, and its key's line with it.
  await showPage();
  await expect(presence).toHaveAttribute('data-open', 'true');
  await unfoldParts(presence);
  await unfoldFields(presence);
  await tickOf(PRESENCE, 'op').click();
  await expect(tickOf(PRESENCE, 'op')).not.toBeChecked();
  await expect(presence).toHaveAttribute('data-open', 'true');
  await expect(tickOf(PRESENCE, 'op')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  await open(SEND_PING);
  await expect(lineCells(fieldOf(SEND_PING, 'op'))).toHaveText(['op']);
  await open(PRESENCE);
  await showCode(PRESENCE);
  const afterPresence = await textNow();
  expect(afterPresence).toContain('          type: object\n          properties:\n            op:\n');
  expect(afterPresence).not.toContain('required: [');

  // Spec Preview reads the message and draws the word on the field its schema requires: no tick.
  await showPage();
  await leadCaretTo(visualRow(SUBSCRIBE));
  await open(SUBSCRIBE);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('Subscribe');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="format"]')).toContainText('Required');
  await expect(preview.locator('[data-testid="spec-card-field"][data-field="tags"]')).not.toContainText('Required');
  await unfoldFields(preview);
  await expect(preview.getByTestId('spec-visual-mark')).toHaveCount(0);
  await unfoldFields(visualRow(SUBSCRIBE));
  await expect(visual.getByTestId('spec-visual-mark')).toHaveCount(2);
});

// ── T25: the values a schema allows, added and taken on the Visual face ──

test('T25 — Visual lists the values a schema allows as chips: a chip’s press takes its value out of the list on its own line, the page holding the focus; the press after the last makes a field, and Enter writes the text typed as the list’s last item with the focus back on the press; the page’s undo and redo keys step each; a value the list holds and a text that is no number in a list of numbers are marked and never given; a word a comma would end is written quoted; a number joins a list written as lines as a number; the last value takes the list’s key with it; a channel’s own message is drawn the same way in the channel’s row and reads as text in the row of an operation on it; Spec Preview reads the values as text', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Values');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  /** "Show in code" of the open row: a press on an open row's own line would fold it. */
  const showCode = async (outlineKey: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  /** The whole text, as the Code face's own Copy hands it to the platform. */
  const textNow = async () => {
    await page.getByTestId('spec-copy').filter({ visible: true }).click();
    return copiedText();
  };
  /**
   * Lines written under the line `down` lines below the caret. The editor starts each new line at the margin
   * of the line above it, so a line is given with the spaces it adds to that margin alone.
   */
  const writeUnder = async (down: number, written: string) => {
    for (let line = 0; line < down; line++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.insertText(written);
    await page.keyboard.press('Escape');
  };
  const fieldOf = (outlineKey: string, name: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  const chipsOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-member');
  const takeOf = (outlineKey: string, name: string, value: string) =>
    fieldOf(outlineKey, name).getByRole('button', { name: `Remove ${value}`, exact: true });
  const addOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-member-add');
  const input = visual.getByTestId('spec-visual-member-input');
  const EVENT = 'schema:NoteEvent';
  const SUBSCRIBE = 'message:Subscribe';
  const PRESENCE = 'channel:presence';
  const SEND_PING = 'asyncOperation:sendPing';

  // A schema's row: the values a field allows stand after their keyword, each a chip with a press of its
  // own, and a press after the last. The field reads no type of its own: its values say it.
  await showPage();
  await open(EVENT);
  const event = visualRow(EVENT);
  await expect(lineCells(fieldOf(EVENT, 'change'))).toHaveText(['change', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'change'))).toHaveText('enum: createdupdateddeleted');
  await expect(offeredIn(fieldOf(EVENT, 'change'))).toHaveCount(3);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'updated', 'deleted']);
  await expect(addOf(EVENT, 'change')).toHaveAccessibleName('Add');

  // A chip's press takes that value and no other: the chips follow the text, the row stays open, and the
  // page holds the focus its press had.
  await takeOf(EVENT, 'change', 'updated').click();
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted']);
  // Every chip the text still lists stands: the one after the value taken, too.
  await expect(chipsOf(EVENT, 'change').nth(1)).toBeVisible();
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key brings the value back where it stood; redo takes it again.
  await page.keyboard.press(undo);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'updated', 'deleted']);
  await expect(event).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted']);
  await showCode(EVENT);
  expect(await textNow()).toContain('        change:\n          enum: [created, deleted]\n        note:\n');

  // By the keyboard: the press after the last makes a field that holds the focus, with no text and no mark.
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await unfoldFields(event);
  await addOf(EVENT, 'change').focus();
  await page.keyboard.press('Enter');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(input).not.toHaveClass(/ant-input-status-error/);
  // Enter writes the text typed as the list's last value; the press has the focus back for the next.
  await page.keyboard.insertText('archived');
  await page.keyboard.press('Enter');
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted', 'archived']);
  await expect(input).toHaveCount(0);
  await expect(addOf(EVENT, 'change')).toBeFocused();
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  // The page's undo and redo keys step it from the press.
  await page.keyboard.press(undo);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted']);
  await expect(addOf(EVENT, 'change')).toBeFocused();
  await page.keyboard.press(redo);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted', 'archived']);

  // A value the list holds already is marked and never given; Escape gives nothing.
  await addOf(EVENT, 'change').click();
  await page.keyboard.insertText('created');
  await expect(input).toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted', 'archived']);
  await addOf(EVENT, 'change').click();
  await page.keyboard.insertText('never');
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted', 'archived']);
  // A field left for another control writes what was typed; a word a comma would end is written quoted.
  await addOf(EVENT, 'change').click();
  await page.keyboard.insertText('moved, renamed');
  // The heading's own words: the room after them is the press that folds its box.
  await event.getByTestId('spec-card-heading').first().locator('span').first().click();
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'deleted', 'archived', 'moved, renamed']);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A list of numbers written as lines, typed into the text under the schema's last field: "Show in code"
  // puts the caret on the schema's line, and that field's type is written twelve lines under it. The keys
  // go to the text while it holds the focus, so the text is copied after them.
  await showCode(EVENT);
  await writeUnder(12, '\nenum:\n  - 1\n- 5.0');
  await expect(cleanStrip()).toHaveText('No problems found');
  const typedInto = await textNow();
  expect(typedInto).toContain('          enum: [created, deleted, archived, "moved, renamed"]\n');
  expect(typedInto).toContain(
    '        sequence:\n          type: integer\n          enum:\n            - 1\n            - 5.0\n    Note:\n',
  );
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await unfoldFields(event);
  await expect(chipsOf(EVENT, 'sequence')).toHaveText(['1', '5.0']);
  // A text that is no number is marked and never given, and so is a number the list holds, however written.
  await addOf(EVENT, 'sequence').click();
  await page.keyboard.insertText('seven');
  await expect(input).toHaveClass(/ant-input-status-error/);
  await input.fill('5');
  await expect(input).toHaveClass(/ant-input-status-error/);
  // A number is written plain, as the list's last line.
  await input.fill('7');
  await expect(input).not.toHaveClass(/ant-input-status-error/);
  await page.keyboard.press('Enter');
  await expect(chipsOf(EVENT, 'sequence')).toHaveText(['1', '5.0', '7']);
  await expect(addOf(EVENT, 'sequence')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode(EVENT);
  expect(await textNow()).toContain(
    '          type: integer\n          enum:\n            - 1\n            - 5.0\n            - 7\n    Note:\n',
  );
  // A chip takes its value's own line; the last one takes the list's key with it.
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await unfoldFields(event);
  await takeOf(EVENT, 'sequence', '5.0').click();
  await expect(chipsOf(EVENT, 'sequence')).toHaveText(['1', '7']);
  await takeOf(EVENT, 'sequence', '1').click();
  await takeOf(EVENT, 'sequence', '7').click();
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'sequence'))).toHaveCount(0);
  await expect(offeredIn(fieldOf(EVENT, 'sequence'))).toHaveCount(9);
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  // One undo brings the last value back with its key.
  await page.keyboard.press(undo);
  await expect(chipsOf(EVENT, 'sequence')).toHaveText(['7']);
  await page.keyboard.press(redo);
  await expect(chipsOf(EVENT, 'sequence')).toHaveCount(0);
  await showCode(EVENT);
  expect(await textNow()).toContain('        sequence:\n          type: integer\n    Note:\n');

  // A message that writes its payload in place: both values taken, the key goes and the default stays.
  await showPage();
  await open(SUBSCRIBE);
  await expect(chipsOf(SUBSCRIBE, 'format')).toHaveText(['full', 'compact']);
  await takeOf(SUBSCRIBE, 'format', 'full').click();
  await expect(chipsOf(SUBSCRIBE, 'format')).toHaveText(['compact']);
  await takeOf(SUBSCRIBE, 'format', 'compact').click();
  await expect(lineCells(fieldOf(SUBSCRIBE, 'format'))).toHaveText(['format']);
  await expect(factsIn(fieldOf(SUBSCRIBE, 'format'))).toHaveText('default: full');
  await expect(offeredIn(fieldOf(SUBSCRIBE, 'format'))).toHaveCount(3);
  await expect(visualRow(SUBSCRIBE)).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode(SUBSCRIBE);
  expect(await textNow()).toContain('          format:\n            default: full\n    NoteEvent:\n');

  // A channel's own message: its values, typed into the text nine lines under the channel's line, are chips
  // in the channel's row, and read as text in the row of an operation on that channel.
  await showPage();
  await open(PRESENCE);
  await showCode(PRESENCE);
  await writeUnder(9, '\nenum:\n  - ping\n- pong');
  await expect(cleanStrip()).toHaveText('No problems found');
  await showPage();
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  await unfoldParts(visualRow(PRESENCE));
  await unfoldFields(visualRow(PRESENCE));
  await expect(chipsOf(PRESENCE, 'op')).toHaveText(['ping', 'pong']);
  await takeOf(PRESENCE, 'op', 'pong').click();
  await expect(chipsOf(PRESENCE, 'op')).toHaveText(['ping']);
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  await open(SEND_PING);
  await expect(lineCells(fieldOf(SEND_PING, 'op'))).toHaveText(['op']);
  await expect(factsIn(fieldOf(SEND_PING, 'op'))).toHaveText('const: ping · enum: ping');
  await expect(visualRow(SEND_PING).getByTestId('spec-visual-member')).toHaveCount(0);
  await open(PRESENCE);
  await showCode(PRESENCE);
  expect(await textNow()).toContain(
    '              const: ping\n              enum:\n                - ping\n\noperations:\n',
  );

  // Spec Preview reads the schema's values as one text after their keyword: no chip, no press.
  await showPage();
  await leadCaretTo(visualRow(EVENT));
  await open(EVENT);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('NoteEvent');
  const previewChange = preview.locator('[data-testid="spec-card-field"][data-field="change"]');
  await expect(lineCells(previewChange)).toHaveText(['change', 'Required']);
  await unfoldFields(preview);
  await expect(factsIn(previewChange)).toHaveText('enum: created, deleted, archived, moved, renamed');
  await expect(preview.getByTestId('spec-visual-member')).toHaveCount(0);
  await expect(preview.getByTestId('spec-visual-member-add')).toHaveCount(0);
  await expect(visual.getByTestId('spec-visual-member')).toHaveCount(4);
});

// ── T26: a field's own description, read as markdown and typed on the Visual face ──

test('T26 — Visual reads a field’s own description as markdown under its line: in the row’s letters, with a press beside it, and a press on the markdown opens nothing; the press makes it a field of many lines over the text it says, and Enter with the command key writes the lines as a block under the field’s key, the row open and the focus back on the press; the page’s undo and redo keys step it from the press; a folded block reads as one line and stays folded for one line; a picture is drawn as a link; a channel’s own message is drawn the same way in the channel’s row, with no press in the row of an operation on it; Spec Preview draws the markdown with no press', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Texts');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  /** "Show in code" of the open row: a press on an open row's own line would fold it. */
  const showCode = async (outlineKey: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  /** The whole text, as the Code face's own Copy hands it to the platform. */
  const textNow = async () => {
    await page.getByTestId('spec-copy').filter({ visible: true }).click();
    return copiedText();
  };
  /**
   * Lines written under the line `down` lines below the caret. The editor starts each new line at the margin
   * of the line above it, so a line is given with the spaces it adds to that margin alone.
   */
  const writeUnder = async (down: number, written: string) => {
    for (let line = 0; line < down; line++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.insertText(written);
    await page.keyboard.press('Escape');
  };
  const fieldOf = (outlineKey: string, name: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  const saidOf = (outlineKey: string, name: string) =>
    fieldOf(outlineKey, name).getByTestId('spec-card-field-description');
  const markdownOf = (outlineKey: string, name: string) => saidOf(outlineKey, name).locator('.oh-markdown');
  const pressOf = (outlineKey: string, name: string) =>
    fieldOf(outlineKey, name).getByRole('button', { name: 'description', exact: true });
  const field = visual.getByTestId('spec-visual-text-input');
  const EVENT = 'schema:NoteEvent';
  const PRESENCE = 'channel:presence';
  const SEND_PING = 'asyncOperation:sendPing';
  const ORDER = 'The **order** of the change';

  // No field of the schema says a description yet: its row draws none, and no press.
  await showPage();
  await open(EVENT);
  const event = visualRow(EVENT);
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(saidOf(EVENT, 'sequence')).toHaveCount(0);
  await expect(offeredIn(fieldOf(EVENT, 'sequence'))).toHaveCount(9);
  await expect(event.getByTestId('spec-visual-text-press')).toHaveCount(0);

  // Two descriptions typed into the text: one on its key's line, under the schema's last field — "Show in
  // code" puts the caret on the schema's line, and that field's type is written twelve lines under it —
  // then a folded block over two lines, under the first field's values, eight lines under it.
  await showCode(EVENT);
  await writeUnder(12, `\ndescription: ${ORDER}`);
  await expect(cleanStrip()).toHaveText('No problems found');
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await showCode(EVENT);
  await writeUnder(8, '\ndescription: >-\n  One of the\nthree kinds');
  await expect(cleanStrip()).toHaveText('No problems found');
  const typedInto = await textNow();
  expect(typedInto).toContain(
    '          enum: [created, updated, deleted]\n          description: >-\n            One of the\n            three kinds\n        note:\n',
  );
  expect(typedInto).toContain(`          type: integer\n          description: ${ORDER}\n    Note:\n`);

  // The row reads each under its field's line as markdown, a press of its own beside it; the folded lines
  // read as the one line they say.
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await unfoldFields(event);
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(markdownOf(EVENT, 'sequence')).toHaveText('The order of the change');
  // The description stands between the field's line and its fold, which lacks it no more.
  expect(
    await fieldOf(EVENT, 'sequence').evaluate((row) =>
      Array.from(row.children, (part) => part.getAttribute('data-testid') ?? part.tagName),
    ),
  ).toEqual([
    'spec-card-field-name',
    'spec-card-field-type',
    'SPAN',
    'spec-card-field-description',
    'spec-card-field-fold',
  ]);
  await expect(offeredIn(fieldOf(EVENT, 'sequence'))).toHaveCount(8);
  await expect(markdownOf(EVENT, 'sequence').locator('strong')).toHaveText('order');
  await expect(markdownOf(EVENT, 'change')).toHaveText('One of the three kinds');
  await expect(event.getByTestId('spec-visual-text-press')).toHaveCount(2);
  await expect(fieldOf(EVENT, 'note').getByTestId('spec-card-field-description')).toHaveCount(0);
  // It stands in the letters of its row, not in the markdown's own: the size and the colour of the line it is
  // on. Its line breaks are the markdown's to read, never kept as written.
  const letters = await markdownOf(EVENT, 'sequence').evaluate((drawn) => {
    const on = drawn.parentElement;
    if (on === null) throw new Error('the markdown stands in nothing');
    const [own, around] = [getComputedStyle(drawn), getComputedStyle(on)];
    return {
      size: own.fontSize,
      sizeAround: around.fontSize,
      color: own.color,
      colorAround: around.color,
      space: own.whiteSpace,
    };
  });
  // The text of the size step every spec surface is drawn at.
  expect(letters.size).toBe('11px');
  expect(letters.size).toBe(letters.sizeAround);
  expect(letters.color).toBe(letters.colorAround);
  expect(letters.space).toBe('normal');
  // The markdown is no press: it may hold links of its own.
  await markdownOf(EVENT, 'sequence').click();
  await expect(field).toHaveCount(0);

  // The press makes it a field over the text it says, the caret at its end: what is typed adds to it, and
  // Enter makes a line.
  await pressOf(EVENT, 'sequence').click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(ORDER);
  await expect(fieldOf(EVENT, 'sequence').getByTestId('spec-visual-text-input')).toHaveCount(1);
  await page.keyboard.type('.');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- starts at 1');
  await expect(field).toHaveValue(`${ORDER}.\n\n- starts at 1`);

  // Enter with the command key writes the lines: the field's line reads them as markdown, the row stays
  // open and the press has the focus.
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(markdownOf(EVENT, 'sequence').locator('li')).toHaveText(['starts at 1']);
  await expect(markdownOf(EVENT, 'sequence').locator('strong')).toHaveText('order');
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(pressOf(EVENT, 'sequence')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key, from the press, takes the lines back; redo writes them again.
  await page.keyboard.press(undo);
  await expect(markdownOf(EVENT, 'sequence').locator('li')).toHaveCount(0);
  await expect(markdownOf(EVENT, 'sequence')).toHaveText('The order of the change');
  await expect(event).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(redo);
  await expect(markdownOf(EVENT, 'sequence').locator('li')).toHaveText(['starts at 1']);

  // The text holds them as a block under the field's key, each line in from it, and no other line changed.
  await showCode(EVENT);
  expect(await textNow()).toContain(
    `        sequence:\n          type: integer\n          description: |-\n            ${ORDER}.\n\n            - starts at 1\n    Note:\n`,
  );

  // A folded block given one line stays folded, its lines the one line typed; a picture it names is a link.
  await showPage();
  await expect(event).toHaveAttribute('data-open', 'true');
  await pressOf(EVENT, 'change').click();
  await expect(field).toHaveValue('One of the three kinds');
  await page.keyboard.type(', see ![the kinds](https://openheaders.io/kinds.png)');
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(markdownOf(EVENT, 'change')).toHaveText('One of the three kinds, see the kinds');
  await expect(markdownOf(EVENT, 'change').locator('a')).toHaveAttribute('href', 'https://openheaders.io/kinds.png');
  await expect(saidOf(EVENT, 'change').locator('img')).toHaveCount(0);
  await expect(pressOf(EVENT, 'change')).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  await showCode(EVENT);
  expect(await textNow()).toContain(
    '          enum: [created, updated, deleted]\n          description: >-\n            One of the three kinds, see ![the kinds](https://openheaders.io/kinds.png)\n        note:\n',
  );

  // A channel's own message: a description typed into the text nine lines under the channel's line reads as
  // markdown with its press in the channel's row, and is written from there.
  await showPage();
  await open(PRESENCE);
  await showCode(PRESENCE);
  await writeUnder(9, '\ndescription: Always `ping`');
  await expect(cleanStrip()).toHaveText('No problems found');
  await showPage();
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  await unfoldParts(visualRow(PRESENCE));
  await expect(markdownOf(PRESENCE, 'op').locator('code')).toHaveText('ping');
  await pressOf(PRESENCE, 'op').click();
  await expect(field).toHaveValue('Always `ping`');
  await page.keyboard.type(', never pong');
  await page.keyboard.press(`${mod}+Enter`);
  await expect(field).toHaveCount(0);
  await expect(markdownOf(PRESENCE, 'op')).toHaveText('Always ping, never pong');
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  await expect(pressOf(PRESENCE, 'op')).toBeFocused();
  // The row of an operation on that channel reads the same markdown, and its one press is the operation's own.
  await open(SEND_PING);
  await expect(markdownOf(SEND_PING, 'op').locator('code')).toHaveText('ping');
  await expect(fieldOf(SEND_PING, 'op').getByTestId('spec-visual-text-press')).toHaveCount(0);
  await expect(visualRow(SEND_PING).getByTestId('spec-visual-text-press')).toHaveCount(1);
  await open(PRESENCE);
  await showCode(PRESENCE);
  expect(await textNow()).toContain(
    '              const: ping\n              description: Always `ping`, never pong\n\noperations:\n',
  );

  // Spec Preview reads the schema's fields with their markdown, in the same letters and with no press.
  await showPage();
  await leadCaretTo(visualRow(EVENT));
  await open(EVENT);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('NoteEvent');
  const previewed = preview
    .locator('[data-testid="spec-card-field"][data-field="sequence"]')
    .getByTestId('spec-card-field-description');
  await expect(previewed.locator('li')).toHaveText(['starts at 1']);
  await expect(previewed.locator('strong')).toHaveText('order');
  expect(await previewed.locator('.oh-markdown').evaluate((drawn) => getComputedStyle(drawn).fontSize)).toBe('11px');
  await expect(preview.getByTestId('spec-visual-text-press')).toHaveCount(0);
  await expect(event.getByTestId('spec-visual-text-press')).toHaveCount(2);
});

// ── T27: what a schema, and a field of one, can also say by the type it says ──

test('T27 — Visual lists what a schema can also say by the type it says: a field of a schema its part writes has under its line a closed fold, and in it a line of the keywords it lacks, none where the field names a schema; open, a press a keyword stands under the fold’s press, and a press writes the keyword as the field’s last lines with a value of the field’s type, the fold open for the next and the page holding the focus; the page’s undo and redo keys take a keyword back and write it again; a field that says no type takes one first, then what that type takes; a reusable schema’s own stand in the fold at its row’s foot and follow the type it says; a channel’s own message is drawn the same way in the channel’s row, with no fold in the row of an operation on it; Spec Preview draws no fold', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const undo = `${mod}+Z`;
  const redo = `${mod}+Shift+Z`;
  await createSpec(/AsyncAPI 3\.0/, 'Note Keywords');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  /** Opens a row, the fold of each of its fields pressed open. */
  const open = async (outlineKey: string) => {
    await openRow(visualRow(outlineKey));
    await unfoldParts(visualRow(outlineKey));
    await unfoldFields(visualRow(outlineKey));
  };
  const showPage = () => page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  /** "Show in code" of the open row: a press on an open row's own line would fold it. */
  const showCode = async (outlineKey: string) => {
    await expect(visualRow(outlineKey)).toHaveAttribute('data-open', 'true');
    await visualRow(outlineKey).getByTestId('spec-visual-row-code').click();
    await expect(visual).toHaveCount(0);
  };
  /** The whole text, as the Code face's own Copy hands it to the platform. */
  const textNow = async () => {
    await page.getByTestId('spec-copy').filter({ visible: true }).click();
    return copiedText();
  };
  const headAdd = (outlineKey: string) =>
    visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid]) [data-testid="spec-visual-add"]`);
  const fieldOf = (outlineKey: string, name: string) =>
    visualRow(outlineKey).locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  /** The fold under a field's line, and the keywords it lists once open, on the line of what the field lacks. */
  const foldOf = (outlineKey: string, name: string) =>
    fieldOf(outlineKey, name).getByTestId('spec-card-field-fold-press');
  /** The fold at the end of the one line a schema's own fact is — what an array's items are. */
  const lineFoldOf = (outlineKey: string, name: string) =>
    fieldOf(outlineKey, name).getByTestId('spec-visual-field-more-press');
  const keywordsOf = (outlineKey: string, name: string) =>
    fieldOf(outlineKey, name).getByTestId('spec-visual-field-add');
  const keywordOf = (outlineKey: string, name: string, keyword: string) =>
    fieldOf(outlineKey, name).locator(`[data-testid="spec-visual-field-add"][data-field="${keyword}"]`);
  /** What a field draws as a press of a value, in the order it reads them: its type first, then its facts. */
  const valuesOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-value');
  const chipsOf = (outlineKey: string, name: string) => fieldOf(outlineKey, name).getByTestId('spec-visual-member');
  const listedMember = (member: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${member}"]`);
  /** Where a fold's keywords stand by their field's line: under its press, and as far as the line's end. */
  const standing = (keyword: Element) => {
    const field = keyword.closest('[data-testid="spec-card-field"]');
    const press = field?.querySelector(
      '[data-testid="spec-card-field-fold-press"], [data-testid="spec-visual-field-more-press"]',
    );
    const list = keyword.parentElement;
    if (field === null || press === null || press === undefined || list === null) {
      throw new Error('the keyword stands under no fold');
    }
    return {
      under: keyword.getBoundingClientRect().top >= press.getBoundingClientRect().bottom - 1,
      across: Math.abs(list.getBoundingClientRect().right - field.getBoundingClientRect().right) <= 1,
    };
  };
  const EVENT = 'schema:NoteEvent';
  const CREATED = 'schema:NewSchema';
  const PRESENCE = 'channel:presence';
  const SEND_PING = 'asyncOperation:sendPing';
  /** What an integer and a number take, in the order a row reads them. */
  const OF_NUMBER = [
    'description',
    'format',
    'const',
    'default',
    'enum',
    'minimum',
    'maximum',
    'examples',
    'deprecated',
  ];

  // Every field the schema writes itself has under its line a closed fold, "Properties", and nothing a fold
  // holds is drawn until it is pressed. The row's own fold stands apart, at its foot.
  await showPage();
  await visualRow(EVENT).getByTestId('spec-visual-row-press').click();
  const event = visualRow(EVENT);
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(event.getByTestId('spec-card-field')).toHaveText([
    'Typeobject',
    'changeRequiredProperties',
    'noteNoteRequiredProperties',
    'sequenceintegerRequiredProperties',
  ]);
  await expect(foldOf(EVENT, 'sequence')).toHaveAttribute('aria-expanded', 'false');
  await expect(event.getByTestId('spec-visual-field-more')).toHaveCount(0);
  await expect(event.getByTestId('spec-visual-field-add')).toHaveCount(0);
  await expect(event.getByTestId('spec-visual-mark')).toHaveCount(0);
  await expect(event.getByTestId('spec-visual-fields-press')).toHaveText('More fields2');
  // The fold's press is a line of its own under the field's line: in small letters, as wide as its words.
  const drawn = await foldOf(EVENT, 'sequence').evaluate((press) => {
    const field = press.closest('[data-testid="spec-card-field"]');
    const name = field?.querySelector('[data-testid="spec-card-field-name"]');
    if (field === null || name === null || name === undefined) throw new Error('the fold stands in no field');
    const [box, around, named] = [
      press.getBoundingClientRect(),
      field.getBoundingClientRect(),
      name.getBoundingClientRect(),
    ];
    return {
      size: getComputedStyle(press).fontSize,
      width: box.width,
      fieldWidth: around.width,
      underName: box.top >= named.bottom,
      atLineStart: Math.abs(box.left - named.left) <= 1,
    };
  });
  // The step's smaller text.
  expect(drawn.size).toBe('10px');
  expect(drawn.width).toBeLessThan(drawn.fieldWidth / 2);
  expect(drawn.underName).toBe(true);
  expect(drawn.atLineStart).toBe(true);

  // Open, it holds the tick, then a line led by its word that lists a press a keyword — what an integer
  // takes, in the order the row reads them — and no sentence. No other field's fold opens with it; the field
  // that names a schema holds the tick alone.
  await foldOf(EVENT, 'sequence').click();
  await expect(foldOf(EVENT, 'sequence')).toHaveAttribute('aria-expanded', 'true');
  await expect(fieldOf(EVENT, 'sequence').getByTestId('spec-visual-mark')).toHaveCount(1);
  await expect(fieldOf(EVENT, 'sequence').getByTestId('spec-visual-field-more').locator('span').first()).toHaveText(
    'More fields',
  );
  await expect(keywordsOf(EVENT, 'sequence')).toHaveText(OF_NUMBER);
  await expect(event).not.toContainText('What this part can also say');
  await expect(keywordsOf(EVENT, 'change')).toHaveCount(0);
  expect(await keywordOf(EVENT, 'sequence', 'description').evaluate(standing)).toEqual({ under: true, across: true });
  await foldOf(EVENT, 'note').click();
  await expect(fieldOf(EVENT, 'note').getByTestId('spec-visual-mark')).toHaveCount(1);
  await expect(fieldOf(EVENT, 'note').getByTestId('spec-visual-field-more')).toHaveCount(0);

  // A press writes the keyword as the field's last line, with a value of the field's type. The row stays
  // the open one and reads it in the same fold, which stays open with one keyword fewer, and the page
  // holds the focus the press had.
  await keywordOf(EVENT, 'sequence', 'minimum').click();
  await expect(lineCells(fieldOf(EVENT, 'sequence'))).toHaveText(['sequence', 'integer', 'Required']);
  await expect(factsIn(fieldOf(EVENT, 'sequence'))).toHaveText('minimum: 0');
  await expect(valuesOf(EVENT, 'sequence')).toHaveText(['integer', '0']);
  await expect(keywordsOf(EVENT, 'sequence')).toHaveCount(8);
  await expect(foldOf(EVENT, 'sequence')).toHaveAttribute('aria-expanded', 'true');
  await expect(keywordOf(EVENT, 'sequence', 'minimum')).toHaveCount(0);
  await expect(event).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The values it allows are first written with one of its type, and read as the chips any such list is.
  await keywordOf(EVENT, 'sequence', 'enum').click();
  await expect(chipsOf(EVENT, 'sequence')).toHaveText(['0']);
  await expect(keywordsOf(EVENT, 'sequence')).toHaveCount(7);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key takes the last keyword back, then the one before; redo writes the first again. The
  // fold stays open through each.
  await page.keyboard.press(undo);
  await expect(chipsOf(EVENT, 'sequence')).toHaveCount(0);
  await expect(keywordsOf(EVENT, 'sequence')).toHaveCount(8);
  await expect(event).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(valuesOf(EVENT, 'sequence')).toHaveText(['integer']);
  await expect(keywordsOf(EVENT, 'sequence')).toHaveCount(9);
  await page.keyboard.press(redo);
  await expect(valuesOf(EVENT, 'sequence')).toHaveText(['integer', '0']);
  await expect(keywordsOf(EVENT, 'sequence')).toHaveCount(8);
  await expect(foldOf(EVENT, 'sequence')).toHaveAttribute('aria-expanded', 'true');
  await expect(event).toHaveAttribute('data-open', 'true');

  // A field that says no type takes one first — a string, where nothing it says implies another — and then
  // what a string takes.
  await foldOf(EVENT, 'change').click();
  await expect(keywordsOf(EVENT, 'change')).toHaveText(['type', 'description', 'deprecated']);
  await keywordOf(EVENT, 'change', 'type').click();
  await expect(valuesOf(EVENT, 'change')).toHaveText(['string']);
  await expect(keywordsOf(EVENT, 'change')).toHaveText([
    'description',
    'format',
    'const',
    'default',
    'minLength',
    'maxLength',
    'pattern',
    'examples',
    'deprecated',
  ]);
  await keywordOf(EVENT, 'change', 'maxLength').click();
  await expect(valuesOf(EVENT, 'change')).toHaveText(['string', '255']);
  await expect(chipsOf(EVENT, 'change')).toHaveText(['created', 'updated', 'deleted']);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The text holds each keyword as its field's last lines, and no other line changed.
  await showCode(EVENT);
  const written = await textNow();
  expect(written).toContain(
    '        change:\n          enum: [created, updated, deleted]\n          type: string\n          maxLength: 255\n        note:\n',
  );
  expect(written).toContain('        sequence:\n          type: integer\n          minimum: 0\n    Note:\n');

  // A reusable schema's own keywords stand in the fold at its row's foot, and follow the type it says: a
  // new schema is an object, which takes none of a type; an integer takes what a field of that type does.
  await showPage();
  await headAdd('components:schemas').click();
  const created = visualRow(CREATED);
  await expect(created).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(visual.getByTestId('spec-visual-row-name-input')).toHaveCount(0);
  const ownFold = created.getByTestId('spec-visual-fields-press');
  await expect(ownFold).toHaveText('More fields2');
  await fieldOf(CREATED, 'type').getByTestId('spec-visual-value').click();
  await listedMember('integer').click();
  await expect(fieldOf(CREATED, 'type')).toHaveText('Typeinteger');
  await expect(ownFold).toHaveText('More fields9');
  await ownFold.click();
  await expect(created).toContainText('What this part can also say, and does not yet.');
  await expect(created.getByTestId('spec-visual-field-add')).toHaveText(OF_NUMBER);
  await created.locator('[data-testid="spec-visual-field-add"][data-field="default"]').click();
  await expect(created.getByTestId('spec-card-field')).toHaveText(['Typeinteger', 'Default0']);
  await expect(ownFold).toHaveText('More fields8');
  await expect(created).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');

  // A channel's own message: its field's fold has the line in the channel's row, and the keyword is written
  // there.
  await open(PRESENCE);
  await expect(lineCells(fieldOf(PRESENCE, 'op'))).toHaveText(['op']);
  await expect(factsIn(fieldOf(PRESENCE, 'op'))).toHaveText('const: ping');
  await expect(keywordsOf(PRESENCE, 'op')).toHaveCount(3);
  await keywordOf(PRESENCE, 'op', 'type').click();
  await expect(valuesOf(PRESENCE, 'op')).toHaveText(['string', 'ping']);
  await expect(visualRow(PRESENCE)).toHaveAttribute('data-open', 'true');
  await expect(cleanStrip()).toHaveText('No problems found');
  // The row of an operation on that channel reads the field, and its fold has no such line: the message is
  // its channel's.
  await open(SEND_PING);
  await expect(lineCells(fieldOf(SEND_PING, 'op'))).toHaveText(['op', 'string']);
  await expect(factsIn(fieldOf(SEND_PING, 'op'))).toHaveText('const: ping');
  await expect(visualRow(SEND_PING).getByTestId('spec-visual-field-more')).toHaveCount(0);
  await open(PRESENCE);
  await showCode(PRESENCE);
  const whole = await textNow();
  expect(whole).toContain('            op:\n              const: ping\n              type: string\n\noperations:\n');
  expect(whole).toContain('    NewSchema:\n      type: integer\n      default: 0\n');

  // What an array's items are is a line of the schema's own, whose words wrap: its fold's keywords stand
  // under that line too, where they are few enough to stand beside the press.
  await showPage();
  await open(CREATED);
  await fieldOf(CREATED, 'type').getByTestId('spec-visual-value').click();
  await listedMember('array').click();
  await ownFold.click();
  await created.locator('[data-testid="spec-visual-field-add"][data-field="items"]').click();
  await valuesOf(CREATED, 'items').first().click();
  await listedMember('object').click();
  await expect(lineFoldOf(CREATED, 'items')).toHaveText('More fields2');
  await lineFoldOf(CREATED, 'items').click();
  await expect(keywordsOf(CREATED, 'items')).toHaveText(['description', 'deprecated']);
  expect((await keywordOf(CREATED, 'items', 'description').evaluate(standing)).under).toBe(true);

  // Spec Preview reads the schema's fields with what was written: its fold holds what a field says beside its
  // type, and no line of what it lacks.
  await leadCaretTo(visualRow(EVENT));
  await open(EVENT);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('NoteEvent');
  const previewSequence = preview.locator('[data-testid="spec-card-field"][data-field="sequence"]');
  await expect(previewSequence).toHaveText('sequenceintegerRequiredProperties');
  await unfoldFields(preview);
  await expect(previewSequence).toHaveText('sequenceintegerRequiredPropertiesminimum: 0');
  await expect(preview.getByTestId('spec-visual-field-more')).toHaveCount(0);
  await expect(event.getByTestId('spec-visual-field-more')).toHaveCount(2);
});

// ── T28: the page's layout ──────────────────────────────────────────

test('T28 — Visual lays a part out to be read down: what the document says of itself stands in a box beside its name and description, and under them in a narrow window, each label in one column and each value in the next; a part is a box of its own, and an open one is marked by its body alone, with its tools at the end of its own line; a schema’s fields stand in columns, so every type, every mark and every fold starts where the one above it does', async () => {
  await createSpec(/AsyncAPI 3\.0/, 'Note Layout');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const boxOf = (place: Locator) =>
    place.evaluate((el) => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom) };
    });
  const leftsOf = (places: Locator) =>
    places.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  /** How a row is drawn as a box: its four edges, its corners and what is behind it. */
  const drawnAs = (outlineKey: string) =>
    visualRow(outlineKey).evaluate((el) => {
      const style = getComputedStyle(el);
      return [
        style.borderTop,
        style.borderRight,
        style.borderBottom,
        style.borderLeft,
        style.borderRadius,
        style.backgroundColor,
      ];
    });
  const EVENT = 'schema:NoteEvent';
  const PRESENCE = 'channel:presence';

  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual).toHaveCount(1);
  const head = visual.getByTestId('spec-visual-head');
  const facts = head.getByTestId('spec-visual-head-facts');
  const description = head.getByTestId('spec-card-description');
  const size = page.viewportSize();
  if (size === null) throw new Error('the page has no viewport to widen');
  await page.setViewportSize({ width: 1900, height: size.height });
  try {
    // The document's facts stand in their box, beside its name and its description.
    const [box, text] = [await boxOf(facts), await boxOf(description)];
    expect(box.left).toBeGreaterThanOrEqual(text.right);
    expect(box.top).toBeLessThan(text.bottom);
    await expect(facts.getByTestId('spec-card-field')).toHaveCount(await head.getByTestId('spec-card-field').count());
    // Each label is the word for its keyword, and says the keyword on hover.
    await expect(facts.getByTestId('spec-card-fact-label').first()).toHaveText('Contact');
    await expect(facts.getByTestId('spec-card-fact-label').first()).toHaveAttribute('title', 'contact');
    await expect(facts.getByTestId('spec-card-fact-label').nth(1)).toHaveText('License');
    // Who the document names reads as a name that leads to the address written beside it, then its email.
    // Its tags are no fact of its head: they are parts, a section of their own.
    const fact = (keyword: string) => facts.locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`);
    await expect(fact('contact')).toHaveText('ContactOpenHeaderscontact@openheaders.com');
    await expect(fact('contact').getByTestId('spec-card-web')).toHaveAttribute('href', 'https://openheaders.com');
    await expect(fact('license').getByTestId('spec-card-web')).toHaveText('Apache 2.0');
    await expect(fact('tags')).toHaveCount(0);
    await expect(visualRow('tag:notes').getByTestId('spec-visual-row-summary')).toHaveText('Notes and their changes');
    // Each label stands in one column and each value in the next.
    const labels = await leftsOf(facts.getByTestId('spec-card-fact-label'));
    const values = await leftsOf(facts.getByTestId('spec-card-fact-value'));
    expect(labels.length).toBeGreaterThan(1);
    expect(new Set(labels).size).toBe(1);
    expect(new Set(values).size).toBe(1);
    expect(values[0]).toBeGreaterThan(labels[0]);

    // A part is a box of its own, with room under it; an open one is drawn as a folded one is, its body
    // alone saying it is open.
    await openRow(visualRow(EVENT));
    await expect(visualRow(EVENT).getByTestId('spec-visual-row-body')).toHaveCount(1);
    const folded = await drawnAs(PRESENCE);
    expect(await drawnAs(EVENT)).toEqual(folded);
    expect(folded[4]).toBe('6px');
    expect(folded[5]).toBe('rgba(0, 0, 0, 0)');
    expect(new Set(folded.slice(0, 4)).size).toBe(1);
    expect(folded[0]).toMatch(/^1px solid /);

    // Its tools stand at the end of its own line, after its name.
    const name = await boxOf(visualRow(EVENT).getByTestId('spec-visual-row-name'));
    for (const tool of ['spec-visual-row-code', 'spec-visual-row-rename', 'spec-visual-row-delete']) {
      const at = await boxOf(visualRow(EVENT).getByTestId(tool));
      expect(at.left, tool).toBeGreaterThan(name.right);
      expect(at.top, tool).toBeLessThan(name.bottom);
      expect(at.bottom, tool).toBeGreaterThan(name.top);
    }

    // A schema's fields stand in columns: every type, every mark and every fold starts where the one above does.
    const body = visualRow(EVENT).getByTestId('spec-visual-row-body');
    for (const column of [
      'spec-card-field-name',
      'spec-card-field-type',
      'spec-card-field-required',
      'spec-card-field-fold-press',
    ]) {
      const lefts = await leftsOf(body.getByTestId(column));
      expect(lefts.length, column).toBeGreaterThan(1);
      expect(new Set(lefts).size, column).toBe(1);
    }

    // In a narrow window the box stands under the description, as wide as its own words need.
    await visual.evaluate((container) => container.scrollTo(0, 0));
    await page.setViewportSize({ width: 1100, height: size.height });
    const [under, over] = [await boxOf(facts), await boxOf(description)];
    expect(under.top).toBeGreaterThanOrEqual(over.bottom);
    expect(under.left).toBe(over.left);
  } finally {
    await page.setViewportSize(size);
  }
});

// ── T29: an OpenAPI spec's Visual face ──────────────────────────────

test('T29 — Visual reads an OpenAPI text as a page and writes it: the sidebar’s sections as tabs, a path a group of its operations, an open operation’s card, a summary typed as the row’s name, Rename where a part goes by a name, a path named, given an operation and taken out at its own head, a tag and a server taken out, and the page’s undo key', async () => {
  const undo = process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z';
  // The leg drives the whole page, more than a leg's usual budget holds in the slower engine.
  test.setTimeout(60_000);
  const { row } = await createSpec(/OpenAPI 3\.1/, 'Notes Page');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const editor = page.locator('.monaco-editor').filter({ visible: true });
  const strip = visual.getByTestId('spec-visual-strip');
  const stripSection = (section: string) =>
    strip.locator(`[data-testid="spec-visual-strip-section"][data-section="${section}"]`);
  const head = (outlineKey: string) => visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid])`);
  const group = (outlineKey: string) => visual.locator(`[data-testid="spec-visual-group"][data-group="${outlineKey}"]`);
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const openRows = visual.locator('[data-testid="spec-visual-row"][data-open="true"]');
  const nameField = visual.getByTestId('spec-visual-row-name-input');
  const LIST_NOTES = 'operation:/notes:get';

  // The switch stands in an OpenAPI spec's header. The page's tabs are the sidebar's sections, each with
  // what it counts: two paths hold four operations.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual).toHaveCount(1);
  await expect(editor).toHaveCount(0);
  await expect(visual.getByTestId('spec-visual-title')).toHaveText('Notes API');
  await expect(strip.getByTestId('spec-visual-strip-section')).toHaveText([
    'Paths / Endpoints2',
    'Components5',
    'Tags1',
    'Security1',
  ]);
  await expect(openRows).toHaveCount(0);

  // A path is a group headed by its own name, with the Add of its operations; its operations are its rows,
  // each led by its method.
  await expect(head('path:/notes')).toHaveText('/notes2Add operation');
  await expect(group('path:/notes').getByTestId('spec-visual-row-method')).toHaveText(['GET', 'POST']);
  await expect(group('path:/notes').getByTestId('spec-visual-row-name')).toHaveText(['List notes', 'Create a note']);
  await expect(group('path:/notes/{noteId}').getByTestId('spec-visual-row-method')).toHaveText(['GET', 'DEL']);

  // A sidebar row leads the page as it leads the caret: the operation's row opens, in view, on its card.
  await row('paths').click();
  await row('path:/notes').click();
  await row(LIST_NOTES).click();
  const operation = visualRow(LIST_NOTES);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(openRows).toHaveCount(1);
  await expect(operation.getByTestId('spec-visual-row-press')).toBeInViewport();
  await expect(operation.getByTestId('spec-visual-row-summary')).toHaveText(
    'Returns the notes, newest first. A tag narrows the list.',
  );
  await expect(operation.getByTestId('spec-visual-row-relation')).toHaveText(['notes']);
  await expect(operation.locator('[data-testid="spec-card-field"][data-field="operationId"]')).toHaveText(
    'Operation IDlistNotes',
  );
  await expect(operation.getByTestId('spec-visual-row-body')).toContainText('The notes, newest first');
  // The address a call goes to leads what the call sends: what its server gives, then its path. Its parameters
  // are one list, each line ending with where a call carries it; the response shown says its status code.
  const sent = operation.getByTestId('spec-card-sent');
  await expect(sent.locator(':scope > *').first()).toHaveAttribute('data-testid', 'spec-card-url');
  await expect(sent.getByTestId('spec-card-url-server')).toHaveText('https://api.openheaders.com/v1');
  await expect(sent.getByTestId('spec-card-url-path')).toHaveText('/notes');
  await expect(sent.getByTestId('spec-card-field-place')).toHaveText(['in Query', 'in Query']);
  await expect(operation.getByTestId('spec-card-key')).toHaveText('Status code200');
  // Each section of the card stands under its heading over a rule, in no frame; the card's one frame is what
  // the response shown says by kind.
  await expect(sent.locator(':scope > section.oh-spec-card-headed > [data-testid="spec-card-heading"]')).toContainText([
    'Authorization',
    'Parameters',
    'Headers',
  ]);
  await expect(sent.locator('.oh-spec-card-box')).toHaveCount(0);
  await expect(operation.getByTestId('spec-card-back').locator('.oh-spec-card-box')).toHaveCount(1);

  // An operation's only response has no Delete. The press after the strip of its statuses makes a field over
  // the statuses it says no response under yet: the one typed is written as a response under it, saying what
  // HTTP calls it, and is the one shown.
  const responses = operation.getByTestId('spec-card-back');
  const statuses = responses.getByTestId('spec-card-strip').first().getByTestId('spec-card-turn');
  const statusLine = responses.getByTestId('spec-card-key');
  const statusField = visual.getByTestId('spec-visual-value-input');
  await expect(statuses).toHaveText(['200']);
  await expect(statusLine.getByTestId('spec-visual-entry-delete')).toHaveCount(0);
  await responses.getByTestId('spec-visual-entry-add').click();
  await expect(responses.getByTestId('spec-visual-entry-input')).toBeFocused();
  await expect(
    page.locator('[data-testid="spec-visual-value-known-option"][data-value="201"]').filter({ visible: true }),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-testid="spec-visual-value-known-option"][data-value="200"]').filter({ visible: true }),
  ).toHaveCount(0);
  await responses.getByTestId('spec-visual-entry-input').fill('200');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(1);
  await responses.getByTestId('spec-visual-entry-input').fill('404');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(0);
  await responses.getByTestId('spec-visual-entry-input').press('Enter');
  await expect(statuses).toHaveText(['200', '404']);
  await expect(responses.locator('[data-testid="spec-card-turn"][data-name="404"]')).toHaveAttribute('data-on', 'true');
  await expect(statusLine).toHaveText('Status code404Delete');
  await expect(responses.getByTestId('spec-card-part-description')).toHaveText('Not Found');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The status of the response shown is a press on its own line. One another response goes by, and a text
  // that is no status, are marked; the one typed is written as the response's key, which then stands first,
  // by its number, and is still the one shown, the focus back on the press.
  await statusLine.getByTestId('spec-visual-value').click();
  await expect(statusField).toHaveValue('404');
  await statusField.fill('200');
  await expect(statusLine.locator('.ant-input-status-error')).toHaveCount(1);
  await statusField.fill('not found');
  await expect(statusLine.locator('.ant-input-status-error')).toHaveCount(1);
  await statusField.fill('101');
  await expect(statusLine.locator('.ant-input-status-error')).toHaveCount(0);
  await statusField.press('Enter');
  await expect(statuses).toHaveText(['101', '200']);
  await expect(responses.locator('[data-testid="spec-card-turn"][data-name="101"]')).toHaveAttribute('data-on', 'true');
  await expect(statusLine).toHaveText('Status code101Delete');
  await expect(responses.getByTestId('spec-card-part-description')).toHaveText('Not Found');
  await expect(statusLine.getByTestId('spec-visual-value')).toBeFocused();
  await expect(operation).toHaveAttribute('data-open', 'true');

  // Delete at the end of the status line takes the shown response out; the one left is the operation's last
  // and has none. The page's undo key brings the response back, then its status, then takes the response
  // away again: three edits, a step each.
  await statusLine.getByTestId('spec-visual-entry-delete').click();
  await expect(statuses).toHaveText(['200']);
  await expect(statusLine).toHaveText('Status code200');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(statuses).toHaveText(['101', '200']);
  await page.keyboard.press(undo);
  await expect(statuses).toHaveText(['200', '404']);
  await page.keyboard.press(undo);
  await expect(statuses).toHaveText(['200']);
  await expect(statusLine).toHaveText('Status code200');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // What the response says by kind stands under its status. It carries no header yet: its headers are shown
  // all the same, empty but for the press that writes a first, which says what it adds in words. A text HTTP
  // writes no header as is marked; the header typed is written under the response, with the key of its
  // headers, and listed with its type, the focus back on the press.
  const kind = (name: string) => responses.locator(`[data-testid="spec-card-turn"][data-name="${name}"]`);
  const another = responses.getByTestId('spec-visual-entry-another');
  const entryField = responses.getByTestId('spec-visual-entry-input');
  await expect(kind('Schema')).toHaveAttribute('data-on', 'true');
  await expect(kind('Headers')).toHaveText('Headers');
  await expect(another).toHaveText(['Add content type']);
  await kind('Headers').click();
  await expect(another).toHaveText(['Add header']);
  await another.click();
  await expect(entryField).toBeFocused();
  await expect(
    page.locator('[data-testid="spec-visual-value-known-option"][data-value="ETag"]').filter({ visible: true }),
  ).toHaveCount(1);
  await entryField.fill('Retry After');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(1);
  await entryField.fill('ETag');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(0);
  await entryField.press('Enter');
  const etag = responses.locator('[data-testid="spec-card-field"][data-field="ETag"]');
  await expect(etag.getByTestId('spec-card-field-type')).toHaveText('string');
  await expect(kind('Headers')).toHaveText('Headers1');
  await expect(kind('Headers')).toHaveAttribute('data-on', 'true');
  await expect(another).toBeFocused();
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The press at the foot of its schema writes a body under one content type more: one it is offered in
  // already is marked, and the one typed stands under the first, a string for a type that is text.
  const contentTypes = responses.locator('.oh-spec-card-head-entry');
  await kind('Schema').click();
  await expect(contentTypes).toHaveCount(1);
  await another.click();
  await entryField.fill('application/json');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(1);
  await entryField.fill('text/csv');
  await entryField.press('Enter');
  await expect(contentTypes).toHaveCount(2);
  await expect(contentTypes.nth(1)).toContainText('text/csv');
  await expect(contentTypes.nth(1).getByTestId('spec-card-typed')).toHaveText('string');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A schema a content type writes in place ends its box with two presses, in words alone: the first
  // content type's, an array, and the new one's. "Use existing" opens the list of the text's reusable
  // schemas, and the one picked is written as a reference over the schema: its box then reads that
  // schema under the sentence that says where it is defined, its foot gone, the row open and the page
  // holding the focus. The page's undo key brings the schema back. "Extract to component" makes a
  // field for a name, which marks one a reusable schema goes by; the name typed is written under the
  // reusable schemas with what the schema said, a reference in its place — one step of undo for both.
  const shared = responses.getByTestId('spec-card-shared');
  const defined = responses.getByTestId('spec-card-said');
  await expect(shared).toHaveCount(2);
  await expect(shared.nth(1).getByRole('button')).toHaveText(['Extract to component', 'Use existing']);
  await expect(defined).toHaveCount(0);
  await shared.nth(1).getByTestId('spec-visual-schema-existing').click();
  await page
    .locator('[data-testid="spec-visual-value-pick-option"][data-value="#/components/schemas/Note"]')
    .filter({ visible: true })
    .click();
  await expect(shared).toHaveCount(1);
  await expect(defined).toHaveText(/Note$/);
  await expect(contentTypes).toHaveCount(2);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await page.keyboard.press(undo);
  await expect(shared).toHaveCount(2);
  await expect(defined).toHaveCount(0);
  await expect(contentTypes.nth(1).getByTestId('spec-card-typed')).toHaveText('string');
  await shared.nth(1).getByTestId('spec-visual-schema-extract').click();
  const schemaName = visual.getByTestId('spec-visual-schema-name');
  await expect(schemaName).toBeFocused();
  await schemaName.fill('Note');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(1);
  await schemaName.fill('NotesCsv');
  await expect(responses.locator('.ant-input-status-error')).toHaveCount(0);
  await schemaName.press('Enter');
  await expect(shared).toHaveCount(1);
  await expect(defined).toHaveText(/NotesCsv$/);
  await expect(visualRow('schema:NotesCsv')).toHaveCount(1);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await page.keyboard.press(undo);
  await expect(visualRow('schema:NotesCsv')).toHaveCount(0);
  await expect(shared).toHaveCount(2);
  await expect(defined).toHaveCount(0);
  await expect(contentTypes.nth(1).getByTestId('spec-card-typed')).toHaveText('string');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The response's description is a field at the press beside it. The page's undo key takes the three back,
  // a step each: the description, the content type, the header with the key of its map.
  const described = responses.getByTestId('spec-card-part-description');
  await expect(described).toHaveText('The notes, newest first');
  await described.getByTestId('spec-visual-text-press').click();
  await described.getByTestId('spec-visual-text-input').fill('Every note, newest first');
  await described
    .getByTestId('spec-visual-text-input')
    .press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
  await expect(described).toHaveText('Every note, newest first');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(described).toHaveText('The notes, newest first');
  await page.keyboard.press(undo);
  await expect(contentTypes).toHaveCount(1);
  await page.keyboard.press(undo);
  await expect(kind('Headers')).toHaveText('Headers');
  await expect(kind('Schema')).toHaveAttribute('data-on', 'true');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The response's content type gives one example, with no name: it is read in a box that is typed in, Copy
  // and what takes it out in the box's corner with no pointer over it. What is typed is read as it is typed:
  // while it is no JSON a bar under the box says why, and the box's own undo key takes it back, the text as
  // it was. What reads as JSON is written at Enter with the command key, the row open.
  const selectAll = process.platform === 'darwin' ? 'Meta+A' : 'Control+A';
  const give = process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter';
  const examples = responses.getByTestId('spec-card-aside');
  const exampleNames = examples.getByTestId('spec-card-turn');
  const exampleAdd = examples.getByTestId('spec-card-names-more').getByTestId('spec-visual-entry-add');
  const exampleBox = examples.getByTestId('spec-visual-data');
  const exampleOut = examples.getByTestId('spec-visual-entry-delete');
  const exampleFault = examples.getByTestId('spec-visual-data-fault');
  await expect(kind('Examples')).toHaveText('Examples1');
  await kind('Examples').click();
  await expect(exampleNames).toHaveText(['Example']);
  await expect(exampleBox.locator('.view-lines')).toContainText('"note_1"');
  await page.mouse.move(0, 0);
  await expect(exampleBox.getByTestId('code-editor-corner')).toHaveCSS('opacity', '1');
  await expect(exampleBox.getByTestId('code-editor-copy')).toBeVisible();
  await expect(exampleOut).toBeVisible();
  // A whole text is put into the box as one paste: typed key by key, the box closes each bracket by itself.
  const pasteOver = async (text: string) => {
    await page.keyboard.press(selectAll);
    await page.evaluate((pasted) => {
      const data = new DataTransfer();
      data.setData('text/plain', pasted);
      document.activeElement?.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }, text);
  };
  await exampleBox.locator('.view-lines').click();
  // The two are all its corner holds, with the focus in the box too: no other mark covers a value of one line.
  await expect(exampleBox.getByTestId('code-editor-corner').getByRole('button')).toHaveCount(2);
  await pasteOver('[{"id": "note_1"');
  await expect(exampleFault).toContainText('JSON');
  await page.keyboard.press(undo);
  await expect(exampleFault).toHaveCount(0);
  await expect(exampleBox.locator('.view-lines')).toContainText('"Release checklist"');
  await pasteOver('[{"id": "note_2", "tags": []}]');
  await expect(exampleFault).toHaveCount(0);
  await page.keyboard.press(give);
  await expect(exampleBox.locator('.view-lines')).toContainText('"note_2"');
  await expect(exampleBox.locator('.view-lines')).not.toContainText('"Release checklist"');
  await expect(kind('Examples')).toHaveText('Examples1');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The press under the names writes one more under the name typed. The content type gave its one with no
  // name, which the format has beside no other: that one is written under the format's word for it, saying
  // what it said, and the new one beside it, shown, an empty object. The word the first takes is no name the
  // new one can go by.
  await expect(exampleAdd).toHaveText('Add');
  await exampleAdd.click();
  await expect(entryField).toBeFocused();
  await entryField.fill('example');
  await expect(examples.locator('.ant-input-status-error')).toHaveCount(1);
  await entryField.fill('empty');
  await expect(examples.locator('.ant-input-status-error')).toHaveCount(0);
  await entryField.press('Enter');
  await expect(exampleNames).toHaveText(['example', 'empty']);
  await expect(examples.locator('[data-testid="spec-card-turn"][data-name="empty"]')).toHaveAttribute(
    'data-on',
    'true',
  );
  await expect(exampleBox.locator('.view-lines')).toHaveText('{}');
  await expect(kind('Examples')).toHaveText('Examples2');
  await expect(exampleAdd).toBeFocused();
  await examples.locator('[data-testid="spec-card-turn"][data-name="example"]').click();
  await expect(exampleBox.locator('.view-lines')).toContainText('"note_2"');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The shown example's name is a press among the names: a name the one beside it goes by is marked, and
  // the name typed is written for it, the example still the one shown. Over its box stands the fold of what
  // it does not say yet: its summary, written at a press and then typed where it reads. The page's undo key
  // takes the three back, a step each.
  const shownName = examples.locator('[data-testid="spec-card-turn"][data-on="true"]').getByTestId('spec-visual-value');
  const exampleLine = examples.getByTestId('spec-card-summary');
  const valueField = examples.getByTestId('spec-visual-value-input');
  await shownName.click();
  await valueField.fill('empty');
  await expect(examples.locator('.ant-input-status-error')).toHaveCount(1);
  await valueField.fill('one note');
  await valueField.press('Enter');
  await expect(exampleNames).toHaveText(['one note', 'empty']);
  await expect(examples.locator('[data-testid="spec-card-turn"][data-name="one note"]')).toHaveAttribute(
    'data-on',
    'true',
  );
  await expect(exampleBox.locator('.view-lines')).toContainText('"note_2"');
  await exampleLine.getByTestId('spec-visual-field-more-press').click();
  await exampleLine.locator('[data-testid="spec-visual-field-add"][data-field="summary"]').click();
  await expect(exampleLine.getByTestId('spec-visual-value')).toHaveText('Example summary');
  await expect(exampleLine.getByTestId('spec-visual-field-more-press')).toHaveCount(0);
  await exampleLine.getByTestId('spec-visual-value').click();
  await valueField.fill('The one note');
  await valueField.press('Enter');
  await expect(exampleLine.getByTestId('spec-visual-value')).toHaveText('The one note');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(exampleLine.getByTestId('spec-visual-value')).toHaveText('Example summary');
  await page.keyboard.press(undo);
  await expect(exampleLine.getByTestId('spec-visual-value')).toHaveCount(0);
  await page.keyboard.press(undo);
  await expect(exampleNames).toHaveText(['example', 'empty']);
  await expect(examples.locator('[data-testid="spec-card-turn"][data-name="example"]')).toHaveAttribute(
    'data-on',
    'true',
  );
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The mark in a box's corner takes its example out, and the last one takes the key of their map with it:
  // the content type then stands with the press alone. The page's undo key brings the two back, a step
  // each, then the one with no name as it was written, then what it said before it was typed over.
  await exampleOut.click();
  await expect(exampleNames).toHaveText(['empty']);
  await exampleOut.click();
  await expect(exampleNames).toHaveCount(0);
  await expect(exampleBox).toHaveCount(0);
  await expect(exampleAdd).toHaveText('Add');
  await expect(kind('Examples')).toHaveText('Examples');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(exampleNames).toHaveText(['empty']);
  await page.keyboard.press(undo);
  await expect(exampleNames).toHaveText(['example', 'empty']);
  await page.keyboard.press(undo);
  await expect(exampleNames).toHaveText(['Example']);
  await expect(exampleBox.locator('.view-lines')).toContainText('"note_2"');
  await page.keyboard.press(undo);
  await expect(exampleBox.locator('.view-lines')).toContainText('"Release checklist"');
  await expect(kind('Examples')).toHaveText('Examples1');
  await kind('Schema').click();
  await expect(kind('Schema')).toHaveAttribute('data-on', 'true');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // What the call sends takes one more the same way. Its parameters end with the press that writes another,
  // and the headers among them stand though it carries none, with theirs; the text holds no reusable
  // parameter, so no press names one. A name the query holds is marked; the one typed is written in the
  // query, a string, and listed, the focus back on the press. A header typed among the headers is listed
  // there. The page's undo key takes the two back, a step each.
  const itemAdd = sent.getByTestId('spec-visual-item-add');
  const itemField = sent.getByTestId('spec-visual-entry-input');
  const parameter = (name: string) => sent.locator(`[data-testid="spec-card-field"][data-field="${name}"]`);
  await expect(itemAdd).toHaveText(['Add parameter', 'Add header']);
  await expect(sent.getByTestId('spec-visual-item-existing')).toHaveCount(0);
  await itemAdd.first().click();
  await expect(itemField).toBeFocused();
  await itemField.fill('tag');
  await expect(sent.locator('.ant-input-status-error')).toHaveCount(1);
  await itemField.fill('cursor');
  await expect(sent.locator('.ant-input-status-error')).toHaveCount(0);
  await itemField.press('Enter');
  await expect(parameter('cursor').getByTestId('spec-card-field-type')).toHaveText('string');
  await expect(sent.getByTestId('spec-card-field-place')).toHaveText(['in Query', 'in Query', 'in Query']);
  await expect(itemAdd.first()).toBeFocused();
  await expect(operation).toHaveAttribute('data-open', 'true');
  await itemAdd.nth(1).click();
  await expect(
    page.locator('[data-testid="spec-visual-value-known-option"][data-value="If-Match"]').filter({ visible: true }),
  ).toHaveCount(1);
  await itemField.fill('Retry After');
  await expect(sent.locator('.ant-input-status-error')).toHaveCount(1);
  await itemField.fill('If-Match');
  await itemField.press('Enter');
  await expect(parameter('If-Match').getByTestId('spec-card-field-type')).toHaveText('string');
  await expect(sent.getByTestId('spec-card-field-place')).toHaveCount(3);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(parameter('If-Match')).toHaveCount(0);
  await expect(parameter('cursor')).toHaveCount(1);
  await page.keyboard.press(undo);
  await expect(parameter('cursor')).toHaveCount(0);
  await expect(itemAdd).toHaveText(['Add parameter', 'Add header']);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A parameter the operation writes itself has under its line and its description one fold, "Properties",
  // closed: nothing it holds is drawn until it is pressed. Open, it holds the two ticks, then what the
  // parameter does not say yet, led by "More fields". It gives an example as a content type does: with none,
  // "example" pressed writes its one example as the parameter's last line, which stands last in the fold, in
  // the list a content type's have, the line of what it lacks a field shorter. "Add" under its name writes
  // one more under a name typed, the first then under the format's word for it; the shown one's name is a
  // press, though a parameter stands in a list. The page's undo key takes each back, a step each.
  const tagFold = parameter('tag').getByTestId('spec-card-field-fold-press');
  const tagName = parameter('tag').getByTestId('spec-card-field-name');
  const tagOffered = offeredIn(parameter('tag'));
  const tagUnder = parameter('tag').getByTestId('spec-card-field-under');
  const tagNames = tagUnder.getByTestId('spec-card-turn');
  /** What the parameter's fold holds, a line a kind of thing. */
  const tagHeld = () =>
    parameter('tag')
      .locator('.oh-spec-card-prop-fold-body > *')
      .evaluateAll((held) => held.map((line) => line.getAttribute('data-testid')));
  await expect(tagFold).toHaveText('Properties');
  await expect(tagFold).toHaveAttribute('aria-expanded', 'false');
  await expect(parameter('tag').getByTestId('spec-visual-mark')).toHaveCount(0);
  await expect(tagOffered).toHaveCount(0);
  await expect(tagUnder).toHaveCount(0);
  const [foldAt, nameAt] = [await tagFold.boundingBox(), await tagName.boundingBox()];
  if (foldAt === null || nameAt === null) throw new Error('the page draws no fold for tag');
  expect(foldAt.y).toBeGreaterThanOrEqual(nameAt.y + nameAt.height);
  expect(Math.abs(foldAt.x - nameAt.x)).toBeLessThanOrEqual(1);
  await tagFold.click();
  await expect(tagFold).toHaveAttribute('aria-expanded', 'true');
  expect(await tagHeld()).toEqual(['spec-card-field-ticks', 'spec-visual-field-more']);
  await expect(parameter('tag').getByTestId('spec-visual-mark')).toHaveCount(2);
  await expect(parameter('tag').getByTestId('spec-visual-field-more').locator('span').first()).toHaveText(
    'More fields',
  );
  await expect(tagOffered).toHaveCount(3);
  await parameter('tag').locator('[data-testid="spec-visual-field-add"][data-field="example"]').click();
  await expect(tagNames).toHaveText(['Example']);
  await expect(tagOffered).toHaveCount(2);
  expect(await tagHeld()).toEqual(['spec-card-field-ticks', 'spec-visual-field-more', 'spec-card-field-under']);
  await expect(tagUnder.getByTestId('spec-visual-data').locator('.view-lines')).toHaveText('"value"');
  await tagUnder.getByTestId('spec-visual-entry-add').click();
  await tagUnder.getByTestId('spec-visual-entry-input').fill('archived');
  await tagUnder.getByTestId('spec-visual-entry-input').press('Enter');
  await expect(tagNames).toHaveText(['example', 'archived']);
  await expect(tagNames.nth(1)).toHaveAttribute('data-on', 'true');
  await tagNames.nth(1).getByTestId('spec-visual-value').click();
  await tagUnder.getByTestId('spec-visual-value-input').fill('put away');
  await tagUnder.getByTestId('spec-visual-value-input').press('Enter');
  await expect(tagNames).toHaveText(['example', 'put away']);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(tagNames).toHaveText(['example', 'archived']);
  await page.keyboard.press(undo);
  await expect(tagNames).toHaveText(['Example']);
  await page.keyboard.press(undo);
  await expect(tagUnder).toHaveCount(0);
  await expect(tagOffered).toHaveCount(3);

  // Its fold holds the tick that says a call must carry it: a press writes the word as the parameter's
  // last line, and the parameter's own line then says it too; a second takes the line out, and the operation
  // stays the open one. A second tick says the same way that the parameter is no longer to be used, its
  // name struck while the word stands. The fold writes how its value is written out too — the style its
  // place reads where none is said — and the page's undo key takes it back.
  const tagTick = parameter('tag').locator('[data-testid="spec-visual-mark"][data-keyword="required"]');
  const tagWord = parameter('tag').getByTestId('spec-card-field-required');
  await expect(tagTick).not.toBeChecked();
  await expect(tagWord).toHaveCount(0);
  await tagTick.click();
  await expect(tagTick).toBeChecked();
  await expect(tagWord).toHaveText('Required');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await tagTick.click();
  await expect(tagTick).not.toBeChecked();
  await expect(tagWord).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');
  const tagGone = parameter('tag').locator('[data-testid="spec-visual-mark"][data-keyword="deprecated"]');
  await expect(tagGone).not.toBeChecked();
  await expect(tagName).toHaveCSS('text-decoration-line', 'none');
  await tagGone.click();
  await expect(tagGone).toBeChecked();
  await expect(tagName).toHaveCSS('text-decoration-line', 'line-through');
  await tagGone.click();
  await expect(tagGone).not.toBeChecked();
  await expect(tagName).toHaveCSS('text-decoration-line', 'none');
  await expect(operation).toHaveAttribute('data-open', 'true');
  const tagFacts = factsIn(parameter('tag'));
  // The fold stands open from the press above.
  await expect(tagFold).toHaveAttribute('aria-expanded', 'true');
  await parameter('tag').locator('[data-testid="spec-visual-field-add"][data-field="style"]').click();
  await expect(tagFacts).toHaveText('style: form');
  // What it now says beside its type stands in the same fold, on a line of its own between the ticks and
  // what it lacks still.
  expect(await tagHeld()).toEqual(['spec-card-field-ticks', 'spec-card-field-facts', 'spec-visual-field-more']);
  await expect(tagOffered).toHaveCount(2);
  await page.keyboard.press(undo);
  await expect(tagFacts).toHaveCount(0);
  await expect(tagOffered).toHaveCount(3);
  await expect(operation).toHaveAttribute('data-open', 'true');
  // It stays open until its own press closes it, and then keeps what it holds, out of sight.
  await tagFold.click();
  await expect(tagFold).toHaveAttribute('aria-expanded', 'false');
  await expect(tagTick).toBeHidden();
  await expect(tagTick).toHaveCount(1);

  // An operation's name is its summary, a value of its body: its row has no Rename, and the summary typed
  // is the name its line reads.
  await expect(operation.getByTestId('spec-visual-row-code')).toHaveText('Show in code');
  await expect(operation.getByTestId('spec-visual-row-rename')).toHaveCount(0);
  await expect(operation.getByTestId('spec-visual-row-delete')).toHaveText('Delete');
  await operation
    .locator('[data-testid="spec-card-field"][data-field="summary"]')
    .getByTestId('spec-visual-value')
    .click();
  await operation.getByTestId('spec-visual-value-input').fill('List every note');
  await operation.getByTestId('spec-visual-value-input').press('Enter');
  await expect(operation.getByTestId('spec-visual-row-name')).toHaveText('List every note');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // What the operation can also say stands behind the fold at its row's foot. That it is no longer to be
  // used is no field there: the tick at the end of its row's line writes the word as its last line, and
  // its name is struck.
  // The fold is the row's own: a parameter's fold, closed, keeps its own presses out of sight.
  const operationOffered = operation.getByTestId('spec-visual-fields').getByTestId('spec-visual-field-add');
  await operation.getByTestId('spec-visual-fields-press').click();
  await expect(operationOffered).toHaveText(['requestBody', 'externalDocs']);
  const operationGone = operation.getByTestId('spec-visual-row-flag').getByTestId('spec-visual-mark');
  await expect(operationGone).not.toBeChecked();
  await operationGone.click();
  await expect(operationGone).toBeChecked();
  await expect(operationOffered).toHaveText(['requestBody', 'externalDocs']);
  await expect(operation.getByTestId('spec-visual-row-name')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A parameter the operation writes itself is its own to change: its schema's type is picked from the
  // seven a type is one of, and its line reads the one picked.
  const limit = operation.locator('[data-testid="spec-card-field"][data-field="limit"]');
  await expect(limit.getByTestId('spec-card-field-type')).toHaveText('integer');
  await limit.getByTestId('spec-card-field-type').getByTestId('spec-visual-value').click();
  await expect(page.getByTestId('spec-visual-value-pick-option')).toHaveCount(7);
  await page.locator('[data-testid="spec-visual-value-pick-option"][data-value="number"]').click();
  await expect(limit.getByTestId('spec-card-field-type')).toHaveText('number');
  await expect(operation).toHaveAttribute('data-open', 'true');

  // The tags the operation names are chips in its open row, the one the document lists the link that
  // leads to it. The press after the last makes a field: a tag typed is written into the operation's
  // list and joins its row's line, the focus back on the press; its own press takes it out again.
  const tags = operation.locator('[data-testid="spec-card-field"][data-field="tags"]');
  await expect(tags.getByTestId('spec-visual-member')).toHaveText(['notes']);
  await expect(tags.locator('[data-testid="spec-card-go"][data-outline-key="tag:notes"]')).toHaveCount(1);
  await tags.getByTestId('spec-visual-member-add').click();
  // The text says no tag but the one the operation names: the field has no list under it.
  await expect(tags.getByTestId('spec-visual-member-input')).toBeFocused();
  await expect(visual.getByTestId('spec-visual-value-known')).toHaveCount(0);
  await tags.getByTestId('spec-visual-member-input').fill('drafts');
  await tags.getByTestId('spec-visual-member-input').press('Enter');
  await expect(tags.getByTestId('spec-visual-member')).toHaveText(['notes', 'drafts']);
  await expect(operation.getByTestId('spec-visual-row-relation')).toHaveText(['notes', 'drafts']);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(tags.getByTestId('spec-visual-member-add')).toBeFocused();

  // A tag the text says that the operation names no longer is known for a new one: the field stands over
  // it, empty and unmarked, and a press on it writes it after the last, the focus back on the press.
  await tags.getByRole('button', { name: 'Remove notes' }).click();
  await expect(tags.getByTestId('spec-visual-member')).toHaveText(['drafts']);
  await tags.getByTestId('spec-visual-member-add').click();
  const knownTags = page.getByTestId('spec-visual-value-known-option').filter({ visible: true });
  await expect(tags.getByTestId('spec-visual-member-input')).toHaveValue('');
  await expect(tags.locator('.ant-input-status-error')).toHaveCount(0);
  await expect(knownTags).toHaveText(['notes']);
  await knownTags.click();
  await expect(tags.getByTestId('spec-visual-member')).toHaveText(['drafts', 'notes']);
  await expect(operation.getByTestId('spec-visual-row-relation')).toHaveText(['drafts', 'notes']);
  await expect(visual.getByTestId('spec-visual-value-known')).toHaveCount(0);
  await expect(tags.getByTestId('spec-visual-member-add')).toBeFocused();
  await tags.getByRole('button', { name: 'Remove drafts' }).click();
  await expect(tags.getByTestId('spec-visual-member')).toHaveText(['notes']);
  await expect(operation.getByTestId('spec-visual-row-relation')).toHaveText(['notes']);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // How a call signs in reads as rows of chips, a row an accepted way. The operation writes no list, so
  // the one way is the document's: its scheme the link to its part, with nothing that sets it apart from
  // another way, and one line under it that says whose it is. Nothing of the row is a press. While the ways
  // are the document's their section stands folded, its heading's line saying whose they are: the caret at
  // the heading's end opens it.
  const way = operation.getByTestId('spec-card-way');
  const authorization = operation.locator('section.oh-spec-card-headed', {
    has: page.getByTestId('spec-visual-ways'),
  });
  await expect(authorization).toHaveAttribute('data-folded', 'true');
  await expect(authorization.getByTestId('spec-visual-ways')).toBeVisible();
  await expect(way).toBeHidden();
  await authorization.getByTestId('spec-card-fold').click();
  await expect(authorization).toHaveAttribute('data-folded', 'false');
  await expect(way).toBeVisible();
  await expect(way).toHaveCount(1);
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('BearerAuth');
  await expect(way.getByTestId('spec-card-way-or')).toHaveCount(0);
  await expect(way.getByTestId('spec-card-scope')).toHaveCount(0);
  await expect(way.locator('[data-testid="spec-card-scheme"][data-unknown="false"]')).toHaveCount(1);
  await expect(way.locator('[data-testid="spec-card-go"][data-outline-key="securityScheme:BearerAuth"]')).toHaveCount(
    1,
  );
  await expect(way.getByRole('button')).toHaveCount(0);
  await expect(operation.getByTestId('spec-card-ways-from')).toHaveText('From the document’s Security');
  await expect(operation.getByTestId('spec-card-ways-none')).toHaveCount(0);

  // Whose the ways are is a choice of three beside the heading, the one the text says marked. "Its own"
  // writes the document's way out under the operation: the row reads the same way, with no line on whose
  // it is. "None" writes an empty list over it, and the row says none is asked; the page's undo key takes
  // that one step back. "The document's" takes the operation's list out again. The row stays open.
  const whose = operation.getByTestId('spec-visual-ways');
  const whoseMember = (value: string) =>
    whose.locator(`[data-testid="spec-visual-value-choice-option"][data-value="${value}"]`);
  await expect(whose.getByTestId('spec-visual-value-choice-option')).toHaveText(['The document’s', 'Its own', 'None']);
  await expect(whose).toHaveAttribute('data-whose', 'document');
  await whoseMember('own').click();
  await expect(whose).toHaveAttribute('data-whose', 'own');
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('BearerAuth');
  await expect(operation.getByTestId('spec-card-ways-from')).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await whoseMember('none').click();
  await expect(whose).toHaveAttribute('data-whose', 'none');
  await expect(way).toHaveCount(0);
  await expect(operation.getByTestId('spec-card-ways-none')).toHaveText('No sign-in is asked.');
  await page.keyboard.press(undo);
  await expect(whose).toHaveAttribute('data-whose', 'own');
  await expect(way).toHaveCount(1);
  await whoseMember('document').click();
  await expect(whose).toHaveAttribute('data-whose', 'document');
  await expect(operation.getByTestId('spec-card-ways-from')).toHaveText('From the document’s Security');
  await expect(operation.getByTestId('spec-card-ways-none')).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A way's schemes are written from its row. The starter defines one scheme, so a second is written first,
  // by the Add at the head of its kind. Under the document's ways no chip has a press; under its own, each
  // has one, a press after the way's last scheme opens the list of the schemes it does not name, and one
  // under the last way, led by "or", the list of those that are no way by themselves.
  await head('components:securitySchemes').getByTestId('spec-visual-add').click();
  await expect(nameField).toBeFocused();
  await nameField.fill('ApiKeyAuth');
  await nameField.press('Enter');
  await expect(visualRow('securityScheme:ApiKeyAuth')).toHaveAttribute('data-open', 'true');
  await row(LIST_NOTES).click();
  await expect(operation).toHaveAttribute('data-open', 'true');
  const scheme = operation.getByTestId('spec-visual-scheme');
  const schemeAdd = operation.getByTestId('spec-visual-scheme-add');
  const schemePick = page.getByTestId('spec-visual-value-pick-option').filter({ visible: true });
  await expect(scheme).toHaveCount(0);
  await expect(schemeAdd).toHaveCount(0);
  await whoseMember('own').click();
  await expect(whose).toHaveAttribute('data-whose', 'own');
  await expect(scheme).toHaveText(['BearerAuth']);
  await expect(schemeAdd).toHaveCount(2);
  await schemeAdd.first().click();
  await expect(schemePick).toHaveText(['ApiKeyAuthapiKey']);
  await schemePick.click();
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('BearerAuthandApiKeyAuth');
  await expect(operation).toHaveAttribute('data-open', 'true');
  // The first scheme of the two is taken out: the second then stands on the way's own line of the text.
  await operation.getByRole('button', { name: 'Remove BearerAuth' }).click();
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('ApiKeyAuth');
  await expect(whose).toHaveAttribute('data-whose', 'own');
  // The press under the last way gives the list a way more, and the page's undo key takes it back.
  await operation.getByTestId('spec-card-way-more').getByTestId('spec-visual-scheme-add').click();
  await expect(schemePick).toHaveText(['BearerAuthhttp']);
  await schemePick.click();
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText(['ApiKeyAuth', 'BearerAuth']);
  await expect(way.getByTestId('spec-card-way-or')).toHaveText(['', 'or']);
  await page.keyboard.press(undo);
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText(['ApiKeyAuth']);

  // The scopes asked of a scheme are chips in its way's row, after the word that leads them. A scheme
  // whose type takes none, asked none, has no press for a first: the key's type is said anew, from its
  // own row, as one that takes scopes. It declares none, so the field after the last scope is the plain
  // one and any word typed is written. The last scope taken out leaves the scheme in its way, asking
  // none, and the page's undo key brings the scope back.
  const KEY_SCHEME = 'securityScheme:ApiKeyAuth';
  const keyType = visualRow(KEY_SCHEME)
    .locator('[data-testid="spec-card-field"][data-field="type"]')
    .getByTestId('spec-visual-value');
  const typeMember = (member: string) =>
    page.locator(`[data-testid="spec-visual-value-pick-option"][data-value="${member}"]`);
  const scopes = way.getByTestId('spec-card-way-scopes');
  const scope = scopes.getByTestId('spec-visual-member');
  const scopeAdd = scopes.getByTestId('spec-visual-member-add');
  const scopeField = scopes.getByTestId('spec-visual-member-input');
  await expect(scopes).toHaveText('');
  await expect(scopeAdd).toHaveCount(0);
  await openRow(visualRow(KEY_SCHEME));
  await keyType.click();
  await typeMember('oauth2').click();
  await expect(keyType).toHaveText('oauth2');
  await row(LIST_NOTES).click();
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(scopes).toHaveText('Scopes');
  await expect(scope).toHaveCount(0);
  await scopeAdd.click();
  await expect(scopeField).toBeFocused();
  await scopeField.fill('notes:read');
  await scopeField.press('Enter');
  await expect(scope).toHaveText(['notes:read']);
  await expect(scopeAdd).toBeFocused();
  await scopeAdd.click();
  await scopeField.fill('notes:write');
  await scopeField.press('Enter');
  await expect(scope).toHaveText(['notes:read', 'notes:write']);
  await expect(operation).toHaveAttribute('data-open', 'true');
  await operation.getByRole('button', { name: 'Remove notes:read' }).click();
  await expect(scope).toHaveText(['notes:write']);
  await operation.getByRole('button', { name: 'Remove notes:write' }).click();
  await expect(scope).toHaveCount(0);
  await expect(scopeAdd).toHaveCount(1);
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('ApiKeyAuth');
  await expect(whose).toHaveAttribute('data-whose', 'own');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await page.keyboard.press(undo);
  await expect(scope).toHaveText(['notes:write']);

  // The way goes with its last scheme, and the operation's list with its last way: its ways are the
  // document's again, and the row stays open.
  await operation.getByRole('button', { name: 'Remove ApiKeyAuth' }).click();
  await expect(whose).toHaveAttribute('data-whose', 'document');
  await expect(way.getByTestId('spec-card-way-schemes')).toHaveText('BearerAuth');
  await expect(operation.getByTestId('spec-card-ways-from')).toHaveText('From the document’s Security');
  await expect(scheme).toHaveCount(0);
  await expect(operation).toHaveAttribute('data-open', 'true');
  // The key's type is said again as it was written.
  await openRow(visualRow(KEY_SCHEME));
  await keyType.click();
  await typeMember('apiKey').click();
  await expect(keyType).toHaveText('apiKey');
  await row(LIST_NOTES).click();
  await expect(operation).toHaveAttribute('data-open', 'true');

  // A schema the operation writes itself reads as its JSON first, whole — the schema it names written in the
  // name's place — with its fields behind the pick at its head's end.
  const read = operation.getByTestId('spec-card-back').getByTestId('spec-card-code');
  await expect(read).toBeVisible();
  await expect(read.locator('.view-lines')).toContainText('"array"');
  await expect(read.locator('.view-lines')).toContainText('"properties"');
  await expect(operation.getByTestId('spec-card-back').getByTestId('spec-card-typed')).toHaveText('array');
  // The box's Copy stands in its corner with no pointer over the box, alone there, and copies the whole JSON;
  // Find comes beside it with the pointer.
  await page.mouse.move(0, 0);
  await expect(read.getByTestId('code-editor-corner')).toHaveCSS('opacity', '1');
  await expect(read.getByTestId('code-editor-find')).toBeHidden();
  await read.getByTestId('code-editor-copy').click();
  await expect(read.getByTestId('code-editor-copy')).toHaveAttribute('data-copied', 'true');
  const wholeJson = await copiedText();
  expect(wholeJson).toContain('"properties"');
  expect(JSON.parse(wholeJson)).toMatchObject({ type: 'array' });
  await expect(read.getByTestId('code-editor-find')).toBeVisible();
  // The press leaves the focus on the mark: with the pointer gone the corner is Copy alone again.
  await page.mouse.move(0, 0);
  await expect(read.getByTestId('code-editor-find')).toBeHidden();
  await operation.locator('[data-testid="spec-card-turn"][data-name="Fields"]').first().click();
  await expect(read).toBeHidden();

  // A name in the open card leads to its part: the schema's row opens and the operation's stays open. A
  // reusable part goes by its key, so its row has Rename.
  await operation.locator('[data-testid="spec-card-go"][data-outline-key="schema:Note"]').first().click();
  await expect(visualRow('schema:Note')).toHaveAttribute('data-open', 'true');
  await expect(operation).toHaveAttribute('data-open', 'true');
  await expect(visualRow('schema:Note').getByTestId('spec-visual-row-rename')).toHaveText('Rename');

  // A schema's own row reads as its JSON first too, the pick on a line of its own. Its values are written
  // from its fields: a property its schema does not require is ticked, and the tick follows the text.
  const note = visualRow('schema:Note');
  await expect(note.getByTestId('spec-card-code')).toBeVisible();
  await expect(note.getByTestId('spec-card-code').locator('.view-lines')).toContainText('"required"');
  await note.getByTestId('spec-card-reading').locator('[data-testid="spec-card-turn"][data-name="Fields"]').click();
  await expect(note.getByTestId('spec-card-code')).toBeHidden();
  const required = '[data-testid="spec-visual-mark"][data-keyword="required"]';
  const body = note.locator('[data-testid="spec-card-field"][data-field="body"]').locator(required);
  // A property's tick stands in its fold, as a parameter's does: none is drawn until a fold is pressed.
  await expect(note.locator(required)).toHaveCount(0);
  await unfoldFields(note);
  await expect(note.locator(required)).toHaveCount(5);
  await expect(body).not.toBeChecked();
  await body.check();
  await expect(body).toBeChecked();
  await expect(note).toHaveAttribute('data-open', 'true');

  // What a property can also say stands in the same fold: a format pressed is written under the property,
  // and the fold reads it.
  const title = note.locator('[data-testid="spec-card-field"][data-field="title"]');
  await expect(title.getByTestId('spec-visual-field-add')).toContainText(['format', 'pattern']);
  await title.locator('[data-testid="spec-visual-field-add"][data-field="format"]').click();
  await expect(title).toContainText('date-time');
  await expect(title.locator('[data-testid="spec-visual-field-add"][data-field="format"]')).toHaveCount(0);
  await expect(note).toHaveAttribute('data-open', 'true');

  // The format is of a set the format leaves open: its press is a field over the formats known for a
  // string, a typed text narrows them to the ones that hold it, and Enter writes the one it marks.
  const format = title.getByTestId('spec-visual-value').filter({ hasText: 'date-time' });
  await format.click();
  await expect(visual.getByTestId('spec-visual-value-input')).toHaveValue('date-time');
  await expect(
    page.locator('[data-testid="spec-visual-value-known-option"][data-value="date"]').filter({ visible: true }),
  ).toHaveCount(1);
  await page.keyboard.type('uu');
  await expect(page.getByTestId('spec-visual-value-known-option').filter({ visible: true })).toHaveText(['uuid']);
  await page.keyboard.press('Enter');
  await expect(visual.getByTestId('spec-visual-value-known')).toHaveCount(0);
  await expect(title).toContainText('uuid');
  await expect(title).not.toContainText('date-time');
  await expect(note).toHaveAttribute('data-open', 'true');

  // A property that names a schema keeps the name as the link that leads there, with a press beside it
  // that lists the text's schemas: the one picked is written as the reference, and the page's undo key
  // takes it back from the press.
  const id = note.locator('[data-testid="spec-card-field"][data-field="id"]');
  await expect(id.getByTestId('spec-card-field-type')).toHaveText('NoteId');
  await id.getByTestId('spec-visual-value-names').click();
  await expect(page.getByTestId('spec-visual-value-pick-option')).toHaveText(['NoteId', 'Note', 'NoteInput', 'Error']);
  await page
    .locator('[data-testid="spec-visual-value-pick-option"][data-value="#/components/schemas/NoteInput"]')
    .click();
  await expect(id.getByTestId('spec-card-field-type')).toHaveText('NoteInput');
  await expect(id.locator('[data-testid="spec-card-go"][data-outline-key="schema:NoteInput"]')).toHaveCount(1);
  await expect(note).toHaveAttribute('data-open', 'true');
  await expect(id.getByTestId('spec-visual-value-names')).toBeFocused();
  await page.keyboard.press(undo);
  await expect(id.getByTestId('spec-card-field-type')).toHaveText('NoteId');

  // The content type a body is written under is its heading, and a press where the operation writes the
  // body itself: its field stands over the content types known, and a text typed is written as the
  // body's name, its lines as they were, the row open and the focus back on the press. The page's undo
  // key takes the name back from it.
  const create = visualRow('operation:/notes:post');
  await openRow(create);
  const contentType = create.getByTestId('spec-card-heading').getByTestId('spec-visual-value');
  await expect(contentType).toHaveText(['application/json', 'application/json']);
  await contentType.first().click();
  await expect(visual.getByTestId('spec-visual-value-input')).toHaveValue('application/json');
  await expect(
    page
      .locator('[data-testid="spec-visual-value-known-option"][data-value="multipart/form-data"]')
      .filter({ visible: true }),
  ).toHaveCount(1);
  await page.keyboard.type('application/vnd.api+json');
  await page.keyboard.press('Enter');
  await expect(visual.getByTestId('spec-visual-value-known')).toHaveCount(0);
  await expect(contentType).toHaveText(['application/vnd.api+json', 'application/json']);
  await expect(create).toHaveAttribute('data-open', 'true');
  await expect(contentType.first()).toBeFocused();
  await page.keyboard.press(undo);
  await expect(contentType).toHaveText(['application/json', 'application/json']);

  // Add path at the section's head: the new path's name is a field at its own head, and the name typed is
  // written. The caret stands on the path, so its head ends with what is done with it.
  await head('paths').getByTestId('spec-visual-add').click();
  await expect(nameField).toBeFocused();
  await expect(nameField).toHaveValue('/new-path');
  await nameField.fill('/tags');
  await nameField.press('Enter');
  await expect(stripSection('paths')).toHaveText('Paths / Endpoints3');
  await expect(group('path:/tags').getByTestId('spec-visual-row-method')).toHaveText(['GET']);
  await expect(head('path:/tags').getByTestId('spec-visual-row-delete')).toHaveText('Delete');
  await expect(head('path:/notes').getByTestId('spec-visual-row-delete')).toHaveCount(0);

  // The path's own Add writes an operation under it: its row opens, and the path's head is the focus no longer.
  await head('path:/tags').getByTestId('spec-visual-add').click();
  await expect(group('path:/tags').getByTestId('spec-visual-row-method')).toHaveText(['GET', 'POST']);
  await expect(visualRow('operation:/tags:post')).toHaveAttribute('data-open', 'true');
  await expect(head('path:/tags').getByTestId('spec-visual-row-delete')).toHaveCount(0);

  // The path's name leads to the path; its Delete takes it out with its operations, and the page's undo
  // key brings it back.
  await head('path:/tags').getByTestId('spec-visual-group-press').click();
  await head('path:/tags').getByTestId('spec-visual-row-delete').click();
  await expect(group('path:/tags')).toHaveCount(0);
  await expect(stripSection('paths')).toHaveText('Paths / Endpoints2');
  await page.keyboard.press(undo);
  await expect(group('path:/tags').getByTestId('spec-visual-row-method')).toHaveText(['GET', 'POST']);

  // A tag an operation's row names leads to the tag. Operations list it by its name, so its Delete asks
  // first and names them; taken out, it leaves its section standing, which says it holds none.
  await visualRow('operation:/notes:post').getByTestId('spec-visual-row-relation').getByRole('link').click();
  const tag = visualRow('tag:notes');
  await expect(tag).toHaveAttribute('data-open', 'true');
  await expect(tag.getByTestId('spec-visual-row-rename')).toHaveCount(0);
  await tag.getByTestId('spec-visual-row-delete').click();
  const confirm = page.locator('.ant-popconfirm').filter({ visible: true });
  await expect(confirm).toContainText('GET /notes');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(tag).toHaveCount(0);
  await expect(stripSection('tags')).toHaveText('Tags0');
  await expect(visual.locator('[data-testid="spec-visual-section"][data-section="tags"]')).toHaveText(
    'Tags0Add tagNo tags defined.',
  );
  await page.keyboard.press(undo);
  await expect(tag).toHaveCount(1);
  await expect(visual.getByTestId('spec-visual-empty')).toHaveCount(0);

  // The servers are the head's: a card of their own over what the document says of itself, a tab a
  // server, the one shown read there. No section and no tab of the page lists them.
  const servers = visual.getByTestId('spec-visual-servers');
  const shownServer = servers.getByTestId('spec-visual-server');
  await expect(stripSection('servers')).toHaveCount(0);
  await expect(servers.getByTestId('spec-visual-head-card-heading')).toHaveText('ServersAdd server');
  await expect(servers.getByTestId('spec-visual-server-turn')).toHaveText(['Server 1']);
  await expect(shownServer).toHaveAttribute('data-part-key', 'server:0');
  await expect(shownServer).toContainText('https://api.openheaders.com/v1');
  const card = await servers.boundingBox();
  const info = await visual.getByTestId('spec-visual-head-facts').boundingBox();
  if (card === null || info === null) throw new Error('the head draws no two cards');
  expect(card.y + card.height).toBeLessThanOrEqual(info.y);

  // What the document says of itself folds at its heading, "Info", and opens again.
  const facts = visual.getByTestId('spec-visual-head-facts');
  await expect(facts.getByTestId('spec-visual-head-card-heading')).toHaveText('Info');
  await facts.getByTestId('spec-card-fold').click();
  await expect(facts.getByTestId('spec-card-field').first()).toBeHidden();
  await facts.getByTestId('spec-card-fold').click();
  await expect(facts.getByTestId('spec-card-field').first()).toBeVisible();

  // A server is an item of a list: nothing names it, so it goes at the press. The card stays for the last one
  // taken out: it says the text lists none, and its heading keeps the Add that writes the first.
  await servers.getByTestId('spec-visual-row-delete').click();
  await expect(shownServer).toHaveCount(0);
  await expect(servers).toHaveText('ServersAdd serverNo servers defined.');
  await page.keyboard.press(undo);
  await expect(shownServer).toHaveCount(1);
  await expect(servers.getByTestId('spec-visual-empty')).toHaveCount(0);

  // "Show in code" leads to the part in the text, which holds what the page wrote. The sidebar's row
  // shows the server in the card wherever the undo left the caret.
  await row('servers').click();
  await row('server:0').click();
  await expect(shownServer).toHaveAttribute('data-part-key', 'server:0');
  await servers.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await expect(editor).toHaveCount(1);
  await expect(editor.locator('.view-lines')).toContainText('url: https://api.openheaders.com/v1');
  await expect.poll(() => editorText(page), { timeout: 5_000 }).toContain('summary: List every note');
  await expect(cleanStrip()).toHaveText('No problems found');
});

test('T30 — Visual lists the operations of the paths by the tags they name: the choice stands at the head of Paths / Endpoints, by paths at first; by tags a heading is a tag with how many operations it lists and takes no Add, a row leads with its path and ends with its name; the choice is kept over the text’s face, and a press lists by paths again', async () => {
  await createSpec(/OpenAPI 3\.1/, 'Notes By Tag');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const groupBy = visual.getByTestId('spec-visual-group-by');
  const groups = visual.locator(
    '[data-testid="spec-visual-section"][data-section="paths"] [data-testid="spec-visual-group"]',
  );
  // A group's own line: its name, its count and what its head holds.
  const heads = groups.locator(':scope > [data-part-key]:not([data-testid])');
  const option = (value: string) =>
    groupBy.locator(`[data-testid="spec-visual-value-choice-option"][data-value="${value}"]`);
  const LIST_NOTES = visual.locator('[data-testid="spec-visual-row"][data-part-key="operation:/notes:get"]');

  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(groupBy).toHaveCount(1);
  await expect(groupBy).toHaveAttribute('data-grouping', 'paths');
  await expect(groupBy).toHaveText('Group by:PathsTags');
  await expect(heads).toHaveText(['/notes2Add operation', '/notes/{noteId}2Add operation']);

  // By tags: the starter's four operations all name its one tag.
  await option('tags').click();
  await expect(groupBy).toHaveAttribute('data-grouping', 'tags');
  await expect(groups).toHaveCount(1);
  await expect(groups.first()).toHaveAttribute('data-group', 'paths:tag:notes');
  await expect(heads).toHaveText(['notes4']);
  await expect(groups.getByTestId('spec-visual-add')).toHaveCount(0);
  await expect(groups.getByTestId('spec-visual-row-under')).toHaveText([
    '/notes',
    '/notes',
    '/notes/{noteId}',
    '/notes/{noteId}',
  ]);
  // A name in braces in a path is set quiet beside the path it stands in.
  await expect(groups.getByTestId('spec-card-template-name')).toHaveText(['{noteId}', '{noteId}']);
  await expect(LIST_NOTES.getByTestId('spec-visual-row-press')).toHaveText('GET/notesList notes');
  await expect(LIST_NOTES.getByTestId('spec-visual-row-relation')).toHaveCount(0);

  // A row under a tag opens as any row does, its card under its line.
  await openRow(LIST_NOTES);
  await expect(LIST_NOTES.getByTestId('spec-visual-row-body')).toBeVisible();

  // The choice is kept while the page is left for the text.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(visual).toHaveCount(0);
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(groupBy).toHaveAttribute('data-grouping', 'tags');
  await expect(groups).toHaveCount(1);

  await option('paths').click();
  await expect(groupBy).toHaveAttribute('data-grouping', 'paths');
  await expect(heads).toHaveText(['/notes2Add operation', '/notes/{noteId}2Add operation']);
  await expect(visual.getByTestId('spec-visual-row-under')).toHaveCount(0);
});

// ── T31: a spec says the version its text declares ──────────────────

test('T31 — a spec says the version its text declares: its tab, its sidebar row and its toolbar follow the text’s own first line', async () => {
  const NAME = 'Notes Version';
  await createSpec(/OpenAPI 3\.1/, NAME);
  const markOn = (holder: Locator) => holder.getByTestId('spec-format-tag');
  const row = page.locator('[data-item-id^="spec-"]').filter({ hasText: NAME }).filter({ visible: true }).first();
  const tab = page.locator('.rules-tab.active').filter({ visible: true });
  const format = page.getByTestId('spec-toolbar').filter({ visible: true }).getByTestId('spec-format');

  await expect(format).toHaveText('OpenAPI 3.1');
  await expect(markOn(tab)).toHaveText('OAS3.1');
  await expect(markOn(row)).toHaveText('OAS3.1');

  // The starter's first line is its declaration, `openapi: '3.1.0'`: the caret is set before its closing quote.
  const lines = page.locator('.monaco-editor').filter({ visible: true }).locator('.view-lines');
  const rewriteVersionEnd = async (end: string) => {
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type(end);
  };
  await lines.click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home');
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');

  // A later minor: every place that names the format says it, the row at a hover in full.
  await rewriteVersionEnd('2.0');
  await expect(lines).toContainText("'3.2.0'");
  await expect(format).toHaveText('OpenAPI 3.2');
  await expect(markOn(tab)).toHaveText('OAS3.2');
  await expect(markOn(row)).toHaveText('OAS3.2');
  await expect(markOn(row)).toHaveAttribute('title', 'OpenAPI 3.2');

  // An earlier one, the spec having been made as 3.1.
  await rewriteVersionEnd('0.3');
  await expect(lines).toContainText("'3.0.3'");
  await expect(format).toHaveText('OpenAPI 3.0');
  await expect(markOn(tab)).toHaveText('OAS3.0');
  await expect(markOn(row)).toHaveText('OAS3.0');
});

// ── T32: an OpenAPI 2.0 text is upgraded to 3.1 at the press of its format mark ──

const NOTES_2_0 = [
  "swagger: '2.0'",
  'info:',
  '  title: Notes Upgrade',
  "  version: '1.0'",
  'host: api.openheaders.io',
  'basePath: /v1',
  'schemes:',
  '  - https',
  '# The calls',
  'paths:',
  '  /notes:',
  '    post:',
  '      summary: Write a note',
  '      consumes:',
  '        - application/json',
  '      parameters:',
  '        - name: note',
  '          in: body',
  '          schema:',
  "            $ref: '#/definitions/Note'",
  '      responses:',
  "        '201':",
  '          description: Written',
  'definitions:',
  '  Note:',
  '    type: object',
  '',
].join('\n');

test('T32 — an OpenAPI 2.0 text is upgraded to 3.1 at the press of its format mark, on the text and on the page: what the new text has no place for is said first, Cancel writes nothing, and one step of undo brings the 2.0 text back', async () => {
  const NAME = 'Notes Upgrade';
  await createSpec(/OpenAPI 3\.1/, NAME);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const toolbar = page.getByTestId('spec-toolbar').filter({ visible: true });
  const format = toolbar.getByTestId('spec-format');
  // The editor draws the lines in view: the text's top is brought there before its first line is read.
  const toTop = () => page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home');
  // The tab's own text: the editor that stands under the row, whatever box another window shows.
  const lines = toolbar.locator('..').locator('.monaco-editor .view-lines');
  const tabMark = page.locator('.rules-tab.active').filter({ visible: true }).getByTestId('spec-format-tag');
  const upgradeLine = page
    .locator('.ant-dropdown')
    .filter({ visible: true })
    .getByRole('menuitem', { name: 'Upgrade to OpenAPI 3.1' });
  const confirm = page.locator('.ant-modal-confirm').filter({ visible: true });
  // A click while the confirm still moves in lands on the moving layer.
  const answer = async (name: string) => {
    await expect(page.locator('.ant-modal[class*="zoom-"]')).toHaveCount(0);
    await confirm.getByRole('button', { name }).click();
    await expect(confirm).toHaveCount(0);
  };
  /** The format mark's tag and the heights of the row's two marks. */
  const marks = () =>
    toolbar.evaluate((row) => {
      const mark = (testId: string) => row.querySelector(`[data-testid="${testId}"]`);
      return {
        press: mark('spec-format')?.tagName === 'BUTTON',
        heights: ['spec-format', 'spec-syntax'].map((testId) => mark(testId)?.getBoundingClientRect().height),
      };
    });

  // A text no upgrade is offered for: the mark says the format, at the syntax picker's height, and is no press.
  await expect(format).toHaveText('OpenAPI 3.1');
  const plain = await marks();
  expect(plain.press).toBe(false);
  expect(plain.heights[0]).toBe(plain.heights[1]);

  // The 2.0 text, put in as one paste: the mark is the picker.
  await lines.click();
  await page.keyboard.press(`${mod}+A`);
  await page.evaluate((pasted) => {
    const data = new DataTransfer();
    data.setData('text/plain', pasted);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, NOTES_2_0);
  // The editor takes a paste a moment after it is handed one, and a caret key pressed before then takes it back:
  // the pasted text's last lines stand in view first.
  await expect(lines).toContainText('definitions:');
  await toTop();
  await expect(format).toHaveText('OpenAPI 2.0');
  await expect(tabMark).toHaveText('OAS2.0');
  const picker = await marks();
  expect(picker.press).toBe(true);
  expect(picker.heights[0]).toBe(picker.heights[1]);

  // The press says first what the new text has no place for; Cancel writes nothing.
  await format.click();
  await upgradeLine.click();
  await expect(confirm.getByTestId('spec-upgrade-left').locator('li')).toHaveText([
    'The name of a body: “note” (POST /notes)',
    '1 comment',
  ]);
  await answer('Cancel');
  await expect(format).toHaveText('OpenAPI 2.0');
  await expect(lines).toContainText("swagger: '2.0'");

  // Upgrade writes the whole text as 3.1: every place that names the format follows, and the mark is no press.
  await format.click();
  await upgradeLine.click();
  await answer('Upgrade');
  await expect(format).toHaveText('OpenAPI 3.1');
  await expect(tabMark).toHaveText('OAS3.1');
  await expect(lines).toContainText('openapi: 3.1.0');
  await expect(lines).toContainText('- url: https://api.openheaders.io/v1');
  expect((await marks()).press).toBe(false);

  // One step of undo brings the 2.0 text back, and the picker with it.
  await lines.click();
  await page.keyboard.press(`${mod}+Z`);
  await expect(format).toHaveText('OpenAPI 2.0');
  await toTop();
  await expect(lines).toContainText("swagger: '2.0'");

  // On the page the mark stands in the head, beside the document's version, and asks the same way.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const headMark = visual.getByTestId('spec-visual-format');
  await expect(headMark).toHaveText('OpenAPI 2.0');
  await headMark.click();
  await upgradeLine.click();
  await answer('Upgrade');
  await expect(headMark).toHaveCount(0);
  await expect(tabMark).toHaveText('OAS3.1');
  await expect(visual.getByTestId('spec-visual-servers')).toContainText('https://api.openheaders.io/v1');

  // The page's own undo key brings the 2.0 text back, and the mark into the head.
  await visual.getByTestId('spec-visual-title').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press(`${mod}+Z`);
  await expect(headMark).toHaveText('OpenAPI 2.0');
  await expect(tabMark).toHaveText('OAS2.0');
});

// ── T33: an AsyncAPI 2.x text reads as a page ───────────────────────

const NOTE_TOPICS_2_6 = [
  'asyncapi: 2.6.0',
  'info:',
  '  title: Note Topics Older',
  '  version: 1.0.0',
  'tags:',
  '  - name: notes',
  'servers:',
  '  production:',
  '    url: mqtt.openheaders.io:8883',
  '    protocol: mqtts',
  '    security:',
  '      - userPassword: []',
  'channels:',
  '  notes/{noteId}/events:',
  '    servers:',
  '      - production',
  '    subscribe:',
  '      operationId: onNoteEvent',
  '      message:',
  "        $ref: '#/components/messages/NoteEvent'",
  '  notes/commands:',
  '    publish:',
  '      operationId: sendCreateNote',
  '      summary: Create a note',
  '      message:',
  '        name: createNote',
  '        payload:',
  '          type: object',
  '          properties:',
  '            title:',
  '              type: string',
  'components:',
  '  messages:',
  '    NoteEvent:',
  '      payload:',
  '        type: object',
  '  securitySchemes:',
  '    userPassword:',
  '      type: userPassword',
  '',
].join('\n');

/** A spec of the 2.6 text above, made from a newer starter and written over whole; answers with its text's lines. */
async function createOlderSpec(name: string) {
  await createSpec(/AsyncAPI 3\.0/, name);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const toolbar = page.getByTestId('spec-toolbar').filter({ visible: true });
  // The tab's own text: the editor that stands under the row, whatever box another window shows.
  const lines = toolbar.locator('..').locator('.monaco-editor .view-lines');
  await lines.click();
  await page.keyboard.press(`${mod}+A`);
  await page.evaluate((pasted) => {
    const data = new DataTransfer();
    data.setData('text/plain', pasted);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, NOTE_TOPICS_2_6);
  // The editor takes a paste a moment after it is handed one, and a caret key pressed before then takes it back:
  // the pasted text's last lines stand in view first.
  await expect(lines).toContainText('type: userPassword');
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home');
  await expect(toolbar.getByTestId('spec-format')).toHaveText('AsyncAPI 2.6');
  return lines;
}

test('T33 — Visual reads an AsyncAPI 2.x text as a page: the sections a 3.x text has, a channel named by the address it is written under, an operation’s mark the word the text writes, its channel a name that leads there, the word it is written under a pick of two, its own message; a scheme says what names it by name', async () => {
  await createOlderSpec('Note Topics Older');

  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const rowOf = (key: string) => visual.locator(`[data-testid="spec-visual-row"][data-part-key="${key}"]`);
  await expect(visual.getByTestId('spec-visual-title')).toHaveText('Note Topics Older');
  await expect(visual.getByTestId('spec-visual-none')).toHaveCount(0);
  await expect(visual.getByTestId('spec-visual-strip-section')).toHaveText([
    'Servers1',
    'Channels2',
    'Operations2',
    'Components2',
    'Tags1',
  ]);

  // A server its one URL; a channel the address it is written under, once.
  await expect(rowOf('server:production').getByTestId('spec-visual-row-place')).toHaveText('mqtt.openheaders.io:8883');
  const channel = rowOf('channel:notes/{noteId}/events');
  await expect(channel.getByTestId('spec-visual-row-name')).toHaveText('notes/{noteId}/events');
  await expect(channel.getByTestId('spec-visual-row-place')).toHaveCount(0);

  // An operation's mark is the word the text writes, in the tone of its direction.
  const sends = rowOf('asyncOperation:sendCreateNote');
  const arrives = rowOf('asyncOperation:onNoteEvent');
  await expect(sends.getByTestId('spec-visual-row-action')).toHaveText('publish');
  await expect(sends.getByTestId('spec-visual-row-action')).toHaveAttribute('data-action', 'send');
  await expect(arrives.getByTestId('spec-visual-row-action')).toHaveText('subscribe');
  await expect(arrives.getByTestId('spec-visual-row-action')).toHaveAttribute('data-action', 'receive');
  await expect(sends.getByTestId('spec-visual-row-place')).toHaveText('notes/commands');

  // Open, it names the channel it is written in, says its word beside the other one, and draws its own message.
  await sends.getByTestId('spec-visual-row-press').click();
  await expect(sends).toHaveAttribute('data-open', 'true');
  const body = sends.getByTestId('spec-visual-row-body');
  await expect(body.locator('[data-field="channel"]').getByTestId('spec-card-go')).toHaveText('notes/commands');
  await expect(body.locator('[data-field="action"]')).toHaveCount(0);
  await expect(body.locator('[data-field="direction"]').getByTestId('spec-visual-value-choice-option')).toHaveText([
    'publish',
    'subscribe',
  ]);
  await expect(body.getByTestId('spec-card-heading').filter({ hasText: 'createNote' })).toHaveCount(1);
  await expect(body.getByTestId('spec-visual-names')).toHaveCount(0);
  await expect(sends.getByTestId('spec-visual-row-code')).toHaveCount(1);
  // It goes by the id it says: the first of its fields, a press for another, and no Rename on its line.
  await expect(sends.getByTestId('spec-visual-row-rename')).toHaveCount(0);
  await expect(saidIn(body).first()).toHaveText('Operation IDsendCreateNote');

  // The name leads to the channel's own row.
  await body.locator('[data-field="channel"]').getByTestId('spec-card-go').click();
  await expect(rowOf('channel:notes/commands')).toHaveAttribute('data-open', 'true');

  // A security scheme says the server that names it by name.
  const scheme = rowOf('component:securitySchemes:userPassword');
  await scheme.getByTestId('spec-visual-row-press').click();
  await expect(scheme).toHaveAttribute('data-open', 'true');
  await expect(scheme.getByTestId('spec-visual-row-body').getByTestId('spec-card-go')).toHaveText(['production']);
});

// ── T34: the create menu lists a spec type's versions ───────────────

test('T34 — the create menu lists each spec type’s versions, the newest first, and a row makes a spec of its own version: its toolbar and its sidebar row say it, its row ends with the kind it feeds, and it opens with no problem', async () => {
  await page.getByTestId('sidebar-create-spec').filter({ visible: true }).first().click();
  const menu = page.locator('.ant-dropdown').filter({ visible: true });
  await expect(menu.getByRole('menuitem')).toHaveText([
    'OAS3.2OpenAPI 3.2HTTP',
    'OAS3.1OpenAPI 3.1HTTP',
    'OAS3.0OpenAPI 3.0HTTP',
    'OAS2.0OpenAPI 2.0HTTP',
    'PROTO2023Protobuf Edition 2023gRPC',
    'PROTO3Protobuf 3gRPC',
    'PROTO2Protobuf 2gRPC',
    'ASYNC3.1AsyncAPI 3.1WS',
    'ASYNC3.1AsyncAPI 3.1MQTT',
    'ASYNC3.0AsyncAPI 3.0WS',
    'ASYNC3.0AsyncAPI 3.0MQTT',
    'ASYNC2.6AsyncAPI 2.6WS',
    'ASYNC2.6AsyncAPI 2.6MQTT',
    'GQLGraphQLGQL',
  ]);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);

  const format = page.getByTestId('spec-toolbar').filter({ visible: true }).getByTestId('spec-format');
  const rowOf = (name: string) =>
    page.locator('[data-item-id^="spec-"]').filter({ hasText: name }).filter({ visible: true }).first();
  // A row the menu did not hold before: each makes a spec that reads, and says its own version.
  const made: [menuRow: RegExp, name: string, label: string, mark: string, kind: string][] = [
    [/OpenAPI 3\.2/, 'Notes Newest', 'OpenAPI 3.2', 'OAS3.2', 'HTTP'],
    [/OpenAPI 3\.0/, 'Notes Earlier', 'OpenAPI 3.0', 'OAS3.0', 'HTTP'],
    [/OpenAPI 2\.0/, 'Notes Oldest', 'OpenAPI 2.0', 'OAS2.0', 'HTTP'],
    [/Protobuf Edition 2023/, 'Notes Calls Newest', 'Protobuf Edition 2023', 'PROTO2023', 'gRPC'],
    [/Protobuf 2/, 'Notes Calls Older', 'Protobuf 2', 'PROTO2', 'gRPC'],
    [/AsyncAPI 3\.1\s*WS/, 'Note Events Newest', 'AsyncAPI 3.1', 'ASYNC3.1', 'WS'],
    [/AsyncAPI 3\.1\s*MQTT/, 'Note Topics Newest', 'AsyncAPI 3.1', 'ASYNC3.1', 'MQTT'],
    [/AsyncAPI 2\.6\s*WS/, 'Note Events Older', 'AsyncAPI 2.6', 'ASYNC2.6', 'WS'],
    [/AsyncAPI 2\.6\s*MQTT/, 'Note Topics Older', 'AsyncAPI 2.6', 'ASYNC2.6', 'MQTT'],
  ];
  for (const [menuRow, name, label, mark, kind] of made) {
    const { feeds } = await createSpec(menuRow, name);
    await expect(format).toHaveText(label);
    await expect(rowOf(name).getByTestId('spec-format-tag')).toHaveText(mark);
    await expect(feeds).toHaveText(kind);
  }
});

// ── T35: the page of an AsyncAPI 2.x text takes a part, a field and a Delete ──

test('T35 — Visual gives an AsyncAPI 2.x text its parts its own way: each head says its Add; Add operation writes one into the last channel with room for it, under the word that channel lacks, its row open with its name a field, and the name typed is the id the text says; a channel lists the operation it has room for among what it can also say, and a press writes it there; with every channel full Operations has no Add; an operation is taken out at its own row', async () => {
  const NAME = 'Note Topics Adds';
  await createSpec(/AsyncAPI 2\.6\s*MQTT/, NAME);
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const headAdd = (outlineKey: string) =>
    visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid]) [data-testid="spec-visual-add"]`);
  const nameField = visual.getByTestId('spec-visual-row-name-input');
  const stripSection = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-strip-section"][data-section="${outlineKey}"]`);
  const mark = (outlineKey: string) => visualRow(outlineKey).getByTestId('spec-visual-row-action');

  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-add')).toHaveText([
    'Add server',
    'Add channel',
    'Add operation',
    'Add schema',
    'Add message',
    // The kinds a 2.x text keeps a section for and holds none of, and no kind a later form brought.
    'Add security scheme',
    'Add server',
    'Add server variable',
    'Add channel',
    'Add parameter',
    'Add correlation ID',
    'Add operation trait',
    'Add message trait',
    'Add server binding',
    'Add channel binding',
    'Add operation binding',
    'Add message binding',
    'Add tag',
  ]);
  await expect(stripSection('operations')).toHaveText('Operations3');

  // The starter's last channel, notes/presence, writes `publish`: the operation is its `subscribe`.
  await headAdd('operations').click();
  const written = visualRow('asyncOperation:newOperation');
  await expect(written).toHaveAttribute('data-open', 'true');
  await expect(written).toHaveAttribute('data-fresh', 'true');
  await expect(nameField).toHaveValue('newOperation');
  await expect(nameField).toBeFocused();
  await expect(mark('asyncOperation:newOperation')).toHaveText('subscribe');
  await expect(written.getByTestId('spec-visual-row-place')).toHaveText('notes/presence');
  await expect(stripSection('operations')).toHaveText('Operations4');

  // The name typed is the id the operation says; its word stays.
  await page.keyboard.insertText('onPresence');
  await page.keyboard.press('Enter');
  await expect(visualRow('asyncOperation:onPresence')).toHaveAttribute('data-open', 'true');
  await expect(visualRow('asyncOperation:newOperation')).toHaveCount(0);
  await expect(mark('asyncOperation:onPresence')).toHaveText('subscribe');
  await expect(nameField).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');

  // A channel lists the operation it has room for among what it can also say.
  const commands = visualRow('channel:notes/commands');
  await openRow(commands);
  await commands.getByTestId('spec-visual-fields-press').click();
  await expect(commands.getByTestId('spec-visual-field-add')).toHaveText(['subscribe']);
  await commands.locator('[data-testid="spec-visual-field-add"][data-field="subscribe"]').click();
  await expect(stripSection('operations')).toHaveText('Operations5');
  await expect(mark('asyncOperation:newOperation')).toHaveText('subscribe');
  await expect(visualRow('asyncOperation:newOperation').getByTestId('spec-visual-row-place')).toHaveText(
    'notes/commands',
  );
  await expect(commands.locator('[data-testid="spec-visual-field-add"][data-field="subscribe"]')).toHaveCount(0);

  // One channel is left with room: the Add fills it, and Operations then says none.
  await headAdd('operations').click();
  await expect(visualRow('asyncOperation:newOperation2')).toHaveAttribute('data-open', 'true');
  await expect(mark('asyncOperation:newOperation2')).toHaveText('publish');
  await expect(visualRow('asyncOperation:newOperation2').getByTestId('spec-visual-row-place')).toHaveText(
    'notes/events',
  );
  await page.keyboard.press('Enter');
  await expect(stripSection('operations')).toHaveText('Operations6');
  await expect(headAdd('operations')).toHaveCount(0);
  await expect(headAdd('channels')).toHaveCount(1);

  // An operation is taken out at its own row, and its channel has room again.
  await visualRow('asyncOperation:newOperation2').getByTestId('spec-visual-row-delete').click();
  await expect(visualRow('asyncOperation:newOperation2')).toHaveCount(0);
  await expect(stripSection('operations')).toHaveText('Operations5');
  await expect(headAdd('operations')).toHaveCount(1);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The text says what the page wrote, the 2.x way.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(page.getByTestId('spec-toolbar').filter({ visible: true }).getByTestId('spec-format')).toHaveText(
    'AsyncAPI 2.6',
  );
});

// ── T36: the page of an AsyncAPI 2.x text writes a value in place ───

test('T36 — Visual writes into an AsyncAPI 2.x text its own way: a way to sign in is taken out and given back by its scheme’s name; a server named anew is followed by the channel that lists it by name; a channel’s servers are a box of their names; an operation is written under the other word', async () => {
  const lines = await createOlderSpec('Note Topics Values');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const rowOf = (key: string) => visual.locator(`[data-testid="spec-visual-row"][data-part-key="${key}"]`);
  /** A part of an open row that stands folded, opened by its heading. */
  const unfold = async (row: Locator, heading: string) => {
    const fold = row.locator(`[data-testid="spec-card-fold"][aria-label="${heading}"]`);
    if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
  };

  // A server's one way: its scheme is taken out, and the list then takes its first way with nothing before it.
  const server = rowOf('server:production');
  await openRow(server);
  await unfold(server, 'Authorization');
  await expect(server.getByTestId('spec-visual-scheme')).toHaveText(['userPassword']);
  await server.getByRole('button', { name: 'Remove userPassword' }).click();
  await expect(server.getByTestId('spec-visual-scheme')).toHaveCount(0);
  const first = server.getByTestId('spec-card-way-first');
  await first.getByTestId('spec-visual-scheme-add').click();
  await page.getByTestId('spec-visual-value-pick-option').filter({ hasText: 'userPassword' }).click();
  await expect(server.getByTestId('spec-visual-scheme')).toHaveText(['userPassword']);

  // The server named anew: the channel that lists it by its name lists it by the new one.
  await server.getByTestId('spec-card-field').first().getByTestId('spec-visual-value').click();
  await expect(visual.getByTestId('spec-visual-value-input')).toBeFocused();
  await page.keyboard.insertText('live');
  await page.keyboard.press('Enter');
  await expect(rowOf('server:live')).toHaveCount(1);
  await expect(rowOf('server:production')).toHaveCount(0);
  const channel = rowOf('channel:notes/{noteId}/events');
  await openRow(channel);
  const chip = channel.locator('[data-testid="spec-visual-names-part"][data-value="live"]');
  await expect(chip).toHaveCount(1);

  // The chip's press takes the server out of the list, and the box's own press gives it back.
  await chip.getByRole('button').click();
  await expect(chip).toHaveCount(0);
  await channel.getByTestId('spec-visual-names-add').click();
  await page.locator('[data-testid="spec-visual-value-pick-option"][data-value="live"]').click();
  await expect(chip).toHaveCount(1);

  // An operation is written under the other word while its channel writes none there: its mark says it.
  const operation = rowOf('asyncOperation:sendCreateNote');
  await openRow(operation);
  await operation
    .locator('[data-field="direction"]')
    .locator('[data-testid="spec-visual-value-choice-option"][data-value="subscribe"]')
    .click();
  await expect(operation.getByTestId('spec-visual-row-action')).toHaveText('subscribe');
  await expect(operation.getByTestId('spec-visual-row-action')).toHaveAttribute('data-action', 'receive');

  // The text says what the page wrote, the 2.x way. The editor draws the lines about the caret, which stands in the
  // operation: the channel above it lists the server by its new name, and the operation is written under the other word.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await expect(lines).toContainText('- live');
  await expect(lines).toContainText('subscribe: operationId: sendCreateNote');
});

// ── T37: the schema a message of an AsyncAPI 2.x operation writes ────

test('T37 — Visual writes the schema of the message an AsyncAPI 2.x operation is of as it writes a reusable one: a property’s type is a pick of the seven types, its fold ticks it required and takes a keyword more, and the values it then allows are chips', async () => {
  await createOlderSpec('Note Topics Schemas');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const operation = visual.locator('[data-testid="spec-visual-row"][data-part-key="asyncOperation:sendCreateNote"]');
  await openRow(operation);
  await unfoldParts(operation);
  // The property of the message's schema: a title the message itself does not say yet goes by the same keyword.
  const title = operation.locator('[data-testid="spec-card-field"][data-field="title"]:not([data-lacked])');
  await expect(lineCells(title)).toHaveText(['title', 'string']);

  // The type is one of a set: a press opens the set's list, and the member pressed is written.
  await title.getByTestId('spec-card-field-type').getByTestId('spec-visual-value').click();
  await expect(page.getByTestId('spec-visual-value-pick-option')).toHaveText([
    'array',
    'boolean',
    'integer',
    'null',
    'number',
    'object',
    'string',
  ]);
  await page.locator('[data-testid="spec-visual-value-pick-option"][data-value="integer"]').click();
  await expect(lineCells(title)).toHaveText(['title', 'integer']);

  // The property's fold: a tick writes its name into the list its schema requires by, which the text wrote none of.
  await unfoldFields(operation);
  const tick = title.getByTestId('spec-visual-mark');
  await expect(tick).not.toBeChecked();
  await tick.click();
  await expect(tick).toBeChecked();
  await expect(lineCells(title)).toHaveText(['title', 'integer', 'Required']);

  // A keyword more, of the ones an integer takes: the values it allows, each a chip from then on.
  await title.locator('[data-testid="spec-visual-field-add"][data-field="enum"]').click();
  await expect(title.getByTestId('spec-visual-member')).toHaveText(['0']);
  await expect(title.locator('[data-testid="spec-visual-field-add"][data-field="enum"]')).toHaveCount(0);

  // The text says each where a 2.x text writes a message: under the operation its channel writes.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await page.getByTestId('spec-copy').filter({ visible: true }).click();
  const text = await copiedText();
  expect(text).toContain('    publish:\n      operationId: sendCreateNote\n');
  expect(text).toContain('            title:\n              type: integer\n              enum:\n                - 0\n');
  expect(text).toContain('          required:\n            - title\n');
});

// ── T38: the tags an AsyncAPI text lists as its own ─────────────────

test('T38 — Visual lists the tags an AsyncAPI text says as its own in a section after Components: a row a tag, with what it is for and how many parts say it; Add tag writes one into the text’s own list, its row open; a part that says the tag is counted on its row and named on its card, and leads there from its own; Delete asks first where a part says it, and takes its item out', async () => {
  await createSpec(/AsyncAPI 3\.0/, 'Note Tags');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const headAdd = (outlineKey: string) =>
    visual.locator(`[data-part-key="${outlineKey}"]:not([data-testid]) [data-testid="spec-visual-add"]`);
  const stripSection = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-strip-section"][data-section="${outlineKey}"]`);
  /** The whole text, as the Code face's own Copy hands it to the platform. */
  const textNow = async () => {
    await page.getByTestId('spec-copy').filter({ visible: true }).click();
    return copiedText();
  };
  const SERVER = 'server:production';
  const NOTES = 'tag:notes';
  const NEW = 'tag:newTag';

  // The section stands last, its tab with it; the head lists no tag. A row says its tag's name, the first
  // line of what it is for, and how many parts say it.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-section').last()).toHaveAttribute('data-section', 'tags');
  await expect(stripSection('tags')).toHaveText('Tags1');
  await expect(visual.getByTestId('spec-visual-head-facts').locator('[data-field="tags"]')).toHaveCount(0);
  await expect(visualRow(NOTES).getByTestId('spec-visual-row-name')).toHaveText('notes');
  await expect(visualRow(NOTES).getByTestId('spec-visual-row-summary')).toHaveText('Notes and their changes');
  await expect(visualRow(NOTES).getByTestId('spec-visual-row-uses')).toHaveText('0 uses');

  // A server takes a tag of its own in the section it has for them: a name the document lists no tag by yet.
  const server = visualRow(SERVER);
  await openRow(server);
  await firstOf(server, 'tags').click();
  const said = server.getByTestId('spec-card-link').filter({ hasText: 'newTag' });
  await expect(said).toHaveCount(1);
  await expect(said.getByTestId('spec-card-go')).toHaveCount(0);

  // Add tag at the section's head writes the document's own: its row is the open one, and counts the server.
  await headAdd('tags').click();
  const written = visualRow(NEW);
  await expect(written).toHaveAttribute('data-open', 'true');
  await expect(written).toHaveAttribute('data-fresh', 'true');
  await expect(stripSection('tags')).toHaveText('Tags2');
  await expect(written.getByTestId('spec-visual-row-uses')).toHaveText('1 use');
  await expect(written.getByTestId('spec-visual-row-rename')).toHaveCount(0);
  await expect(written.getByTestId('spec-card-link')).toHaveText(['productionservers']);
  // The server's own tag leads to the tag the document now lists by its name.
  await expect(said.getByTestId('spec-card-go')).toHaveAttribute('data-outline-key', NEW);
  await expect(cleanStrip()).toHaveText('No problems found');

  // The text holds the tag as the last item of its own list, beside its info's facts.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  expect(await textNow()).toContain(
    '    - name: notes\n      description: Notes and their changes\n    - name: newTag\n      description: Tag description\n',
  );

  // Delete asks first where a part says the tag, and names it; the item goes, and the server's own stays.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await openRow(written);
  await written.getByTestId('spec-visual-row-delete').click();
  const confirm = page.locator('.ant-popconfirm').filter({ visible: true });
  await expect(confirm).toContainText('production');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(written).toHaveCount(0);
  await expect(stripSection('tags')).toHaveText('Tags1');
  await openRow(server);
  await expect(said).toHaveCount(1);
  await expect(said.getByTestId('spec-card-go')).toHaveCount(0);
  await expect(cleanStrip()).toHaveText('No problems found');
});

// ── T39: a message written in place, and a parameter a channel names ─

test('T39 — Visual says a message an AsyncAPI operation writes itself whole under its name: what it does not say yet stands where it would, with no line of its own — a content type typed among its facts is a value over the known ones and the mark on the message’s folded line, in its channel’s row too; a parameter the channel names is laid open under its line, each thing it and its schema can say a label and its press, and the values it then allows are chips', async () => {
  await createOlderSpec('Note Topics Messages');
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const rowOf = (key: string) => visual.locator(`[data-testid="spec-visual-row"][data-part-key="${key}"]`);
  // A field the part says: one it does not say yet may go by the same keyword, and is none of these.
  const field = (row: Locator, name: string) =>
    row.locator(`[data-testid="spec-card-field"][data-field="${name}"]:not([data-lacked])`);
  /** What an entry laid open does not say yet: each a field under its line, and one of them by its keyword. */
  const lacked = (entry: Locator) =>
    entry.getByTestId('spec-card-field-laid').locator('[data-testid="spec-card-field"][data-lacked="true"]');
  const lackedKeywords = (entry: Locator) =>
    lacked(entry).evaluateAll((fields) => fields.map((el) => el.getAttribute('data-field')));
  const lack = (entry: Locator, keyword: string) =>
    entry
      .getByTestId('spec-card-field-laid')
      .locator(`[data-testid="spec-card-field"][data-lacked="true"][data-field="${keyword}"]`);
  const messageHead = (row: Locator) => row.getByTestId('spec-card-heading').filter({ hasText: 'createNote' });

  // As the row opens its parts stand folded: the message's line says its name, and no content type yet.
  const operation = rowOf('asyncOperation:sendCreateNote');
  await openRow(operation);
  await expect(messageHead(operation)).toHaveText('createNote');
  await unfoldParts(operation);
  await expect(field(operation, 'name')).toContainText('createNote');
  await expect(lineCells(field(operation, 'title'))).toHaveText(['title', 'string']);

  // The message has no line for what it can also say: its content type is words among its facts, and the
  // text typed there is written as the message's last lines.
  await expect(operation.getByTestId('spec-visual-field-more-press')).toHaveCount(0);
  await promptOf(operation, 'contentType').click();
  const prompt = visual.getByTestId('spec-visual-prompt-input');
  await expect(prompt).toBeFocused();
  await prompt.fill('application/json');
  await prompt.press('Enter');
  const typed = field(operation, 'contentType').getByTestId('spec-visual-value');
  await expect(typed).toHaveText('application/json');
  await expect(promptOf(operation, 'contentType')).toHaveCount(0);
  await expect(messageHead(operation)).toHaveText('createNoteapplication/json');

  // The value opens as a field: a text typed for it is written, and is the mark on the message's line.
  await typed.click();
  const input = visual.getByTestId('spec-visual-value-input');
  await input.fill('application/cloudevents+json');
  await input.press('Enter');
  await expect(typed).toHaveText('application/cloudevents+json');
  await expect(messageHead(operation)).toHaveText('createNoteapplication/cloudevents+json');
  await expect(cleanStrip()).toHaveText('No problems found');

  // What a message says by lines of its own has a heading that is always there, folded while it holds
  // nothing: its press writes the first.
  const headers = operation.locator('section[data-lacks="headers"]');
  await expect(headers.getByTestId('spec-card-heading')).toHaveText('Headers');
  await expect(headers.getByTestId('spec-visual-first')).toHaveText('Add headers');

  // The channel's row says the same message, its mark on the folded line.
  const channel = rowOf('channel:notes/commands');
  await openRow(channel);
  await expect(messageHead(channel)).toHaveText('createNoteapplication/cloudevents+json');

  // A parameter the channel names, written in the section it has for them: it is laid open under its line,
  // with no fold to press — what it lacks, and once it says a schema, what that schema can say too.
  await firstOf(channel, 'parameters').click();
  await unfoldParts(channel);
  const parameter = field(channel, 'newParameter');
  await expect(parameter.getByTestId('spec-card-field-fold')).toHaveCount(0);
  await expect.poll(() => lackedKeywords(parameter)).toEqual(['schema', 'location']);
  await expect(lack(parameter, 'location').getByTestId('spec-visual-prompt')).toHaveText('Add location');
  await lack(parameter, 'schema').getByTestId('spec-visual-first').click();
  await expect(lineCells(parameter)).toHaveText(['newParameter', 'string']);
  await expect
    .poll(() => lackedKeywords(parameter))
    .toEqual([
      'location',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'maxLength',
      'pattern',
      'examples',
      'deprecated',
    ]);
  await lack(parameter, 'enum').getByTestId('spec-visual-first').click();
  await expect(parameter.getByTestId('spec-visual-member')).toHaveText(['value']);
  await expect(lack(parameter, 'enum')).toHaveCount(0);

  // The text says each where a 2.x text writes it: the content type as the message's last line, the values under
  // the parameter's schema.
  await page.getByTestId('spec-face-code').filter({ visible: true }).click();
  await page.getByTestId('spec-copy').filter({ visible: true }).click();
  const text = await copiedText();
  expect(text).toContain('              type: string\n        contentType: application/cloudevents+json\n');
  expect(text).toContain(
    '      newParameter:\n        description: Parameter description\n        schema:\n          type: string\n          enum:\n            - value\n',
  );
});

// ── T40: what a part does not say yet, typed in place ───────────────

test('T40 — Visual stands in an open server’s, channel’s and operation’s row what the part does not say yet — a section that is always there for its variables, sign-in, tags, docs and bindings, with the press that writes its first, and where a plain value would stand the words that say what a press adds: the press makes an empty field, Enter writes the field saying the text typed and the row reads it as a value, the page holding the focus; Escape writes nothing; the page’s undo and redo keys take the field back and write it again; a text YAML would read as something else is written as a string; a field left for another control writes; a description is typed where one would stand; the row has no fold at its foot, and Spec Preview draws none of it', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await createSpec(/AsyncAPI 3\.0/, 'Note Prompts');
  const visual = page.getByTestId('spec-visual').filter({ visible: true });
  const visualRow = (outlineKey: string) =>
    visual.locator(`[data-testid="spec-visual-row"][data-part-key="${outlineKey}"]`);
  const server = visualRow('server:production');
  const prompts = server.getByTestId('spec-visual-prompt');
  const typed = visual.getByTestId('spec-visual-prompt-input');
  const valueIn = (row: Locator, keyword: string) =>
    row.locator(`[data-testid="spec-card-field"][data-field="${keyword}"]`).getByTestId('spec-visual-value');

  // No row is open, so the page holds no such words; the open server has them for what it does not say, each
  // after its label and in the order the format lists them. It says a description: there are none for that.
  await page.getByTestId('spec-face-visual').filter({ visible: true }).click();
  await expect(visual.getByTestId('spec-visual-row').first()).toBeVisible();
  await expect(visual.getByTestId('spec-visual-prompt')).toHaveCount(0);
  await openRow(server);
  await expect(prompts).toHaveText(['Add protocol version', 'Add path', 'Add title', 'Add summary']);
  await expect(server.getByTestId('spec-card-field')).toHaveText([
    'Nameproduction',
    'Hostws.openheaders.com',
    'Protocolwss',
    'Protocol versionAdd protocol version',
    'PathAdd path',
    'TitleAdd title',
    'SummaryAdd summary',
  ]);
  // What it does not say yet by lines of its own has a section each, there though it holds nothing, folded, with
  // no number; nothing is left for a fold at the row's foot.
  const lacked = server.locator('section[data-lacks]');
  await expect(lacked.getByTestId('spec-card-heading')).toHaveText([
    'Variables',
    'Authorization',
    'Tags',
    'External Docs',
    'Bindings',
  ]);
  await expect(lacked.getByTestId('spec-card-count')).toHaveCount(0);
  await expect(server.getByTestId('spec-visual-fields')).toHaveCount(0);

  // Open, such a section is the one press that writes its first, in words. The section then reads what the server
  // says, open as it stood and with how many it holds; the page holds the focus, and one undo takes it back.
  const tags = server.locator('section[data-lacks="tags"]');
  await tags.getByTestId('spec-card-fold').click();
  await expect(tags.getByTestId('spec-visual-first')).toHaveText('Add tags');
  await tags.getByTestId('spec-visual-first').click();
  const tagged = server.locator('section.oh-spec-card-headed').filter({ hasText: 'newTag' });
  await expect(tagged).toHaveAttribute('data-folded', 'false');
  await expect(tagged.getByTestId('spec-card-heading')).toHaveText('Tags1');
  await expect(tagged.getByTestId('spec-card-link')).toHaveText(['newTag']);
  await expect(lacked).toHaveCount(4);
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');
  await page.keyboard.press(`${mod}+Z`);
  await expect(lacked).toHaveCount(5);
  await expect(server.getByTestId('spec-card-link').filter({ hasText: 'newTag' })).toHaveCount(0);
  await expect(server).toHaveAttribute('data-open', 'true');

  // A press makes an empty field that holds the focus; Escape writes nothing and the words stand again.
  await promptOf(server, 'title').click();
  await expect(typed).toBeFocused();
  await expect(typed).toHaveValue('');
  await page.keyboard.type('Never written');
  await page.keyboard.press('Escape');
  await expect(typed).toHaveCount(0);
  await expect(promptOf(server, 'title')).toBeFocused();
  await expect(prompts).toHaveCount(4);

  // Enter writes the field saying the text typed: the row reads it as a value in the words' place, stays open,
  // and the page holds the focus the field had.
  await promptOf(server, 'title').click();
  await page.keyboard.type('Public broker');
  await page.keyboard.press('Enter');
  await expect(typed).toHaveCount(0);
  await expect(valueIn(server, 'title')).toHaveText('Public broker');
  await expect(promptOf(server, 'title')).toHaveCount(0);
  await expect(prompts).toHaveCount(3);
  await expect(server).toHaveAttribute('data-open', 'true');
  await expect(visual).toBeFocused();
  await expect(cleanStrip()).toHaveText('No problems found');

  // The page's undo key takes the field back: the words stand again. Redo writes it again.
  await page.keyboard.press(`${mod}+Z`);
  await expect(promptOf(server, 'title')).toHaveText('Add title');
  await expect(valueIn(server, 'title')).toHaveCount(0);
  await page.keyboard.press(`${mod}+Shift+Z`);
  await expect(valueIn(server, 'title')).toHaveText('Public broker');
  await expect(server).toHaveAttribute('data-open', 'true');

  // A text YAML would read as something else is written as a string, and read back as typed.
  await promptOf(server, 'summary').click();
  await page.keyboard.type('yes: no');
  await page.keyboard.press('Enter');
  await expect(valueIn(server, 'summary')).toHaveText('yes: no');
  await expect(cleanStrip()).toHaveText('No problems found');

  // A field left for another control writes what was typed, and the focus stays where it went.
  await promptOf(server, 'protocolVersion').click();
  await page.keyboard.type('13');
  await visual.getByTestId('spec-visual-head').getByText('Live changes to notes, over WebSocket').click();
  await expect(typed).toHaveCount(0);
  await expect(valueIn(server, 'protocolVersion')).toHaveText('13');
  await expect(valueIn(server, 'protocolVersion')).not.toBeFocused();
  await expect(prompts).toHaveText(['Add path']);

  // A channel that says no description has the words where one would stand, at its body's top; what is typed
  // there is written as its description.
  const presence = visualRow('channel:presence');
  await openRow(presence);
  const describes = presence.getByTestId('spec-card-describes');
  await expect(describes).toHaveText('Add description');
  await expect(presence.getByTestId('spec-visual-row-body').locator('> *').first()).toHaveAttribute(
    'data-testid',
    'spec-card-describes',
  );
  await describes.getByTestId('spec-visual-prompt').click();
  await page.keyboard.type('Who is online.');
  await page.keyboard.press('Enter');
  await expect(describes).toHaveCount(0);
  await expect(presence.getByTestId('spec-card-description')).toContainText('Who is online.');
  await expect(cleanStrip()).toHaveText('No problems found');

  // An operation has them too, and its direction, which is one of two, stays a set that stands whole.
  const operation = visualRow('asyncOperation:sendPing');
  await openRow(operation);
  await expect(operation.getByTestId('spec-visual-prompt')).toHaveText(['Add title']);
  await expect(operation.locator('[data-field="action"]').getByTestId('spec-visual-value-choice-option')).toHaveText([
    'send',
    'receive',
  ]);

  // Spec Preview reads the same server and draws no such words: the window changes nothing.
  await leadCaretTo(server);
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview.getByTestId('spec-card').getByTestId('spec-card-title')).toHaveText('production');
  await expect(preview.getByTestId('spec-visual-prompt')).toHaveCount(0);
  await expect(preview.locator('[data-lacked]')).toHaveCount(0);

  // The text's own face holds each field in the part's own lines, quoted where YAML needs it.
  await server.getByTestId('spec-visual-row-code').click();
  await expect(visual).toHaveCount(0);
  await page.getByTestId('spec-copy').filter({ visible: true }).click();
  const text = await copiedText();
  expect(text).toContain(
    "    description: Public event stream\n    title: Public broker\n    summary: 'yes: no'\n    protocolVersion: '13'\n",
  );
  expect(text).toContain('  presence:\n    address: /notes/presence\n');
  expect(text).toContain('    description: Who is online.\n');
  expect(text).not.toContain('Never written');
});
