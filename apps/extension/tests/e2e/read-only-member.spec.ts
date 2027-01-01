/**
 * A member who may only read a team's workspace, in the workbench.
 *
 * A tab's draft is the person's own: they may change it, and only Save
 * needs the server's word. Who may not update gets no Save and one line
 * under the editor's header; made an owner while the tab is open, they
 * get Save and the line goes — the draft kept all along.
 *
 * Around the tab they get no control that writes: a sidebar whose one
 * "+" is API Requests' (a request's draft is everyone's to keep), a
 * row's menu that only exports, keys and a drag that do nothing, a tab
 * strip "+" with the request kinds and no rule, an unpublished rule's tab that
 * closes as a saved rule's does, a collection's Overview with no Add
 * Rule, and an environment list and a Variables window that make no
 * environment. Made an owner, the controls come back with no reload.
 *
 * Inside an open tab, nothing writes at once either: a rule's Enabled
 * switch stays, greyed; its menu has no Save as User Template; the
 * breadcrumb's name is plain text; a collection's header has no Pause.
 * Made a reader again with the collection paused, the button goes at
 * once and the Overview still says paused.
 *
 * A request's tab holds the same: its menu has no Convert to GraphQL
 * request, and Create workflow attaches to an existing workflow alone.
 * An owner makes a GraphQL and a gRPC request, each list of theirs
 * holding its import; a reader again, the imports are gone and what
 * stood beside them stays.
 *
 * A request they send answers, and its response's menu has no Save
 * Response. An owner saves that response as an example; a reader again,
 * the entry is gone, the response is still shown and the example stays
 * listed.
 *
 * A request under OAuth 2.0 keeps its form and its Discover, with no
 * Get new access token at the form's end: a token got is kept in the
 * workspace. An owner has the button; a reader again, it is gone.
 *
 * A request's place button lists this browser and the desktop app, and
 * no server: a server opens no send for who may not run a request. An
 * owner's lists the team's server; a reader again, its row is gone.
 *
 * Three pages more: the Live Variables page's row has no Delete and no
 * Refresh — a run of its workflow — and keeps its Edit, and the
 * workflow's own tab has no Run; an owner makes a package and a spec
 * with a generated collection; a reader again, the package has no
 * Delete and the spec's Collections list keeps its collection and its
 * mark with no Update and no Generate Collection. An Update or a
 * Generate window open when the role is taken closes. Neither page
 * offers its own New to who may not make the thing: no New live
 * variable, no New in the Package Library — an owner has both.
 *
 * The card on a `{{reference}}` writes only where the variable's place
 * is held: a reader finds the workspace's value greyed with no Save, and
 * for a new variable — from an undefined name's card or from "Set as
 * variable" — the Vault alone. An owner types over the workspace's value
 * and an environment's and saves each, is offered every place, and
 * overrides a live variable's value by hand; a reader again, both values
 * are greyed as the owner left them and the override is shown masked,
 * with nothing to clear.
 *
 * A script's draft is the person's own too. Over a selection its editor's
 * menu sets a variable for everyone, and saves to the Package Library
 * only for who may make or change a package: a reader finds no such
 * entry, an owner makes a package from the selection and appends to it,
 * and a reader again finds the entry gone.
 *
 * A form-data body's file row writes to the workspace by two controls,
 * an upload and a listed file's bin. With no file listed a reader's
 * "Select files" is greyed; an owner uploads two files and bins one; a
 * reader again finds the list with no upload and no bin, and still picks
 * the kept file into the draft and takes it out.
 *
 * Around the workspace itself, the same: the empty editor and the top
 * bar's workspace list offer no import, Settings' Workspace Certificates
 * has no Add, and in the Workspace Manager the team's row has no grip, no
 * colour to pick, no Rename and no Delete beside their own browser's row,
 * which keeps them all — Duplicate stays, its copy made where they may
 * make a workspace. Settings' Files keeps its list and "Export manifest"
 * with no upload and no "Clear all" around them. An owner has each,
 * uploads a file there, and has a name to edit and a bin on a listed
 * file; a reader again finds the files with their Download, a plain
 * name and no bin, and the two rows gone.
 *
 * The popup and the side panel, each opened as a page, show the active
 * workspace by the same rule. Their home is launch points alone — it
 * writes nothing — so what a reader loses there is each way to make a
 * new thing: no New rule, no Add request, no plus beside Workflows and
 * a workspace list with no Import. Every way in stays, and the Active
 * switch, a setting of this device. An owner has each, and New rule
 * opens its palette; a reader again finds them gone. The onboarding
 * page, opened as a tab, holds the same: no create beside Next and no
 * invitation to migrate, and the way to the workspace stays.
 *
 * The DevTools panel, opened as a page on a tab the debugger is attached
 * to, shows the active workspace too, and what it shares with the
 * workbench follows the workbench's rule: a workspace list with no
 * Import, an environment list with no Create new environment, Settings'
 * Files with no upload and no "Clear all", and on a rule's
 * `{{reference}}` a card with the value greyed and no Save. An owner has
 * each with no reload, and a name to edit and a bin on a listed file; a
 * reader again finds them gone, the files listed with their Download.
 *
 * What the panel edits a rule by is its own, and holds the same: a
 * rule's window keeps its switch, greyed as it stands, and has no Save;
 * a rule's document, opened in a tab from the window, has no Save; each
 * says so in the one line. A change typed in the document stays a
 * draft: the save key writes nothing and closing the tab names no Save.
 * An owner has a switch free to move and each Save with no reload, and
 * the save key saves the draft they typed as a reader; a reader again
 * finds what the owner saved, with no Save.
 *
 * The panel's roads to a new rule follow the making of one: a request's
 * Headers tab has no create row, no Add Header and no Override on a
 * header's row, its hand-off to the API client kept. An owner has each
 * with no reload, and a create's window with its Save and its link to
 * the workbench; a reader again finds them gone. A create's window open
 * when the role is taken keeps its fields, loses both and says the line.
 *
 * Requires the extension's `dist/chrome` and the server's build
 * (`pnpm turbo build --filter=@openheaders/daemon`).
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  closeSettings,
  deliverIntent,
  openWorkbench,
  signInToServer,
  switchToServerWorkspace,
  type WorkbenchSession,
} from './fixtures/server-sign-in';
import { startTeamServer, type TeamServer } from './fixtures/team-server';
import { WorkbenchPage } from './pages/workbench-page';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
// Off every other spec's port so suites never collide.
const SERVER_PORT = 18638;

const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const RULE_NAME = 'Team header rule';
const DRAFT_RULE_NAME = 'Team draft rule';
const REQUEST_URL = 'https://api.openheaders.io/users';
const READ_ONLY_LINE = 'You can only read this workspace. Changes here are not saved.';
const COLLECTION_NAME = 'My Rules';
const SAVE_AS_TEMPLATE = 'Save as User Template';
const REQUEST_COLLECTION_NAME = 'My Requests';
const TEAM_REQUEST_NAME = 'Team users query';
const WORKFLOW_NAME = 'Team sign-in workflow';
const GRAPHQL_REQUEST_NAME = 'Team GraphQL request';
const GRPC_REQUEST_NAME = 'Team gRPC request';
const CONVERT_TO_GRAPHQL = 'Convert to GraphQL request';
const CREATE_NEW_WORKFLOW = 'Create new workflow';
const ATTACH_TO_WORKFLOW = 'Attach to existing workflow';
const IMPORT_PROTO = 'Import a .proto file…';
const ECHO_REQUEST_NAME = 'Team echo request';
// The playground's echo: a send the device itself makes.
const ECHO_URL = 'http://127.0.0.1:3000/api/echo';
const SAVE_RESPONSE = 'Save Response';
// A request that is never sent: its Params table holds one reference a row, and one plain word.
const VARIABLES_REQUEST_NAME = 'Team variables request';
const WORKSPACE_VARIABLE = 'teamRegion';
const ENVIRONMENT_VARIABLE = 'teamHost';
const UNDEFINED_VARIABLE = 'teamTrace';
const LIVE_REFERENCE = 'live.teamEcho';
const PLAIN_WORD = 'plainword';
const VARIABLES_REQUEST_URL = [
  `https://api.openheaders.io/users?region={{${WORKSPACE_VARIABLE}}}`,
  `host={{${ENVIRONMENT_VARIABLE}}}`,
  `trace={{${UNDEFINED_VARIABLE}}}`,
  `echo={{${LIVE_REFERENCE}}}`,
  `plain=${PLAIN_WORD}`,
].join('&');
const ENVIRONMENT_NAME = 'Team staging';
const ECHO_WORKFLOW_NAME = 'Team echo workflow';
const OVERRIDDEN_LINE = 'Overridden by hand. The workflow’s value is not used.';
const NOT_RUN_LINE = 'Not run yet.';
const MASKED = '••••••••';
const COPY_BODY = 'Copy body';
const LIVE_VARIABLE_NAME = 'teamUsers';
const LIVE_VARIABLES = 'Live Variables';
const PACKAGE_LIBRARY = 'Package Library';
const PACKAGE_NAME = 'team-helpers';
// A script's draft on the team's request: one line, closed by a ";" so the editor suggests nothing after it.
const SCRIPT_LINE = "const teamRegion = 'eu';";
const SET_AS_VARIABLE = 'Set as variable';
const SAVE_TO_PACKAGE = 'Save to Package Library';
const SNIPPETS_PACKAGE_NAME = 'team-snippets';
// A request that is never sent: its body is form-data with one File row, no file picked.
const UPLOAD_REQUEST_NAME = 'Team upload request';
// A request that is never sent: its Authorization is OAuth 2.0, with no token kept.
const TOKEN_REQUEST_NAME = 'Team token request';
const GET_NEW_ACCESS_TOKEN = 'Get new access token';
const NEW_FILE = 'New file from local machine';
const UPLOADED_FILES = 'Uploaded files';
const BINNED_FILE = 'team-notes.txt';
const KEPT_FILE = 'team-terms.txt';
const WORKSPACES = 'Workspaces';
// Settings' rows, by their keys: the Files list, the three rows around it, and Workspace Certificates.
const FILES_SETTING = 'data.filesBrowser';
const CERTIFICATES_SETTING = 'requests.trustedRoots';
const SETTINGS_FILE = 'team-policy.txt';
// What writes a workspace from its row in the Workspace Manager: its grip, its colour and icon, its name, its bin.
const ROW_WRITES = [
  'Drag to reorder',
  'Choose workspace prefix (color or icon)',
  'Rename workspace',
  'Delete workspace',
];
const DUPLICATE_WORKSPACE = 'Duplicate workspace';
// The popup and the side panel: one tree, each a page of its own here, drawn for the active workspace.
const SURFACES = ['popup.html', 'sidepanel.html'];
const MIGRATE = 'Migrate from another tool';
// The DevTools panel lists what a tab of the playground asks: the team's region rule matches it, and the rule's
// header holds one reference, to the workspace's variable.
const PLAYGROUND_URL = 'http://127.0.0.1:3000/';
const REGION_RULE_NAME = 'Team region rule';
// The one kind of rule whose window in the panel opens a document in a tab: it answers the playground's echo,
// in the tab the debugger is attached to, with a body of its own.
const ANSWER_RULE_NAME = 'Team echo answer rule';
const ANSWER_BODY = '{"team":"answer"}';
const ANSWER_DRAFT = '{"team":"draft"}';
const SPEC_NAME = 'Team memo spec';
// The collection a spec makes is named by the spec's own title.
const GENERATED_COLLECTION_NAME = 'Memo API';
const SPEC_TEXT =
  '{"openapi":"3.1.0","info":{"title":"Memo API","version":"2.0.0"},"paths":{"/memos":{"get":{"tags":["memos"],"summary":"List memos"}}}}';
const SPEC_TEXT_CHANGED =
  '{"openapi":"3.1.0","info":{"title":"Memo API","version":"2.0.0"},"paths":{"/memos":{"get":{"tags":["memos"],"summary":"List memos"}},"/memos/{memoId}":{"get":{"tags":["memos"],"summary":"Read a memo"}}}}';
// Every rule type, as the tab strip's "+" names it.
const RULE_TYPES = [
  'Modify Headers',
  'Modify API Request Body',
  'Modify API Response',
  'Modify Query Params',
  'Inject Script/Stylesheet',
  'Modify WebSocket Messages',
  'Modify Server-Sent Events',
  'Block Requests',
  'Redirect Requests',
  'Delay Requests',
  'Answer Auth Challenge',
];

let server: TeamServer;
let session: WorkbenchSession | undefined;
let page: Page;
let workbench: WorkbenchPage;
let teamWorkspaceId: string;
let ruleUid: string;
let draftRuleUid: string;
let answerRuleUid: string;
let requestUid: string;
let echoRequestUid: string;
let variablesRequestUid: string;
let uploadRequestUid: string;
let tokenRequestUid: string;
let johnId: string;
let playground: Page;
let panel: Page;

const editorHeader = (): Locator => page.locator('.rules-editor-header').filter({ visible: true });
// The accessible name is "save Save" — the icon's own label, then the button's.
const saveButton = (): Locator => editorHeader().getByRole('button', { name: /Save$/ });
const readOnlyLine = (): Locator => page.getByRole('alert').filter({ hasText: READ_ONLY_LINE, visible: true });
const ruleTab = (): Locator => page.getByRole('tab').filter({ hasText: RULE_NAME });
const draftRuleTab = (): Locator => page.getByRole('tab').filter({ hasText: DRAFT_RULE_NAME });
const headerValue = (): Locator => page.locator('[data-placeholder="Header Value"]').filter({ visible: true });
const newRuleTab = (): Locator => page.locator('[data-tab-id^="rule-create-"]');
const newRequestTab = (): Locator => page.locator('[data-tab-id^="req-create-"]');
const requestUrl = (): Locator =>
  page.locator('[data-placeholder="Enter URL or paste text"]').filter({ visible: true });
const sidebarRule = (uid: string): Locator => page.locator(`[data-item-id="rule-${uid}"]`);
/** The rule's row where the sidebar lets it be dragged: the row itself, or a wrapper of it. */
const draggableRule = (uid: string): Locator =>
  page.locator(
    `[aria-roledescription="draggable"][data-item-id="rule-${uid}"], [aria-roledescription="draggable"] [data-item-id="rule-${uid}"]`,
  );
const sectionAdds = (): Locator => page.locator('.rules-sidebar-section .anticon-plus').filter({ visible: true });
const emptySectionCreates = (): Locator => page.locator('.rules-sidebar-create-btn').filter({ visible: true });
const renameField = (): Locator => page.locator('.rules-sidebar-rename-input');
const deletePrompt = (): Locator => page.getByRole('dialog').filter({ hasText: 'Delete item?' });
// antd keeps closed menus in the DOM, hidden. An open one is asked for its entries itself: as it opens it has a
// frame with no size, and an entry asked for by what is visible on the page reads as absent in that frame.
const openMenus = (on: Page = page): Locator => on.locator('.ant-dropdown:not(.ant-dropdown-hidden)');
const collectionTab = (): Locator => page.locator('[data-tab-id^="col-"]');
const overview = (): Locator => page.locator('.oh-overview').filter({ visible: true });
const addRule = (): Locator => overview().getByRole('button', { name: /Add Rule$/ });
// The workspace holds no environment, so the top bar's list reads as none picked.
const environmentList = (): Locator =>
  page.locator('.rules-topbar-right').getByRole('button', { name: /^No environment selected/ });
const listEntry = (text: string): Locator => openMenus().getByRole('menuitem').filter({ hasText: text });
const variablesWindow = (): Locator => page.locator('.rules-right-panel--variables');
const variablesWindowCreate = (): Locator => variablesWindow().getByText('Create', { exact: true });
const enabledSwitch = (): Locator => editorHeader().getByRole('switch');
// Every open tab stays mounted: the shown one's button alone.
const pauseButton = (): Locator => page.getByTestId('oh-container-pause').filter({ visible: true });
/** The breadcrumb's last name, where it can be edited. */
const editableName = (): Locator => page.locator('.rules-statusbar .rules-breadcrumb.editable');
const pausedCount = (): Locator => overview().getByTestId('oh-overview-state-paused');
const requestCollection = (): Locator =>
  page.locator('[data-item-id^="req-col-"]').filter({ hasText: REQUEST_COLLECTION_NAME });
const sidebarRequest = (): Locator => page.locator(`[data-item-id="request-${requestUid}"]`);
const tabNamed = (name: string): Locator => page.getByRole('tab').filter({ hasText: name });
/** One of the shown editor's own tabs: every open editor stays mounted. */
const editorPane = (name: string): Locator =>
  page.getByRole('tab', { name, exact: true }).filter({ visible: true }).first();
const createWorkflow = (): Locator => page.getByRole('button', { name: /Create workflow/ }).filter({ visible: true });
const emptyExplorer = (): Locator => page.getByTestId('graphql-explorer-empty').filter({ visible: true });
const schemaPane = (): Locator => page.getByTestId('graphql-schema-tab').filter({ visible: true });
// antd keeps closed lists in the DOM, hidden.
const openLists = (): Locator => page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)');
const savedButton = (): Locator => editorHeader().getByRole('button', { name: /Saved$/ });
/** One of the live variable's row controls, named by its verb and the variable. */
const liveVariableControl = (verb: 'Refresh' | 'Edit' | 'Delete'): Locator =>
  page.getByRole('button', { name: `${verb} ${LIVE_VARIABLE_NAME}`, exact: true }).filter({ visible: true });
const newLiveVariable = (): Locator =>
  page.getByRole('button', { name: /New live variable$/ }).filter({ visible: true });
// The accessible name is "link Team sign-in workflow" — the icon's own label, then the button's.
const liveVariableWorkflow = (): Locator =>
  page.getByRole('button', { name: new RegExp(`${WORKFLOW_NAME}$`) }).filter({ visible: true });
// By its id: the tab strip cuts a long name in its middle. The spec opens one workflow's tab alone.
const workflowTab = (): Locator => page.locator('[data-tab-id^="live-wf-"]');
/** The shown workflow's schedule, in a word: its header is drawn for everyone. */
const workflowSchedule = (): Locator => page.getByTestId('wf-header-schedule').filter({ visible: true });
/** A workflow's Run, in any tab that is open: the spec opens one workflow's alone. */
const workflowRun = (): Locator => page.getByTestId('wf-run');
const newPackage = (): Locator => page.getByRole('button', { name: /New$/ }).filter({ visible: true });
const findPackages = (): Locator => page.getByPlaceholder('Find packages...').filter({ visible: true });
const packageName = (): Locator => page.getByLabel('Package name').filter({ visible: true });
const packageDelete = (): Locator => page.getByRole('button', { name: /Delete$/ }).filter({ visible: true });
// Before a spec has a collection the button is in its header; after, at the foot of its Collections list.
const generateCollection = (): Locator => page.getByTestId('spec-generate-collection').filter({ visible: true });
const collectionsButton = (): Locator => page.getByTestId('spec-collections-popover').filter({ visible: true });
const collectionsList = (): Locator => page.locator('.ant-popover').filter({ hasText: 'Generated collections' });
const collectionUpdate = (): Locator => collectionsList().locator('[data-testid^="spec-link-update-"]');
const collectionInSync = (): Locator => collectionsList().locator('[data-testid^="spec-link-in-sync-"]');
const collectionChanged = (): Locator => collectionsList().locator('[data-testid^="spec-link-drifted-"]');
const generateWindow = (): Locator => page.getByRole('dialog').filter({ hasText: 'GENERATE COLLECTION' });
const updateWindow = (): Locator => page.getByRole('dialog').filter({ hasText: 'UPDATE COLLECTION' });
const sidebarEchoRequest = (): Locator => page.locator(`[data-item-id="request-${echoRequestUid}"]`);
// By its id: the example saved from it opens a tab that holds the request's name too.
const echoRequestTab = (): Locator => page.locator(`[data-tab-id="request-${echoRequestUid}"]`);
const sendButton = (): Locator => page.getByRole('button', { name: /Send$/ }).filter({ visible: true });
const responseStatus = (): Locator => page.getByTestId('oh-response-status').filter({ visible: true });
const responseMenu = (): Locator =>
  page.getByRole('button', { name: 'More response actions' }).filter({ visible: true });
/** An entry of the open menu, by its label: its whole text leads with its icon's ("e.g.Save Response"). */
const menuLabel = (label: string): Locator =>
  openMenus()
    .last()
    .locator('.ant-dropdown-menu-title-content')
    .filter({ hasText: new RegExp(`^${label}$`) });
const savedExample = (): Locator => page.locator('[data-item-id^="resp-example-"]');
const savedExampleTab = (): Locator => page.locator('[data-tab-id^="resp-example-"]');
const sidebarVariablesRequest = (): Locator => page.locator(`[data-item-id="request-${variablesRequestUid}"]`);
const variablesRequestTab = (): Locator => page.locator(`[data-tab-id="request-${variablesRequestUid}"]`);
/** A `{{reference}}` in the shown request's Params table: the URL field cuts a long line short. */
const reference = (name: string): Locator =>
  page.locator(`.editable-grid-cell [data-ref="${name}"]`).filter({ visible: true });
const plainWord = (): Locator =>
  page.locator('.editable-grid-cell .oh-template-input-editable').filter({ hasText: PLAIN_WORD, visible: true });
/** The card on a reference, in the workbench or in another page that draws it. */
const variableCard = (on: Page = page): Locator => on.locator('[data-variable-popover-root]').filter({ visible: true });
const liveCard = (): Locator => page.getByTestId('oh-live-reference-popover');
/** The card's value where it can be typed over. */
const cardField = (on: Page = page): Locator => variableCard(on).getByRole('combobox');
/** The card's value where it cannot: the greyed field. */
const cardValue = (on: Page = page): Locator => variableCard(on).getByRole('textbox', { disabled: true });
// The accessible name is "save Save" — the icon's own label, then the button's.
const cardSave = (on: Page = page): Locator => variableCard(on).getByRole('button', { name: /Save$/ });
// The accessible name leads with the place's badge letter ("V Add to: Vault ▾").
const addTo = (): Locator => variableCard().getByRole('button', { name: /Add to: / });
/** The script editor's own menu, and an entry of it by its label. */
const scriptMenu = (): Locator => page.locator('.monaco-menu').first();
const scriptMenuEntry = (label: string): Locator => scriptMenu().getByText(label, { exact: true });
/** What the page answers a write with, at its top: it stays some seconds, over the tab strip. */
const notices = (): Locator => page.locator('.ant-message-notice');
const notice = (text: string): Locator => notices().filter({ hasText: text });
const sidebarUploadRequest = (): Locator => page.locator(`[data-item-id="request-${uploadRequestUid}"]`);
const uploadRequestTab = (): Locator => page.locator(`[data-tab-id="request-${uploadRequestUid}"]`);
/** The shown File row's menu button: "Select files" with no file attached. */
const selectFiles = (): Locator =>
  page.getByRole('button', { name: 'Select files', exact: true }).filter({ visible: true });
/** A file attached to the shown File row. */
const fileChip = (filename: string): Locator =>
  page.locator('.editable-grid-cell .ant-tag').filter({ hasText: filename, visible: true });
/** A listed file's bin: shown once the pointer is on its entry. */
const fileBin = (filename: string): Locator =>
  openMenus()
    .last()
    .getByRole('button', { name: `Delete ${filename} from workspace`, exact: true });
const sidebarTokenRequest = (): Locator => page.locator(`[data-item-id="request-${tokenRequestUid}"]`);
const tokenRequestTab = (): Locator => page.locator(`[data-tab-id="request-${tokenRequestUid}"]`);
/** The shown OAuth 2.0 form's Discover: there for everyone, so it says the form is drawn. */
const discoverButton = (): Locator => page.getByTestId('oh-oauth2-discover').filter({ visible: true });
// The bar at an OAuth 2.0 form's end, asked of the whole page, shown or not: one request alone is under OAuth 2.0.
const tokenActions = (): Locator => page.getByTestId('oh-oauth2-token-actions');
const getNewAccessToken = (): Locator =>
  tokenActions().getByRole('button', { name: GET_NEW_ACCESS_TOKEN, exact: true });
/** The shown request's place button, after its Save. */
const placeButton = (): Locator => page.getByTestId('execution-place-chip').filter({ visible: true });
// antd keeps a closed picker in the DOM, hidden: the open one is asked for its rows itself.
const placePicker = (): Locator =>
  page.locator('.ant-popover:not(.ant-popover-hidden)').getByTestId('execution-place-popover');
const placeRow = (role: 'here' | 'desktop-app' | 'workspace-server'): Locator =>
  placePicker().locator(`[data-testid="execution-place-option"][data-role="${role}"]`);
/** What the empty editor offers, by each entry's label. */
const emptyEditorOffers = (): Locator =>
  page.locator('.oh-empty-actions .oh-empty-action-label').filter({ visible: true });
/** Settings is one window, in the workbench and in every other page that opens it. */
const settingsWindow = (on: Page = page): Locator => on.locator('.settings-modal');
const settingsRow = (settingKey: string, on: Page = page): Locator => on.locator(`[data-setting-key="${settingKey}"]`);
const addCertificate = (): Locator => page.getByTestId('trusted-root-add');
/** A file's row in Settings' Files. */
const listedFile = (filename: string, on: Page = page): Locator =>
  settingsRow(FILES_SETTING, on).getByRole('row').filter({ hasText: filename });
/** One of the list's own buttons, on the label line of Settings' Files. */
const filesListButton = (name: string, on: Page = page): Locator =>
  settingsRow(FILES_SETTING, on).getByRole('button', { name, exact: true });
const workspaceSearch = (): Locator => page.getByPlaceholder('Search workspaces…');
/** An entry at the foot of the top bar's workspace list: its accessible name leads with its icon's ("import Import"). */
const workspaceListEntry = (label: string): Locator =>
  openMenus().getByRole('menuitem', { name: new RegExp(`${label}$`) });
const teamRow = (): Locator => page.getByTestId(`workspace-row-${teamWorkspaceId}`);
/** The row of the workspace their own browser keeps. */
const ownRow = (): Locator =>
  page.locator(`[data-testid^="workspace-row-"]:not([data-testid="workspace-row-${teamWorkspaceId}"])`);
const rowControl = (row: Locator, name: string): Locator => row.getByRole('button', { name, exact: true });
const newWorkspace = (): Locator => page.getByRole('button', { name: /New workspace$/ }).filter({ visible: true });
const surfaceHome = (surface: Page): Locator => surface.locator('.oh-home');
/** A way into the workspace from a surface's home: the button under a card's or a row's whole face, named by its area. */
const surfaceWayIn = (surface: Page, area: string): Locator =>
  surfaceHome(surface).getByRole('button', { name: area, exact: true });
/** A side action of a surface's home, which makes a new thing: worded in the popup's cards, a plus alone in the side panel's rows. */
const surfaceSideActions = (surface: Page): Locator => surfaceHome(surface).locator('.oh-home-create');
const surfaceNewRule = (surface: Page): Locator =>
  surfaceHome(surface).locator('[data-pillar="interceptor"] .oh-home-card-face .oh-home-create');
const surfaceAddRequest = (surface: Page): Locator =>
  surfaceHome(surface).locator('[data-pillar="api-requests"] .oh-home-card-face .oh-home-create');
const surfaceNewWorkflow = (surface: Page): Locator =>
  surfaceHome(surface).locator('[data-companion="workflows"] .oh-home-create');
const surfaceRulePalette = (surface: Page): Locator => surface.getByPlaceholder('Search rule types and templates…');
const surfaceWorkspaceSearch = (surface: Page): Locator => surface.getByPlaceholder('Search workspaces…');
/** An entry of a surface's open list, of workspaces or of environments: its accessible name leads with its icon's. */
const surfaceListEntry = (surface: Page, label: string): Locator =>
  openMenus(surface).getByRole('menuitem', { name: new RegExp(`${label}$`) });
const onboardingMigrate = (onboarding: Page): Locator => onboarding.getByRole('button', { name: MIGRATE, exact: true });
/** A card's own way to make its thing, beside Next. */
const onboardingCreate = (onboarding: Page): Locator =>
  onboarding.locator('.onb-card').getByRole('button', { name: /^Create my first / });
/** The panel's rows for what the playground's tab asked of its echo. */
const panelRows = (): Locator => panel.locator('.dt-row').filter({ hasText: 'echo' });
const panelRule = (name: string): Locator => panel.locator('.dt-matched-rule').filter({ hasText: name });
const panelRulePopover = (): Locator => panel.locator('[data-rule-popover-root]').filter({ visible: true });
// A rule's window asked of itself, shown or not: as it opens it is hidden for a frame, and what is absent from
// it is not asked of what is visible.
const panelRuleWindow = (): Locator => panel.locator('[data-rule-popover-root]');
const panelRuleSwitch = (): Locator => panelRuleWindow().getByRole('switch', { name: 'Rule enabled', exact: true });
// By its own text: the accessible name is "save Save" — the icon's own label, then the button's.
const panelRuleSave = (): Locator =>
  panelRuleWindow()
    .locator('button')
    .filter({ hasText: /^Save$/ });
/** The rule's document: a tab of the panel's own, beside the requests'. */
const panelDocument = (): Locator => panel.locator('.dt-storagedoc').filter({ visible: true });
const panelDocumentTab = (): Locator => panel.getByRole('tab').filter({ hasText: ANSWER_RULE_NAME });
const panelDocumentDot = (): Locator => panelDocumentTab().getByLabel('Unsaved changes', { exact: true });
// Asked of the whole panel, shown or not: no other document is open in it.
const panelDocumentSave = (): Locator => panel.locator('.dt-storagedoc-save');
const panelDocumentBody = (): Locator => panelDocument().locator('.monaco-editor').first();
/** What closing a changed tab of the panel asks, and the Save it names for who may save. */
const panelClosePrompt = (): Locator => panel.getByRole('dialog').filter({ hasText: 'Save changes?' });
const panelClosePromptSave = (): Locator =>
  panelClosePrompt()
    .locator('button')
    .filter({ hasText: /^Save changes$/ });
/** The one line, inside a window or a document of the panel. */
const panelLine = (within: Locator): Locator => within.getByRole('alert').filter({ hasText: READ_ONLY_LINE });
const panelEnvironmentSearch = (): Locator => panel.getByPlaceholder('Search environments…');
const panelSettingsSearch = (): Locator => settingsWindow(panel).getByPlaceholder('Search settings');
/** The shown request's Headers tab: a request's tab once opened stays mounted. */
const panelHeaders = (): Locator => panel.locator('.dt-headers-pane').filter({ visible: true });
/** The Headers tab's hand-off to the API client: there for everyone, so it says the tab is drawn. */
const panelCreateApiRequest = (): Locator =>
  panel.locator('.dt-detail-sections').filter({ visible: true }).locator('.dt-create-api');
// The Headers tab's roads to a new rule, each asked of the shown tab itself. A row's buttons are in the page
// before the pointer is on the row, so they are found by their own text, shown or not.
const panelCreateRow = (): Locator => panelHeaders().locator('.dt-header-general-ctas');
const panelAddHeader = (): Locator => panelHeaders().locator('.dt-header-section-add');
const panelRowOverride = (): Locator =>
  panelHeaders()
    .locator('.dt-kv-row-actions button')
    .filter({ hasText: /^Override$/ });
/** A new rule's window's link to the workbench, by its own text, shown or not. */
const panelRuleWindowLink = (): Locator =>
  panelRuleWindow()
    .locator('button')
    .filter({ hasText: /^Open in workspace →$/ });

/** Open Settings on one of its rows. */
async function openSettingsOn(settingKey: string): Promise<void> {
  if (!session) throw new Error('the workbench is not open');
  await deliverIntent(session, { kind: 'open-settings', target: { settingKey } });
  await expect(settingsRow(settingKey)).toBeVisible();
}

async function closeSettingsWindow(on: Page = page): Promise<void> {
  await settingsWindow(on).getByRole('button', { name: 'close', exact: true }).click();
  await expect(settingsWindow(on)).toBeHidden();
}

/** Open the top bar's workspace list, by its left edge: its centre is the Org badge, whose tooltip swallows the click. */
async function openWorkspaceList(): Promise<void> {
  await expect(notices()).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole('button', { name: /is editing workspace/ }).click({ position: { x: 12, y: 12 } });
  await expect(workspaceSearch()).toBeVisible();
}

async function closeWorkspaceList(): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(workspaceSearch()).toBeHidden();
}

/** Open a rule row's "⋯" menu; returns the menu. */
async function openRowMenu(uid: string): Promise<Locator> {
  await sidebarRule(uid).hover();
  await sidebarRule(uid).locator('.rules-sidebar-item-menu').click();
  const menu = openMenus().last();
  await expect(menu.getByRole('menuitem').first()).toBeVisible();
  return menu;
}

async function closeMenu(): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(openMenus()).toHaveCount(0);
}

/** What the shown editor's "⋯" menu holds, read and closed again. */
async function moreActions(): Promise<string[]> {
  await editorHeader().getByRole('button', { name: 'More actions' }).click();
  const entries = openMenus().last().getByRole('menuitem');
  await expect(entries.first()).toBeVisible();
  const words = await entries.allTextContents();
  await closeMenu();
  return words;
}

/** Open Create workflow on the shown response; returns its entries. */
async function openCreateWorkflow(): Promise<Locator> {
  await createWorkflow().click();
  const entries = openMenus().last().getByRole('menuitem');
  await expect(entries.first()).toBeVisible();
  return entries;
}

/** Open one of the shown gRPC editor's lists; returns the open list. */
async function openList(testId: string): Promise<Locator> {
  await page.getByTestId(testId).filter({ visible: true }).click();
  await expect(openLists()).toHaveCount(1);
  return openLists();
}

async function closeList(): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(openLists()).toHaveCount(0);
}

/** Make a request of one kind from the team collection's "+", named as it is made. */
async function addRequest(kind: string, name: string): Promise<void> {
  await requestCollection().hover();
  await requestCollection().locator('.rules-sidebar-collection-actions .anticon-plus').click();
  await openMenus().getByRole('menuitem', { name: 'Add Request' }).hover();
  // A kind's accessible name leads with its code ("GQL GraphQL"): the label at its end.
  await page
    .locator('.ant-dropdown-menu-submenu-popup')
    .filter({ visible: true })
    .getByRole('menuitem', { name: new RegExp(`${kind}$`) })
    .click();
  await nameAsMade(new RegExp(`^New ${kind} Request$`), name);
}

/** A new thing's name arrives in a focused field, selected: type over it. */
async function nameAsMade(arrives: RegExp, name: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const focused = document.activeElement;
        return focused instanceof HTMLInputElement ? focused.value : '';
      }),
    )
    .toMatch(arrives);
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(tabNamed(name)).toHaveCount(1);
}

/** Replace the shown code editor's text, in one insert so no bracket is closed for it. */
async function fillCode(text: string): Promise<void> {
  await page.locator('.monaco-editor').filter({ visible: true }).first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(text);
  // The insert opens the editor's suggestions.
  await page.keyboard.press('Escape');
}

/** Save the shown spec and wait until its header says so. */
async function saveSpec(): Promise<void> {
  await saveButton().click();
  await expect(savedButton()).toBeVisible();
}

/** Open the shown spec's Collections list; returns the list. */
async function openCollections(): Promise<Locator> {
  if (!(await collectionsList().isVisible())) await collectionsButton().click();
  await expect(collectionsList()).toBeVisible();
  return collectionsList();
}

/**
 * Close the Collections list a caller has just opened. Nothing is asked of the list first: while it opens
 * it has a moment with no size, and reads as not shown.
 */
async function closeCollections(): Promise<void> {
  await collectionsButton().click();
  await expect(collectionsList()).toBeHidden();
}

/** Open the tab strip's "+" on one of its families; returns the family's own list. */
async function openCreateFamily(family: RegExp): Promise<Locator> {
  await page.locator('.rules-tab-action-create').filter({ visible: true }).click();
  await page.getByRole('menuitem', { name: family }).hover();
  const kinds = page.locator('.ant-dropdown-menu-submenu-popup').filter({ visible: true });
  await expect(kinds.getByRole('menuitem').first()).toBeVisible();
  return kinds;
}

/** The header value the server holds for the team's rule. */
async function valueAtTheServer(): Promise<string> {
  const { rule } = (await server.callTool('rules_get', { uid: ruleUid })) as {
    rule: { action: { requestHeaders: Array<{ value: string }> } };
  };
  return rule.action.requestHeaders[0].value;
}

/** Whether the server holds the team's rule as enabled. */
async function enabledAtTheServer(): Promise<boolean> {
  const { rule } = (await server.callTool('rules_get', { uid: ruleUid })) as { rule: { enabled: boolean } };
  return rule.enabled;
}

/** Hover one of the shown request's references until its card is shown. */
async function openCard(name: string): Promise<void> {
  await reference(name).hover();
  await expect(name.startsWith('live.') ? liveCard() : variableCard()).toBeVisible();
}

/** Close the shown card, the pointer taken off its reference so the next hover is a new one. */
async function closeCard(): Promise<void> {
  await page.keyboard.press('Escape');
  await page.mouse.move(0, 0);
  await expect(variableCard()).toHaveCount(0);
  await expect(liveCard()).toHaveCount(0);
}

/** The places the shown card's "Add to" lists, read and closed again with the card. */
async function placesOffered(): Promise<string[]> {
  await addTo().click();
  const places = openMenus().last().getByRole('menuitem');
  await expect(places.first()).toBeVisible();
  // A place's text leads with its badge letter ("VVault"): the label after it.
  const labels = (await places.allTextContents()).map((text) => text.slice(1));
  await closeMenu();
  await closeCard();
  return labels;
}

/** Select the plain word in the Params table and open "Set as variable" on it. */
async function setAsVariable(): Promise<void> {
  await plainWord().click();
  await page.keyboard.press('ControlOrMeta+a');
  await plainWord().click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Set as variable', exact: true }).filter({ visible: true }).click();
  await expect(variableCard()).toContainText('Set as new variable');
}

/** Open the shown request's script editor's own menu over its whole text. */
async function openScriptMenu(): Promise<void> {
  await workbench.openEditorTab(/Scripts/);
  await workbench.selectAllInMonaco(0);
  await workbench.openMonacoContextMenu(0);
  await expect(scriptMenuEntry(SET_AS_VARIABLE)).toBeVisible();
}

async function closeScriptMenu(): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(scriptMenu()).toBeHidden();
}

/** Open "Save to Package Library" on the shown script's whole text; returns its popover. */
async function openSaveToPackage(): Promise<Locator> {
  await openScriptMenu();
  await workbench.clickMonacoMenuItem(SAVE_TO_PACKAGE);
  await expect(workbench.saveToPackagePopover()).toBeVisible();
  return workbench.saveToPackagePopover();
}

/** Open the shown File row's menu; returns the menu. */
async function openFileMenu(): Promise<Locator> {
  await selectFiles().click();
  const menu = openMenus().last();
  await expect(menu.getByRole('menuitem').first()).toBeVisible();
  return menu;
}

/** Open the shown request's place picker: this browser's own row says its rows are drawn. */
async function openPlacePicker(): Promise<void> {
  await placeButton().click();
  await expect(placeRow('here')).toBeVisible();
}

/** Close the place picker by the button that opened it. */
async function closePlacePicker(): Promise<void> {
  await placeButton().click();
  await expect(placePicker()).toHaveCount(0);
}

/** Take a file off the shown File row: the draft's own, the workspace keeps the file. */
async function removeChip(filename: string): Promise<void> {
  await fileChip(filename).locator('.ant-tag-close-icon').click();
  await expect(fileChip(filename)).toHaveCount(0);
}

/** Type at the end of the shown card's value and save it. */
async function typeAndSave(text: string): Promise<void> {
  await cardField().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(text);
  await cardSave().click();
  await expect(variableCard()).toHaveCount(0);
}

/** The value the server holds for the workspace's variable. */
async function workspaceValueAtTheServer(): Promise<string | undefined> {
  const { workspace } = (await server.callTool('variables_list', {})) as {
    workspace: Array<{ name: string; value: string }>;
  };
  return workspace.find((variable) => variable.name === WORKSPACE_VARIABLE)?.value;
}

/** The value the server holds for the environment's variable. */
async function environmentValueAtTheServer(): Promise<string | undefined> {
  const { environments } = (await server.callTool('variables_list', {})) as {
    environments: Array<{ variables: Array<{ name: string; value: string }> }>;
  };
  return environments
    .flatMap((environment) => environment.variables)
    .find((variable) => variable.name === ENVIRONMENT_VARIABLE)?.value;
}

/** Open the popup or the side panel as a page of its own, its home drawn. */
async function openSurface(file: string): Promise<Page> {
  if (!session) throw new Error('the workbench is not open');
  const surface = await session.context.newPage();
  await surface.goto(`chrome-extension://${session.extensionId}/${file}`);
  await expect(surfaceHome(surface).getByRole('button', { name: /Open workspace/ })).toBeVisible();
  return surface;
}

/** Close a surface, the workbench's tab in front again. */
async function closeSurface(surface: Page): Promise<void> {
  await surface.close();
  await page.bringToFront();
}

async function openSurfaceWorkspaceList(surface: Page): Promise<void> {
  await surface.getByRole('button', { name: /^Active workspace: / }).click();
  await expect(surfaceWorkspaceSearch(surface)).toBeVisible();
}

async function closeSurfaceWorkspaceList(surface: Page): Promise<void> {
  await surface.keyboard.press('Escape');
  await expect(surfaceWorkspaceSearch(surface)).toBeHidden();
}

/** Open the onboarding page as a tab of its own, on the card that offers a new rule. */
async function openOnboardingOnRules(): Promise<Page> {
  if (!session) throw new Error('the workbench is not open');
  const onboarding = await session.context.newPage();
  await onboarding.goto(`chrome-extension://${session.extensionId}/onboarding.html`);
  await onboarding.getByRole('button', { name: 'Browser Interceptor' }).click();
  await expect(onboarding.locator('.onb-card h2')).toHaveText('Rules change what a page sends and gets back');
  return onboarding;
}

/**
 * A surface as who may only read finds it. Its first frames are drawn as for anyone, so the home's ways in
 * are asked first — they say the home is drawn — and each side action is then waited out: the page takes
 * them away once it knows.
 */
async function expectSurfaceOnlyReads(surface: Page): Promise<void> {
  for (const area of ['Browser Interceptor', 'API Requests', 'Workflows']) {
    await expect(surfaceWayIn(surface, area), area).toBeVisible();
  }
  await expect(surfaceHome(surface).getByRole('button', { name: /Inspect this tab/ })).toBeVisible();
  await expect(surfaceSideActions(surface)).toHaveCount(0);
  // The Active switch is a setting of this device: it stays, and can be moved.
  await expect(surfaceHome(surface).getByRole('switch')).toBeEnabled();

  await openSurfaceWorkspaceList(surface);
  await expect(surfaceListEntry(surface, 'Export')).toBeVisible();
  await expect(surfaceListEntry(surface, 'Import')).toHaveCount(0);
  await closeSurfaceWorkspaceList(surface);
}

/**
 * The onboarding page as who may only read finds it. Its first frames are drawn as for anyone, so Next is
 * asked first — it says the card is drawn — and each offer is then waited out.
 */
async function expectOnboardingOnlyReads(): Promise<void> {
  const onboarding = await openOnboardingOnRules();
  await expect(onboarding.getByRole('button', { name: 'Next' })).toBeVisible();
  await expect(onboardingCreate(onboarding)).toHaveCount(0);
  await expect(onboardingMigrate(onboarding)).toHaveCount(0);
  await expect(onboarding.getByRole('button', { name: 'Skip to the workspace' })).toBeVisible();
  await closeSurface(onboarding);
}

/** Ask the playground's echo from its own tab: a request the team's region rule matches. */
async function askEcho(): Promise<void> {
  await playground.evaluate((url: string) => fetch(url).then((answer) => answer.text()), ECHO_URL);
}

/**
 * Open the DevTools panel as a page of its own — no driver reaches a real DevTools window — on a tab of the
 * playground the debugger is attached to, with a request of that tab listed. It is opened once and kept.
 */
async function openPanel(): Promise<void> {
  if (!session) throw new Error('the workbench is not open');
  // The debugging switch on: the panel's rows come from the attached tab.
  await page.evaluate(async () => {
    const kept = await chrome.storage.local.get('oh.settings.user');
    await chrome.storage.local.set({
      'oh.settings.user': { ...kept['oh.settings.user'], 'inspection.cdpEnabled': true },
    });
  });
  playground = await session.context.newPage();
  await playground.goto(PLAYGROUND_URL);
  const tabId = await workbench.tabIdForUrl(PLAYGROUND_URL);
  // A pin the worker is not ready for is answered and dropped: it is sent until the tab is attached.
  await expect(async () => {
    await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
    const { snapshot } = await workbench.rpc<{
      snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } };
    }>('getStatusSnapshot');
    expect((snapshot?.cdp?.context?.tabs ?? []).map((tab) => tab.tabId)).toContain(tabId);
  }).toPass({ timeout: 30_000 });

  panel = await session.context.newPage();
  panel.on('pageerror', (err) => console.log(`[panel pageerror] ${err.message}`));
  await panel.goto(`chrome-extension://${session.extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await expect(async () => {
    await askEcho();
    await expect(panelRows().first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

async function openPanelEnvironmentList(): Promise<void> {
  await panel.locator('.dt-toolbar-env').getByRole('button').click();
  await expect(panelEnvironmentSearch()).toBeVisible();
}

async function closePanelEnvironmentList(): Promise<void> {
  await panel.keyboard.press('Escape');
  await expect(panelEnvironmentSearch()).toBeHidden();
}

/** Open the panel's Settings from its gear, on the Files rows: found by the window's own search. */
async function openPanelFiles(): Promise<void> {
  await panel.getByRole('button', { name: 'Settings menu', exact: true }).click();
  // The gear's entries are buttons; the accessible name is "setting Settings…", the icon's own label first.
  await panel.getByRole('button', { name: /Settings…$/ }).click();
  await panelSettingsSearch().fill('files');
  await expect(settingsRow(FILES_SETTING, panel)).toBeVisible();
}

/** Close the panel's Settings, its search emptied first: a word there has a clear button named as the window's own. */
async function closePanelFiles(): Promise<void> {
  await panelSettingsSearch().fill('');
  await expect(settingsWindow(panel).getByRole('button', { name: 'close', exact: true })).toHaveCount(1);
  await closeSettingsWindow(panel);
}

/** List the team's rules under Matched Rules, for a new request's row: the row's own tab comes in front. */
async function showPanelRules(): Promise<void> {
  await askEcho();
  await panelRows().last().click();
  // The window's name is on its chip and, once it has been opened, on its body too: the chip alone says whether
  // it is shown, and a press on the body would land on a heading of the list and fold its rules away.
  const matchedRules = panel.locator('[role="tab"][data-tool-window="matched-rules"]');
  if ((await matchedRules.getAttribute('aria-selected')) !== 'true') await matchedRules.click();
}

/** Open a listed rule's own window: it opens on a hover. */
async function openPanelRuleWindow(name: string): Promise<void> {
  await panelRule(name).first().hover();
  await expect(panelRulePopover()).toBeVisible();
}

/** Close the rule's window, the pointer taken off its row so the next hover is a new one. */
async function closePanelRuleWindow(): Promise<void> {
  await panel.keyboard.press('Escape');
  await panel.mouse.move(0, 0);
  await expect(panelRuleWindow()).toHaveCount(0);
}

/** Open the card on the reference in the team's region rule: a hover inside the rule's window. */
async function openPanelCard(): Promise<void> {
  await showPanelRules();
  await openPanelRuleWindow(REGION_RULE_NAME);
  await panelRulePopover().locator(`[data-ref="${WORKSPACE_VARIABLE}"]`).hover();
  await expect(variableCard(panel)).toBeVisible();
}

/** Close the card and the rule's window under it, the pointer taken off both. */
async function closePanelCard(): Promise<void> {
  await panel.keyboard.press('Escape');
  await panel.mouse.move(0, 0);
  await expect(variableCard(panel)).toHaveCount(0);
  await expect(panelRulePopover()).toHaveCount(0);
}

/**
 * The panel as who may only read finds it: what it shares with the workbench writes nothing. Each of these is
 * absent until the panel knows what the person holds, so an owner's leg finds each by the same locator.
 */
async function expectPanelOnlyReads(value: string, files: string[]): Promise<void> {
  await openSurfaceWorkspaceList(panel);
  await expect(surfaceListEntry(panel, 'Export')).toBeVisible();
  await expect(surfaceListEntry(panel, 'Import')).toHaveCount(0);
  await closeSurfaceWorkspaceList(panel);

  await openPanelEnvironmentList();
  await expect(surfaceListEntry(panel, 'Vault')).toBeVisible();
  await expect(surfaceListEntry(panel, 'Create new environment')).toHaveCount(0);
  await closePanelEnvironmentList();

  await openPanelFiles();
  await expect(filesListButton('Export manifest', panel)).toBeVisible();
  await expect(filesListButton('Upload…', panel)).toHaveCount(0);
  await expect(filesListButton('Clear all', panel)).toHaveCount(0);
  for (const filename of files) {
    await expect(listedFile(filename, panel).getByRole('button', { name: /Download$/ }), filename).toBeVisible();
    await expect(listedFile(filename, panel).getByRole('button', { name: 'Rename file', exact: true })).toHaveCount(0);
    await expect(listedFile(filename, panel).getByRole('button', { name: 'delete', exact: true })).toHaveCount(0);
  }
  await closePanelFiles();

  await openPanelCard();
  await expect(variableCard(panel)).toContainText('Workspace');
  await expect(cardValue(panel)).toHaveValue(value);
  await expect(cardSave(panel)).toHaveCount(0);
  await closePanelCard();
}

/**
 * The open rule's window as who may only read finds it. Its greyed switch is waited for first: it says the
 * window is drawn and the panel knows, and what is absent is asked after it.
 */
async function expectPanelRuleWindowOnlyReads(): Promise<void> {
  await expect(panelRuleSwitch()).toBeDisabled();
  await expect(panelRuleSwitch()).toHaveAttribute('aria-checked', 'true');
  await expect(panelRuleSave()).toHaveCount(0);
  await expect(panelLine(panelRuleWindow())).toHaveCount(1);
  await expect(panelRuleWindow().getByRole('button', { name: 'Open in workspace →', exact: true })).toBeVisible();
}

/** The open rule's window as who may write finds it: the Save waits for a change. */
async function expectPanelRuleWindowWrites(): Promise<void> {
  await expect(panelRuleSwitch()).toBeEnabled();
  await expect(panelRuleSave()).toBeVisible();
  await expect(panelLine(panelRuleWindow())).toHaveCount(0);
}

/** The shown rule's document as who may only read finds it: the line first, then what is absent. */
async function expectPanelDocumentOnlyReads(): Promise<void> {
  await expect(panelLine(panelDocument())).toHaveCount(1);
  await expect(panelDocumentSave()).toHaveCount(0);
  await expect(panelDocument().getByRole('button', { name: 'Open in workspace', exact: true })).toBeVisible();
}

/** Press the close of the changed document's tab: the panel asks first. */
async function askToClosePanelDocument(): Promise<void> {
  await panelDocumentTab().hover();
  await panelDocumentTab().getByRole('button', { name: 'Close tab', exact: true }).click();
  await expect(panelClosePrompt().getByRole('button', { name: 'Don’t save', exact: true })).toBeVisible();
}

/** Answer the prompt with Cancel: the tab stays, its draft kept. */
async function keepPanelDocumentOpen(): Promise<void> {
  await panelClosePrompt().getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(panelClosePrompt()).toHaveCount(0);
  await expect(panelDocumentDot()).toHaveCount(1);
}

/** Bring a new request's own tab in front, on its Headers: the hand-off to the API client says it is drawn. */
async function showPanelRequest(): Promise<void> {
  await askEcho();
  await panelRows().last().click();
  await expect(panelCreateApiRequest()).toBeVisible();
}

/** The shown request's Headers tab as who may only read finds it: its rows first, then what is absent. */
async function expectPanelRequestOnlyReads(): Promise<void> {
  await expect(panelCreateApiRequest()).toBeVisible();
  await expect(panelHeaders().locator('.dt-kv-row').first()).toBeVisible();
  await expect(panelCreateRow()).toHaveCount(0);
  await expect(panelAddHeader()).toHaveCount(0);
  await expect(panelRowOverride()).toHaveCount(0);
}

/** The shown request's Headers tab as who may make a rule finds it. */
async function expectPanelRequestMakesRules(): Promise<void> {
  await expect(panelCreateRow().locator('button')).toHaveText(['Redirect ▾', 'Override query params', 'More ▾']);
  await expect(panelAddHeader()).toHaveCount(2);
  await expect(panelRowOverride()).not.toHaveCount(0);
}

/** Open a create from the Headers tab's row: a press opens its window. */
async function openPanelCreateWindow(): Promise<void> {
  await panelCreateRow()
    .locator('button')
    .filter({ hasText: /^Override query params$/ })
    .click();
  await expect(panelRulePopover()).toBeVisible();
}

/** The body the server holds for the team's answer rule. */
async function answerAtTheServer(): Promise<string> {
  const { rule } = (await server.callTool('rules_get', { uid: answerRuleUid })) as {
    rule: { action: { responseBody: string } };
  };
  return rule.action.responseBody;
}

async function makeJohn(role: 'viewer' | 'owner'): Promise<void> {
  const [granted] = await server.adminOverWire([
    { type: 'oh.daemon.users.grant', userId: johnId, workspaceId: teamWorkspaceId, role },
  ]);
  expect(granted.payload).toEqual({ ok: true, updated: true });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'read-only' });
  for (const [name, published] of [
    [RULE_NAME, true],
    [DRAFT_RULE_NAME, false],
  ] as const) {
    await server.callTool('rules_create', {
      rule: {
        name,
        type: 'header',
        enabled: true,
        published,
        conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
        action: {
          requestHeaders: [{ operation: 'override', headerName: 'X-Team', value: 'one' }],
          responseHeaders: [],
        },
      },
    });
  }
  // A third rule, over what the playground's own tab asks, its header's value the workspace's variable: the
  // DevTools panel lists that tab's requests, and the rule's window there holds the reference.
  await server.callTool('rules_create', {
    rule: {
      name: REGION_RULE_NAME,
      type: 'header',
      enabled: true,
      published: true,
      conditions: [{ type: 'url-filter', values: [`${PLAYGROUND_URL}*`] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Team-Region', value: `{{${WORKSPACE_VARIABLE}}}` }],
        responseHeaders: [],
      },
    },
  });
  // A fourth rule, over the playground's echo: its window in the DevTools panel opens the rule's document.
  const answerRule = (await server.callTool('rules_create', {
    rule: {
      name: ANSWER_RULE_NAME,
      type: 'response',
      enabled: true,
      published: true,
      conditions: [{ type: 'url-filter', values: [`${ECHO_URL}*`] }],
      action: {
        responseSource: 'network',
        statusCode: 0,
        contentType: '',
        bodyType: 'static',
        responseBody: ANSWER_BODY,
        responseHeaders: {},
        resourceType: 'rest',
      },
    },
  })) as { rule: { uid: string } };
  answerRuleUid = answerRule.rule.uid;
  const listed = (await server.callTool('rules_list', {})) as {
    workspaceId: string;
    rules: Array<{ uid: string; name: string }>;
  };
  teamWorkspaceId = listed.workspaceId;
  ruleUid = listed.rules.find((rule) => rule.name === RULE_NAME)?.uid ?? '';
  draftRuleUid = listed.rules.find((rule) => rule.name === DRAFT_RULE_NAME)?.uid ?? '';

  // A request whose body is GraphQL, so its menu can offer the convert; a workflow, so one can be attached to,
  // whose one capture is a live variable, so the Live Variables page has a row.
  const saved = (await server.callTool('requests_save', {
    request: {
      name: TEAM_REQUEST_NAME,
      method: 'POST',
      url: 'https://api.openheaders.io/graphql',
      body: { type: 'graphql', content: 'query { users { id } }' },
    },
  })) as { request: { uid: string } };
  requestUid = saved.request.uid;
  await server.callTool('workflows_save', {
    workflow: {
      name: WORKFLOW_NAME,
      steps: [{ id: 'users', requestUid, captures: [{ name: 'body', extractor: { kind: 'whole-body' } }] }],
    },
    exposes: [{ name: LIVE_VARIABLE_NAME, stepId: 'users', captureName: 'body' }],
  });
  // A request that can be sent and answered, so its response has a menu.
  const echo = (await server.callTool('requests_save', {
    request: { name: ECHO_REQUEST_NAME, method: 'GET', url: ECHO_URL },
  })) as { request: { uid: string } };
  echoRequestUid = echo.request.uid;
  // A variable the workspace keeps, a published workflow whose run answers so its live variable can hold a
  // value, and a request that names both beside a name nobody has defined.
  await server.callTool('variables_set', { name: WORKSPACE_VARIABLE, value: 'eu' });
  await server.callTool('workflows_save', {
    workflow: {
      name: ECHO_WORKFLOW_NAME,
      published: true,
      steps: [
        { id: 'echo', requestUid: echoRequestUid, captures: [{ name: 'body', extractor: { kind: 'whole-body' } }] },
      ],
    },
    exposes: [{ name: 'teamEcho', stepId: 'echo', captureName: 'body' }],
  });
  const variablesRequest = (await server.callTool('requests_save', {
    request: { name: VARIABLES_REQUEST_NAME, method: 'GET', url: VARIABLES_REQUEST_URL },
  })) as { request: { uid: string } };
  variablesRequestUid = variablesRequest.request.uid;
  // A request whose form-data body holds one File row, so its cell has a menu.
  const uploadRequest = (await server.callTool('requests_save', {
    request: {
      name: UPLOAD_REQUEST_NAME,
      method: 'POST',
      url: 'https://api.openheaders.io/uploads',
      body: {
        type: 'multipart',
        multipartParts: [{ kind: 'file', uid: 'teamfile', name: 'attachment', fileRefs: [] }],
      },
    },
  })) as { request: { uid: string } };
  uploadRequestUid = uploadRequest.request.uid;
  // A request under OAuth 2.0, so its Authorization tab draws the form that gets a token.
  const tokenRequest = (await server.callTool('requests_save', {
    request: {
      name: TOKEN_REQUEST_NAME,
      method: 'GET',
      url: 'https://api.openheaders.io/profile',
      auth: {
        type: 'oauth2',
        credentialRef: 'oauth2-cred-teamtoken',
        flow: 'client-credentials',
        tokenEndpoint: 'https://auth.openheaders.io/oauth/token',
        clientId: 'team-client',
        scopes: [],
      },
    },
  })) as { request: { uid: string } };
  tokenRequestUid = tokenRequest.request.uid;

  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: teamWorkspaceId, role: 'viewer' }],
    },
  ]);
  const payload = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  johnId = payload.userId ?? '';
});

test.afterAll(async () => {
  await session?.context.close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test("a member who may only read opens the team's rule: no Save, and the line under the header", async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
  workbench = new WorkbenchPage(page);
  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);

  // No tab is open yet: the empty editor offers what a reader may make, and no import.
  await expect(emptyEditorOffers()).toHaveText(['Create API request', 'Create variable']);

  const rulesSection = page.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  if ((await rulesSection.getAttribute('aria-expanded')) !== 'true') await rulesSection.click();
  await page.locator('[data-item-id^="col-"]').filter({ hasText: COLLECTION_NAME }).click();
  await page.locator(`[data-item-id="rule-${ruleUid}"]`).click();

  await expect(readOnlyLine()).toHaveCount(1);
  await expect(headerValue()).toHaveText('one');
  await expect(saveButton()).toHaveCount(0);
});

test("a change stays the draft's own: the tab keeps its dot and the save shortcut writes nothing", async () => {
  await headerValue().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText('-two');
  await expect(headerValue()).toHaveText('one-two');
  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);

  await page.keyboard.press('ControlOrMeta+s');

  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);
  expect(await valueAtTheServer()).toBe('one');
});

test('closing the changed tab asks whether to close, and names no Save', async () => {
  await ruleTab().locator('.rules-tab-close').click();

  const prompt = page.getByRole('dialog').filter({ hasText: 'Close this tab?' });
  await expect(prompt).toContainText(`${RULE_NAME} has changes that are not saved.`);
  await expect(prompt.getByRole('button', { name: 'Close tab', exact: true })).toBeVisible();
  await expect(prompt.getByRole('button', { name: /Save/ })).toHaveCount(0);

  await prompt.getByRole('button', { name: 'Cancel', exact: true }).click();

  await expect(prompt).toHaveCount(0);
  await expect(headerValue()).toHaveText('one-two');
});

test('the sidebar holds no control that writes: one "+", a menu that only exports, keys and a drag that do nothing', async () => {
  // Every section unfolded, so an empty one shows what it offers.
  const folded = page.locator('.rules-sidebar-section[aria-expanded="false"]').filter({ visible: true });
  for (let left = await folded.count(); left > 0; left -= 1) await folded.first().click();

  await expect(sectionAdds()).toHaveCount(1);
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible();
  await expect(emptySectionCreates()).toHaveCount(0);
  await expect(draggableRule(ruleUid)).toHaveCount(0);

  await sidebarRule(ruleUid).click();
  await page.keyboard.press('F2');
  await page.keyboard.press('Delete');

  const menu = await openRowMenu(ruleUid);
  await expect(menu.getByRole('menuitem', { name: /Export…$/ })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Rename$/ })).toHaveCount(0);
  await expect(menu.getByRole('menuitem', { name: /Delete$/ })).toHaveCount(0);
  await closeMenu();

  // The two keys pressed above have had their time.
  await expect(renameField()).toHaveCount(0);
  await expect(deletePrompt()).toHaveCount(0);
  await expect(sidebarRule(ruleUid)).toHaveCount(1);
});

test('the tab strip\'s "+" offers every request kind and no rule: an HTTP request\'s new tab closes untouched with no prompt, and asks once typed in', async () => {
  let kinds = await openCreateFamily(/Create API Request/);
  await expect(page.getByRole('menuitem', { name: /Create Rule/ })).toHaveCount(0);
  await expect(kinds.getByRole('menuitem')).toHaveText([/HTTP/, /gRPC/, /WebSocket/, /Socket\.IO/, /MQTT/, /GraphQL/]);
  await kinds.getByRole('menuitem', { name: /HTTP/ }).click();
  await expect(newRequestTab()).toHaveCount(1);
  await expect(requestUrl()).toBeVisible();

  await newRequestTab().locator('.rules-tab-close').click();

  // A prompt would hold the tab open.
  await expect(newRequestTab()).toHaveCount(0);

  kinds = await openCreateFamily(/Create API Request/);
  await kinds.getByRole('menuitem', { name: /HTTP/ }).click();
  await requestUrl().click();
  await page.keyboard.insertText(REQUEST_URL);
  await expect(requestUrl()).toHaveText(REQUEST_URL);

  await newRequestTab().locator('.rules-tab-close').click();

  const prompt = page.getByRole('dialog').filter({ hasText: 'Close this tab?' });
  await expect(prompt).toContainText('New Request has changes that are not saved.');
  await expect(prompt.getByRole('button', { name: /Save/ })).toHaveCount(0);
  await prompt.getByRole('button', { name: 'Close tab', exact: true }).click();
  await expect(newRequestTab()).toHaveCount(0);
});

test("an unpublished rule's tab closes as a saved rule's does: no prompt, nothing to discard", async () => {
  await sidebarRule(draftRuleUid).click();
  await expect(draftRuleTab()).toHaveCount(1);
  await expect(readOnlyLine()).toHaveCount(1);

  await draftRuleTab().locator('.rules-tab-close').click();

  // A prompt would hold the tab open.
  await expect(draftRuleTab()).toHaveCount(0);
  await expect(sidebarRule(draftRuleUid)).toHaveCount(1);

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test("nothing is offered to make: no Add Rule on the collection's Overview, no new environment in the top bar's list or the Variables window", async () => {
  await collectionTab().click();
  await expect(overview().getByRole('option')).toHaveCount(4);
  await expect(addRule()).toHaveCount(0);

  await environmentList().click();
  await expect(listEntry('Vault')).toBeVisible();
  await expect(listEntry('Create new environment')).toHaveCount(0);
  await closeMenu();

  if (!(await variablesWindow().isVisible())) await page.getByRole('tab', { name: 'Variable Scope' }).click();
  await expect(variablesWindow()).toContainText('No environment');
  await expect(variablesWindowCreate()).toHaveCount(0);

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test("an open tab holds nothing that writes at once: the rule's switch greyed, no Save as User Template, a name that is plain text, no Pause on the collection", async () => {
  await expect(enabledSwitch()).toBeDisabled();
  await expect(enabledSwitch()).toHaveAttribute('aria-checked', 'true');
  expect(await moreActions()).not.toContain(SAVE_AS_TEMPLATE);
  await expect(page.locator('.rules-statusbar')).toContainText(RULE_NAME);
  await expect(editableName()).toHaveCount(0);

  await collectionTab().click();
  await expect(overview().getByRole('option')).toHaveCount(4);
  await expect(pauseButton()).toHaveCount(0);
  await expect(page.locator('.rules-statusbar')).toContainText(COLLECTION_NAME);
  await expect(editableName()).toHaveCount(0);

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test("a request's tab holds nothing that writes at once: no Convert to GraphQL request in its menu, Create workflow attaches alone, a script's menu has no Save to Package Library, the response of a request they send has no Save Response, a form-data file row with no file listed has its menu button greyed, a request under OAuth 2.0 has no Get new access token, and a variable's card saves nothing the team keeps", async () => {
  if (!(await sidebarRequest().isVisible())) await requestCollection().click();
  await sidebarRequest().click();
  await expect(createWorkflow()).toBeVisible();
  await expect(readOnlyLine()).toHaveCount(1);

  const menu = await moreActions();
  expect(menu).toContain('Copy as cURL');
  expect(menu).not.toContain(CONVERT_TO_GRAPHQL);

  await expect(await openCreateWorkflow()).toHaveText([ATTACH_TO_WORKFLOW]);
  await expect(listEntry(ATTACH_TO_WORKFLOW)).toBeEnabled();
  await closeMenu();

  // A script's draft is theirs to write: over a selection its menu sets a variable and saves no package.
  await workbench.openEditorTab(/Scripts/);
  await workbench.selectScriptRail('Before request');
  await fillCode(SCRIPT_LINE);
  await openScriptMenu();
  await expect(scriptMenuEntry(SAVE_TO_PACKAGE)).toHaveCount(0);
  await closeScriptMenu();

  // The send is the device's own: it answers, and the response's menu saves nothing.
  await sidebarEchoRequest().click();
  await expect(readOnlyLine()).toHaveCount(1);
  await sendButton().click();
  await expect(responseStatus()).toContainText('200', { timeout: 15_000 });
  await responseMenu().click();
  await expect(menuLabel(COPY_BODY)).toBeVisible();
  await expect(menuLabel(SAVE_RESPONSE)).toHaveCount(0);
  await closeMenu();

  // Its place button lists this browser and the desktop app, and no server: one opens no send for a reader.
  await openPlacePicker();
  await expect(placeRow('desktop-app')).toHaveCount(1);
  await expect(placeRow('workspace-server')).toHaveCount(0);
  await closePlacePicker();

  // A form-data body's File row, no file listed: its menu would hold nothing, so its button is greyed.
  await sidebarUploadRequest().click();
  await expect(readOnlyLine()).toHaveCount(1);
  await workbench.openEditorTab(/Body/);
  await expect(selectFiles()).toBeDisabled();

  // A request under OAuth 2.0: the form is drawn, its Discover with it, and nothing at its end gets a token.
  await sidebarTokenRequest().click();
  await expect(readOnlyLine()).toHaveCount(1);
  await workbench.openEditorTab(/Authorization/);
  await expect(discoverButton()).toBeVisible();
  await expect(tokenActions()).toHaveCount(0);

  // The workspace's variable is shown, greyed, with no Save; a new variable goes to the Vault alone, from
  // an undefined name's card and from "Set as variable".
  await sidebarVariablesRequest().click();
  await expect(readOnlyLine()).toHaveCount(1);
  await openCard(WORKSPACE_VARIABLE);
  await expect(variableCard()).toContainText('Workspace');
  await expect(cardValue()).toHaveValue('eu');
  await expect(cardSave()).toHaveCount(0);
  await closeCard();
  // The live variable's card says its workflow has not run, and holds no Run: an owner runs it from there.
  await openCard(LIVE_REFERENCE);
  await expect(liveCard().getByTestId('oh-live-reference-line')).toHaveText(NOT_RUN_LINE);
  await expect(liveCard().getByTestId('oh-live-reference-run')).toHaveCount(0);
  await closeCard();
  await openCard(UNDEFINED_VARIABLE);
  await expect(addTo()).toHaveText(/Add to: Vault/);
  expect(await placesOffered()).toEqual(['Vault']);
  await setAsVariable();
  await expect(addTo()).toHaveText(/Add to: Vault/);
  expect(await placesOffered()).toEqual(['Vault']);

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test("the Live Variables page holds no Delete, no Refresh and no New live variable: the live variable's row keeps its workflow and its Edit, and the workflow's own tab has no Run; the Package Library holds no New", async () => {
  await environmentList().click();
  await openMenus().getByText('Live', { exact: true }).click();
  await expect(tabNamed(LIVE_VARIABLES)).toHaveCount(1);

  await expect(liveVariableWorkflow()).toBeVisible();
  await expect(liveVariableControl('Edit')).toBeVisible();
  await expect(liveVariableControl('Refresh')).toHaveCount(0);
  await expect(liveVariableControl('Delete')).toHaveCount(0);
  await expect(newLiveVariable()).toHaveCount(0);

  // The row's workflow opens in a tab of its own: its schedule's word is there, and no Run.
  await liveVariableWorkflow().click();
  await expect(workflowTab()).toHaveCount(1);
  await expect(workflowSchedule()).toBeVisible();
  await expect(workflowRun()).toHaveCount(0);

  await page.locator('[data-item-id="script-packages-row"]').click();
  await expect(tabNamed(PACKAGE_LIBRARY)).toHaveCount(1);
  await expect(findPackages()).toBeVisible();
  await expect(newPackage()).toHaveCount(0);

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test("nothing around the workspace writes it: no Add in Settings' Workspace Certificates, no upload and no Clear all around Settings' Files, no Import in the top bar's workspace list, and in the Workspace Manager a row with no grip, no colour to pick, no Rename and no Delete, beside their own browser's row that keeps them all", async () => {
  await openSettingsOn(CERTIFICATES_SETTING);
  await expect(settingsRow(CERTIFICATES_SETTING)).toContainText('No trusted certificates yet');
  await expect(addCertificate()).toHaveCount(0);
  await closeSettingsWindow();

  await openSettingsOn(FILES_SETTING);
  await expect(filesListButton('Export manifest')).toBeVisible();
  await expect(filesListButton('Upload…')).toHaveCount(0);
  await expect(filesListButton('Clear all')).toHaveCount(0);
  await closeSettingsWindow();

  await openWorkspaceList();
  await expect(workspaceListEntry('Export')).toBeVisible();
  await expect(workspaceListEntry('Import')).toHaveCount(0);
  await workspaceListEntry('Manage workspaces').click();
  await expect(tabNamed(WORKSPACES)).toHaveCount(1);

  // Duplicate stays: its copy is a new workspace, made where they may make one.
  await expect(rowControl(teamRow(), DUPLICATE_WORKSPACE)).toBeVisible();
  await expect(newWorkspace()).toBeVisible();
  for (const control of ROW_WRITES) {
    await expect(rowControl(teamRow(), control), control).toHaveCount(0);
    await expect(rowControl(ownRow(), control), control).toBeVisible();
  }

  // Back on the team's rule, its draft as it was left.
  await ruleTab().click();
  await expect(headerValue()).toHaveText('one-two');
});

test('the popup and the side panel offer nothing to make: every way in and the Active switch, no New rule, no Add request, no plus beside Workflows, no Import in the workspace list; the onboarding page no create and no invitation to migrate', async () => {
  for (const file of SURFACES) {
    const surface = await openSurface(file);
    await expectSurfaceOnlyReads(surface);
    await closeSurface(surface);
  }
  await expectOnboardingOnlyReads();
});

test("the DevTools panel shares nothing that writes: no Import in its workspace list, no Create new environment in its environment list, no upload and no Clear all around Settings' Files, and on a rule's reference a card with the workspace's value greyed and no Save", async () => {
  await openPanel();
  await expectPanelOnlyReads('eu', []);
  await page.bringToFront();
});

test("the DevTools panel's own rule window and rule document save nothing: a rule's window with its switch greyed, no Save and the line, a rule's document with no Save and the line, a change typed there a draft the save key does not write, and a close that names no Save", async () => {
  await panel.bringToFront();
  await showPanelRules();
  await openPanelRuleWindow(REGION_RULE_NAME);
  await expectPanelRuleWindowOnlyReads();
  await closePanelRuleWindow();

  // The answer rule's window opens the rule's document, in a tab of the panel.
  await openPanelRuleWindow(ANSWER_RULE_NAME);
  await expectPanelRuleWindowOnlyReads();
  // On its first open the window's body editor is still loading, and moves the window's foot as it comes in: a
  // press before the body is drawn goes down on the button and comes up off it.
  await expect(panelRuleWindow().locator('.view-lines')).toContainText('"answer"');
  await panelRuleWindow().getByRole('button', { name: 'Open in tab', exact: true }).click();
  await expect(panelRuleWindow()).toHaveCount(0);
  await expectPanelDocumentOnlyReads();

  // The body is theirs to type over: in Raw, where a line is kept as typed.
  await panelDocument().locator('.ant-segmented-item').filter({ hasText: 'Raw' }).click();
  await panelDocumentBody().click();
  await panel.keyboard.press('ControlOrMeta+a');
  await panel.keyboard.press('Backspace');
  await panel.keyboard.insertText(ANSWER_DRAFT);
  // The insert opens the editor's suggestions.
  await panel.keyboard.press('Escape');
  await expect(panelDocumentBody().locator('.view-lines')).toHaveText(ANSWER_DRAFT);
  await expect(panelDocumentDot()).toHaveCount(1);

  await panel.keyboard.press('ControlOrMeta+s');

  await expect(panelDocumentDot()).toHaveCount(1);
  expect(await answerAtTheServer()).toBe(ANSWER_BODY);

  await askToClosePanelDocument();
  await expect(panelClosePromptSave()).toHaveCount(0);
  await keepPanelDocumentOpen();
  await page.bringToFront();
});

test("the DevTools panel offers no road to a new rule: a request's Headers tab with no create row, no Add Header and no Override on a header's row, and its hand-off to the API client kept", async () => {
  await panel.bringToFront();
  await showPanelRequest();
  await expectPanelRequestOnlyReads();
  await page.bringToFront();
});

test('made an owner while the tab is open: Save, no line, and the kept draft saves', async () => {
  // The shortcut pressed some legs ago has had its time: the server still holds what it held.
  expect(await valueAtTheServer()).toBe('one');

  await makeJohn('owner');

  await expect(saveButton()).toBeVisible({ timeout: 10_000 });
  await expect(readOnlyLine()).toHaveCount(0);
  await expect(headerValue()).toHaveText('one-two');
  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);

  await headerValue().click();
  await page.keyboard.press('ControlOrMeta+s');

  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(0);
  await expect.poll(valueAtTheServer, { timeout: 10_000 }).toBe('one-two');
});

test('made an owner, the controls are back: a "+" in the Rules section, Rename and Delete in the menu and on the keys, a row that drags', async () => {
  const rulesSection = page.locator('.rules-sidebar-section').filter({ hasText: /RULES$/ });
  await expect(rulesSection.locator('.anticon-plus')).toHaveCount(1);
  await expect(emptySectionCreates().first()).toBeVisible();
  await expect(draggableRule(ruleUid)).toHaveCount(1);

  const menu = await openRowMenu(ruleUid);
  await expect(menu.getByRole('menuitem', { name: /Rename$/ })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Delete$/ })).toBeVisible();
  await closeMenu();

  await sidebarRule(ruleUid).click();
  await page.keyboard.press('F2');
  await expect(renameField()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(renameField()).toHaveCount(0);

  await sidebarRule(ruleUid).click();
  await page.keyboard.press('Delete');
  await expect(deletePrompt()).toBeVisible();
  await deletePrompt().getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(deletePrompt()).toHaveCount(0);
  await expect(sidebarRule(ruleUid)).toHaveCount(1);
});

test("made an owner, what makes a thing is back: Add Rule on the collection's Overview, a new environment in the top bar's list and the Variables window", async () => {
  await collectionTab().click();
  await expect(overview().getByRole('option')).toHaveCount(4);
  await expect(addRule()).toBeVisible();

  await environmentList().click();
  await expect(listEntry('Vault')).toBeVisible();
  await expect(listEntry('Create new environment')).toBeVisible();
  await closeMenu();

  await expect(variablesWindow()).toContainText('No environment');
  await expect(variablesWindowCreate()).toBeVisible();
});

test("made an owner, an open tab's controls are back: Pause on the collection, a name that can be edited, Save as User Template, a switch that flips the rule", async () => {
  await expect(pauseButton()).toHaveText('Pause');
  await expect(editableName()).toHaveText(COLLECTION_NAME);

  await ruleTab().click();
  await expect(editableName()).toHaveText(RULE_NAME);
  expect(await moreActions()).toContain(SAVE_AS_TEMPLATE);

  await expect(enabledSwitch()).toBeEnabled();
  await enabledSwitch().click();
  await expect.poll(enabledAtTheServer, { timeout: 10_000 }).toBe(false);
  await enabledSwitch().click();
  await expect.poll(enabledAtTheServer, { timeout: 10_000 }).toBe(true);
});

test("made an owner, a request's controls are back: Convert to GraphQL request, Create new workflow, Save to Package Library on the script they drafted as a reader, Save Response on the response they sent as a reader, an import in every list of a new GraphQL and a new gRPC request, an upload and a bin in a form-data file row's menu, Get new access token on a request under OAuth 2.0, and a variable's card that saves the workspace's value and an environment's, lists every place and overrides a live variable", async () => {
  await tabNamed(TEAM_REQUEST_NAME).click();
  await expect(createWorkflow()).toBeVisible();
  await expect(readOnlyLine()).toHaveCount(0);
  expect(await moreActions()).toContain(CONVERT_TO_GRAPHQL);
  await expect(await openCreateWorkflow()).toHaveText([CREATE_NEW_WORKFLOW, ATTACH_TO_WORKFLOW]);
  await closeMenu();

  // The script drafted as a reader is still there: its menu makes a package of it, then appends it to that package.
  let saveTo = await openSaveToPackage();
  await saveTo.getByRole('button', { name: 'New Package' }).click();
  await saveTo.getByLabel('New package name').fill(SNIPPETS_PACKAGE_NAME);
  await saveTo.getByRole('button', { name: 'Create' }).click();
  await expect(notice(`Package “${SNIPPETS_PACKAGE_NAME}” created`)).toBeVisible();
  await expect(saveTo).toHaveCount(0);
  saveTo = await openSaveToPackage();
  await saveTo.getByRole('button', { name: SNIPPETS_PACKAGE_NAME, exact: true }).click();
  await expect(notice(`Saved to “${SNIPPETS_PACKAGE_NAME}”`)).toBeVisible();
  await expect(saveTo).toHaveCount(0);
  await page.locator('[data-item-id="script-packages-row"]').click();
  await workbench.packageRow(SNIPPETS_PACKAGE_NAME).click();
  await expect
    .poll(async () => (await workbench.monacoText(0)).replace(/\s+/g, ' ').trim())
    .toBe(`${SCRIPT_LINE} ${SCRIPT_LINE}`);
  // Both answers gone before the leg goes on: a press under one waits, and lands as it leaves.
  await expect(notices()).toHaveCount(0, { timeout: 10_000 });

  // The response sent as a reader is still shown: saved, it is listed under its request and opens in a tab.
  await echoRequestTab().click();
  await expect(responseStatus()).toContainText('200');
  // Its place button lists the team's server too.
  await openPlacePicker();
  await expect(placeRow('workspace-server')).toHaveCount(1);
  await closePlacePicker();
  await responseMenu().click();
  await expect(menuLabel(COPY_BODY)).toBeVisible();
  await menuLabel(SAVE_RESPONSE).click();
  await expect(savedExample()).toHaveCount(1);
  await expect(savedExampleTab()).toHaveCount(1);

  await addRequest('GraphQL', GRAPHQL_REQUEST_NAME);
  await expect(emptyExplorer().getByTestId('graphql-explorer-spec')).toBeVisible();
  await expect(emptyExplorer().getByTestId('graphql-explorer-import')).toBeVisible();
  await editorPane('Schema').click();
  await expect(schemaPane().getByText('OR', { exact: true })).toBeVisible();
  await expect(schemaPane().getByTestId('graphql-schema-import')).toBeVisible();

  await addRequest('gRPC', GRPC_REQUEST_NAME);
  let list = await openList('grpc-method-select');
  await expect(list.locator('.ant-select-item-option')).toHaveText([
    `${IMPORT_PROTO}Select a .proto file from your computer.`,
  ]);
  await closeList();
  await editorPane('Spec').click();
  // The import stands under the spec box; the box itself lists no spec yet.
  await expect(page.getByTestId('grpc-spec-tab-import').filter({ visible: true })).toHaveText(IMPORT_PROTO);
  list = await openList('grpc-spec-select');
  await expect(list.locator('.ant-select-item-option')).toHaveCount(0);
  await closeList();

  // The File row's menu uploads: two files in one pick, the browser's own chooser answered here. Taken off the
  // row, both are listed, each with its bin: one is binned, the other picked and taken off again, so it stays.
  await uploadRequestTab().click();
  await expect((await openFileMenu()).getByRole('menuitem')).toHaveText([NEW_FILE]);
  const chooser = page.waitForEvent('filechooser');
  await listEntry(NEW_FILE).click();
  await (await chooser).setFiles(
    [BINNED_FILE, KEPT_FILE].map((name) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(`${name}\n`) })),
  );
  await expect(fileChip(KEPT_FILE)).toHaveCount(1, { timeout: 10_000 });
  await removeChip(BINNED_FILE);
  await removeChip(KEPT_FILE);
  await expect(await openFileMenu()).toContainText(UPLOADED_FILES);
  await listEntry(BINNED_FILE).hover();
  await fileBin(BINNED_FILE).click();
  await expect(listEntry(BINNED_FILE)).toHaveCount(0, { timeout: 10_000 });
  await expect(fileBin(KEPT_FILE)).toHaveCount(1);
  await listEntry(KEPT_FILE).click();
  await expect(fileChip(KEPT_FILE)).toHaveCount(1);
  await expect(openMenus()).toHaveCount(0);
  await removeChip(KEPT_FILE);

  // The OAuth 2.0 form opened as a reader has its Get new access token.
  await tokenRequestTab().click();
  await expect(discoverButton()).toBeVisible();
  await expect(getNewAccessToken()).toBeVisible();

  // The workspace's value is typed over and saved, by the Save a reader's card did not have.
  await variablesRequestTab().click();
  await openCard(WORKSPACE_VARIABLE);
  await expect(cardField()).toHaveText('eu');
  await typeAndSave('-west');
  await expect.poll(workspaceValueAtTheServer, { timeout: 10_000 }).toBe('eu-west');

  // The team gains an environment: picked, its variable's card saves too.
  const made = (await server.callTool('environments_create', {
    name: ENVIRONMENT_NAME,
    variables: [{ name: ENVIRONMENT_VARIABLE, value: 'api.openheaders.io' }],
  })) as { environment: { uid: string } };
  await expect(page.locator(`[data-item-id="env-${made.environment.uid}"]`).first()).toBeVisible({
    timeout: 10_000,
  });
  await environmentList().click();
  await listEntry(ENVIRONMENT_NAME).click();
  await openCard(ENVIRONMENT_VARIABLE);
  await expect(variableCard()).toContainText(`Environment · ${ENVIRONMENT_NAME}`);
  await expect(cardField()).toHaveText('api.openheaders.io');
  await typeAndSave('.test');
  await expect.poll(environmentValueAtTheServer, { timeout: 10_000 }).toBe('api.openheaders.io.test');

  // A new variable may go to every place, from an undefined name's card and from "Set as variable".
  await openCard(UNDEFINED_VARIABLE);
  expect(await placesOffered()).toEqual(['Environment', 'Collection', 'Workspace', 'Vault']);
  await setAsVariable();
  expect(await placesOffered()).toEqual(['Environment', 'Collection', 'Workspace', 'Vault']);

  // The live variable's workflow runs, and its value is typed over by hand.
  await openCard(LIVE_REFERENCE);
  await liveCard().getByTestId('oh-live-reference-run').click();
  await expect(liveCard().getByTestId('oh-live-reference-value')).toHaveText(MASKED, { timeout: 15_000 });
  await liveCard().getByTestId('oh-live-reference-override').click();
  await expect(liveCard().locator('[contenteditable="true"]')).toBeFocused();
  await page.keyboard.insertText('held-by-hand');
  await liveCard().getByTestId('oh-live-reference-save').click();
  await expect(liveCard()).toHaveCount(0);
  await openCard(LIVE_REFERENCE);
  await expect(liveCard().getByTestId('oh-live-reference-line')).toHaveText(OVERRIDDEN_LINE);
  await expect(liveCard().getByTestId('oh-live-reference-clear-override')).toBeVisible();
  await closeCard();
});

test("made an owner, three pages' controls are back: New live variable, Refresh and Delete on the live variable's row and Run in its workflow's tab, New in the Package Library and Delete on the package it makes, Generate Collection on a new spec, Update on the collection it makes", async () => {
  await workflowTab().click();
  await expect(workflowSchedule()).toBeVisible();
  await expect(workflowRun()).toBeVisible();

  await tabNamed(LIVE_VARIABLES).click();
  await expect(liveVariableControl('Refresh')).toBeVisible();
  await expect(liveVariableControl('Delete')).toBeVisible();
  await expect(newLiveVariable()).toBeVisible();

  await page.locator('[data-item-id="script-packages-row"]').click();
  await newPackage().click();
  await packageName().fill(PACKAGE_NAME);
  await fillCode('module.exports = { one: 1 };');
  await page.getByRole('button', { name: 'Save', exact: true }).filter({ visible: true }).click();
  await expect(packageDelete()).toBeVisible();

  await page.getByTestId('sidebar-create-spec').click();
  await openMenus()
    .getByRole('menuitem', { name: /OpenAPI 3\.1/ })
    .click();
  await nameAsMade(/^New Specification/, SPEC_NAME);
  await fillCode(SPEC_TEXT);
  await saveSpec();

  await generateCollection().click();
  await expect(page.getByTestId('spec-generate-name')).toHaveValue(GENERATED_COLLECTION_NAME);
  await page.getByTestId('spec-generate-confirm').click();
  await expect(collectionsButton()).toHaveText('Collections (1)');

  // In step with its spec, the collection's Update is there and greyed.
  const list = await openCollections();
  await expect(list).toContainText(GENERATED_COLLECTION_NAME);
  await expect(collectionInSync()).toBeVisible();
  await expect(collectionUpdate()).toBeDisabled();
  await expect(generateCollection()).toBeVisible();
  await closeCollections();

  // The spec changed: the collection's mark turns, and Update can be pressed.
  await fillCode(SPEC_TEXT_CHANGED);
  await saveSpec();
  await openCollections();
  await expect(collectionChanged()).toBeVisible();
  await expect(collectionUpdate()).toBeEnabled();
  await closeCollections();
});

test("made an owner, what writes the workspace from around it is back: Add in Workspace Certificates, a name to edit and a bin on the file they kept in Settings' Files, an upload that lands in that list and Clear all under it, Import in the top bar's workspace list, and a grip, a colour to pick, Rename and Delete on the team's row", async () => {
  // A browser verifies with its own trust store: the button is back, and greyed for everyone here.
  await openSettingsOn(CERTIFICATES_SETTING);
  await expect(addCertificate()).toBeDisabled();
  await closeSettingsWindow();

  await openSettingsOn(FILES_SETTING);
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: /Download$/ })).toBeVisible();
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: 'Rename file', exact: true })).toBeVisible();
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: 'delete', exact: true })).toBeVisible();
  await expect(filesListButton('Clear all')).toBeVisible();
  // The upload lands in the list of the workspace this tab shows; the browser's own chooser is answered here.
  const chooser = page.waitForEvent('filechooser');
  await filesListButton('Upload…').click();
  await (await chooser).setFiles({
    name: SETTINGS_FILE,
    mimeType: 'text/plain',
    buffer: Buffer.from(`${SETTINGS_FILE}\n`),
  });
  await expect(listedFile(SETTINGS_FILE)).toHaveCount(1, { timeout: 10_000 });
  await closeSettingsWindow();

  await openWorkspaceList();
  await expect(workspaceListEntry('Import')).toBeVisible();
  await closeWorkspaceList();

  await tabNamed(WORKSPACES).click();
  for (const control of ROW_WRITES) await expect(rowControl(teamRow(), control), control).toBeVisible();
});

test("made an owner, the popup's and the side panel's side actions are back: New rule, which opens its palette, Add request, the plus beside Workflows, Import in the workspace list; the onboarding page's create and its invitation to migrate", async () => {
  for (const file of SURFACES) {
    const surface = await openSurface(file);
    await expect(surfaceNewRule(surface), file).toBeVisible();
    await expect(surfaceAddRequest(surface), file).toBeVisible();
    await expect(surfaceNewWorkflow(surface), file).toBeVisible();
    await expect(surfaceSideActions(surface), file).toHaveCount(3);

    await surfaceNewRule(surface).click();
    await expect(surfaceRulePalette(surface), file).toBeVisible();
    await surface.keyboard.press('Escape');
    await expect(surfaceRulePalette(surface), file).toBeHidden();

    await openSurfaceWorkspaceList(surface);
    await expect(surfaceListEntry(surface, 'Import'), file).toBeVisible();
    await closeSurfaceWorkspaceList(surface);
    await closeSurface(surface);
  }

  const onboarding = await openOnboardingOnRules();
  await expect(onboardingCreate(onboarding)).toHaveText('Create my first rule');
  await expect(onboardingMigrate(onboarding)).toBeVisible();
  await closeSurface(onboarding);
});

test("made an owner, the DevTools panel's shared controls are back with no reload: Import, Create new environment, an upload and Clear all around Settings' Files with a name to edit and a bin on each file, and a card whose value can be typed over, with its Save", async () => {
  await panel.bringToFront();
  await openSurfaceWorkspaceList(panel);
  await expect(surfaceListEntry(panel, 'Import')).toBeVisible();
  await closeSurfaceWorkspaceList(panel);

  await openPanelEnvironmentList();
  await expect(surfaceListEntry(panel, 'Create new environment')).toBeVisible();
  await closePanelEnvironmentList();

  await openPanelFiles();
  await expect(filesListButton('Upload…', panel)).toBeVisible();
  await expect(filesListButton('Clear all', panel)).toBeVisible();
  for (const filename of [KEPT_FILE, SETTINGS_FILE]) {
    await expect(listedFile(filename, panel).getByRole('button', { name: 'Rename file', exact: true })).toBeVisible();
    await expect(listedFile(filename, panel).getByRole('button', { name: 'delete', exact: true })).toBeVisible();
  }
  await closePanelFiles();

  // The value the owner saved from the workbench's card, in a field; the Save waits for a change.
  await openPanelCard();
  await expect(cardField(panel)).toHaveText('eu-west');
  await expect(cardSave(panel)).toBeVisible();
  await closePanelCard();
  await page.bringToFront();
});

test("made an owner, the DevTools panel's rule window and rule document save again with no reload: in a rule's window a switch free to move and a Save, no line, and in the document the draft typed as a reader, a Save, no line, a close that names its Save, and a save key that writes the draft", async () => {
  // The save key pressed as a reader has had its time: the server still holds the rule's own body.
  expect(await answerAtTheServer()).toBe(ANSWER_BODY);

  await panel.bringToFront();
  await showPanelRules();
  for (const name of [REGION_RULE_NAME, ANSWER_RULE_NAME]) {
    await openPanelRuleWindow(name);
    await expectPanelRuleWindowWrites();
    await closePanelRuleWindow();
  }

  await panelDocumentTab().click();
  await expect(panelDocumentBody().locator('.view-lines')).toHaveText(ANSWER_DRAFT);
  await expect(panelDocumentSave()).toBeEnabled();
  await expect(panelLine(panelDocument())).toHaveCount(0);

  // Closing it now names the Save a reader's prompt did not.
  await askToClosePanelDocument();
  await expect(panelClosePromptSave()).toBeVisible();
  await keepPanelDocumentOpen();

  await panelDocumentBody().click();
  await panel.keyboard.press('ControlOrMeta+s');

  await expect(panelDocumentDot()).toHaveCount(0);
  await expect.poll(answerAtTheServer, { timeout: 10_000 }).toBe(ANSWER_DRAFT);
  await page.bringToFront();
});

test("made an owner, the DevTools panel's roads to a new rule are back with no reload: the Headers tab's create row, Add Header on each section and an Override on a header's row, and a create's window with its Save and its link to the workbench", async () => {
  await panel.bringToFront();
  await showPanelRequest();
  await expectPanelRequestMakesRules();

  await openPanelCreateWindow();
  await expect(panelRuleSave()).toBeVisible();
  await expect(panelRuleWindowLink()).toBeVisible();
  await expect(panelLine(panelRuleWindow())).toHaveCount(0);
  await expect(panelRuleSwitch()).toHaveCount(0);
  await closePanelRuleWindow();
  await page.bringToFront();
});

test("an owner closing the unpublished rule's tab is offered Discard, and keeps the draft", async () => {
  await sidebarRule(draftRuleUid).click();
  await expect(draftRuleTab()).toHaveCount(1);
  // The unpublished rule's own value: the team's rule now holds "one-two".
  await expect(headerValue()).toHaveText('one');

  await draftRuleTab().locator('.rules-tab-close').click();

  const prompt = page.getByRole('dialog').filter({ hasText: 'Discard draft?' });
  await expect(prompt.getByRole('button', { name: 'Discard', exact: true })).toBeVisible();
  await prompt.getByRole('button', { name: 'Keep as draft', exact: true }).click();
  await expect(draftRuleTab()).toHaveCount(0);
  await expect(sidebarRule(draftRuleUid)).toHaveCount(1);
});

test("an owner's blank new rule closes with no prompt, whatever its type", async () => {
  for (const type of RULE_TYPES) {
    const types = await openCreateFamily(/Create Rule/);
    await expect(types.getByRole('menuitem')).toHaveCount(RULE_TYPES.length);
    await types.getByRole('menuitem').filter({ hasText: type }).click();
    await expect(newRuleTab(), type).toHaveCount(1);
    await expect(saveButton(), type).toBeVisible();

    await newRuleTab().locator('.rules-tab-close').click();

    // A prompt would hold the tab open.
    await expect(newRuleTab(), type).toHaveCount(0);
  }
});

test('made a reader again with the collection paused: Resume goes at once, and the Overview still says paused', async () => {
  await collectionTab().click();
  await pauseButton().click();
  await expect(pauseButton()).toHaveText('Resume');
  await expect(pausedCount()).toBeVisible();

  await makeJohn('viewer');

  await expect(pauseButton()).toHaveCount(0, { timeout: 10_000 });
  await expect(pausedCount()).toBeVisible();
  await expect(editableName()).toHaveCount(0);
});

test("a reader again, the requests hold no import, no convert, no Save to Package Library and no Save Response, a form-data file row's menu no upload and no bin, a request under OAuth 2.0 no Get new access token, what stood beside each stays, and a variable's card shows what the owner left with nothing to save or clear", async () => {
  await tabNamed(GRAPHQL_REQUEST_NAME).click();
  await editorPane('Query').click();
  await expect(emptyExplorer().getByTestId('graphql-explorer-spec')).toBeVisible();
  await expect(emptyExplorer().getByTestId('graphql-explorer-import')).toHaveCount(0);
  await editorPane('Schema').click();
  await expect(schemaPane().getByTestId('graphql-schema-introspect')).toBeVisible();
  await expect(schemaPane().getByText('OR', { exact: true })).toHaveCount(0);
  await expect(schemaPane().getByTestId('graphql-schema-import')).toHaveCount(0);

  // Each list opens, on nothing.
  await tabNamed(GRPC_REQUEST_NAME).click();
  let list = await openList('grpc-method-select');
  // The method list's own line, where the request writes no address: it offers nothing to press.
  await expect(list).toContainText('Enter the server address first.');
  await expect(list.locator('.ant-select-item-option')).toHaveCount(0);
  await closeList();
  await editorPane('Spec').click();
  await expect(page.getByTestId('grpc-spec-tab-import').filter({ visible: true })).toHaveCount(0);
  list = await openList('grpc-spec-select');
  await expect(list).toContainText('spec in this workspace yet.');
  await expect(list.locator('.ant-select-item-option')).toHaveCount(0);
  await closeList();

  await tabNamed(TEAM_REQUEST_NAME).click();
  await expect(createWorkflow()).toBeVisible();
  const menu = await moreActions();
  expect(menu).toContain('Copy as cURL');
  expect(menu).not.toContain(CONVERT_TO_GRAPHQL);
  await expect(await openCreateWorkflow()).toHaveText([ATTACH_TO_WORKFLOW]);
  await expect(listEntry(ATTACH_TO_WORKFLOW)).toBeEnabled();
  await closeMenu();

  // The script is still theirs to select: its menu sets a variable and saves no package.
  await openScriptMenu();
  await expect(scriptMenuEntry(SAVE_TO_PACKAGE)).toHaveCount(0);
  await closeScriptMenu();

  // The response is still shown and the example still listed; the menu saves no other.
  await echoRequestTab().click();
  await expect(responseStatus()).toContainText('200');
  await responseMenu().click();
  await expect(menuLabel(COPY_BODY)).toBeVisible();
  await expect(menuLabel(SAVE_RESPONSE)).toHaveCount(0);
  await closeMenu();
  await expect(savedExample()).toHaveCount(1);
  // The server's row is gone from its place button, the two places of this device kept.
  await openPlacePicker();
  await expect(placeRow('desktop-app')).toHaveCount(1);
  await expect(placeRow('workspace-server')).toHaveCount(0);
  await closePlacePicker();

  // The File row's menu lists the file the owner kept, with no upload and no bin; a pick and a chip's remove
  // are the draft's own, and stay.
  await uploadRequestTab().click();
  await expect(readOnlyLine()).toHaveCount(1);
  await expect(await openFileMenu()).toContainText(UPLOADED_FILES);
  await expect(listEntry(KEPT_FILE)).toBeVisible();
  await expect(listEntry(NEW_FILE)).toHaveCount(0);
  await listEntry(KEPT_FILE).hover();
  await expect(fileBin(KEPT_FILE)).toHaveCount(0);
  await listEntry(KEPT_FILE).click();
  await expect(fileChip(KEPT_FILE)).toHaveCount(1);
  await expect(openMenus()).toHaveCount(0);
  await removeChip(KEPT_FILE);
  await expect(selectFiles()).toBeEnabled();

  // The OAuth 2.0 form is still drawn, its Discover with it, and nothing at its end.
  await tokenRequestTab().click();
  await expect(discoverButton()).toBeVisible();
  await expect(tokenActions()).toHaveCount(0);

  // Both values as the owner left them, greyed, with no Save; a new variable goes to the Vault alone.
  await variablesRequestTab().click();
  await openCard(WORKSPACE_VARIABLE);
  await expect(cardValue()).toHaveValue('eu-west');
  await expect(cardSave()).toHaveCount(0);
  await closeCard();
  await openCard(ENVIRONMENT_VARIABLE);
  await expect(variableCard()).toContainText(`Environment · ${ENVIRONMENT_NAME}`);
  await expect(cardValue()).toHaveValue('api.openheaders.io.test');
  await expect(cardSave()).toHaveCount(0);
  await closeCard();
  await openCard(UNDEFINED_VARIABLE);
  expect(await placesOffered()).toEqual(['Vault']);

  // The override is said and shown masked as any value is, with no field to type in and nothing to clear.
  await openCard(LIVE_REFERENCE);
  await expect(liveCard().getByTestId('oh-live-reference-line')).toHaveText(OVERRIDDEN_LINE);
  await expect(liveCard().getByTestId('oh-live-reference-value')).toHaveText(MASKED);
  await expect(liveCard().locator('[contenteditable="true"]')).toHaveCount(0);
  await expect(liveCard().getByTestId('oh-live-reference-clear-override')).toHaveCount(0);
  await closeCard();
});

test("a reader again, three pages hold nothing that writes at once, runs or makes a thing: the spec's Collections list keeps its collection and its mark with no Update and no Generate Collection, the package has no Delete and its page no New, the live variable's row no Delete and no Refresh, its page no New live variable and its workflow's tab no Run", async () => {
  await tabNamed(SPEC_NAME).click();
  await expect(collectionsButton()).toHaveText('Collections (1)');
  await expect(generateCollection()).toHaveCount(0);
  const list = await openCollections();
  await expect(list).toContainText(GENERATED_COLLECTION_NAME);
  await expect(collectionChanged()).toBeVisible();
  await expect(collectionUpdate()).toHaveCount(0);
  await expect(generateCollection()).toHaveCount(0);
  await closeCollections();

  await tabNamed(PACKAGE_LIBRARY).click();
  await expect(packageName()).toHaveValue(PACKAGE_NAME);
  await expect(packageDelete()).toHaveCount(0);
  await expect(newPackage()).toHaveCount(0);

  await tabNamed(LIVE_VARIABLES).click();
  await expect(liveVariableControl('Edit')).toBeVisible();
  await expect(liveVariableControl('Refresh')).toHaveCount(0);
  await expect(liveVariableControl('Delete')).toHaveCount(0);
  await expect(newLiveVariable()).toHaveCount(0);

  await workflowTab().click();
  await expect(workflowSchedule()).toBeVisible();
  await expect(workflowRun()).toHaveCount(0);
});

test("a reader again, nothing around the workspace writes it: the team's row is bare, the top bar's workspace list has no Import, Settings' Files keeps the owner's files, each with its Download, a plain name and no bin, and Export manifest with no upload and no Clear all, and Workspace Certificates has no Add", async () => {
  await tabNamed(WORKSPACES).click();
  await expect(rowControl(teamRow(), DUPLICATE_WORKSPACE)).toBeVisible();
  for (const control of ROW_WRITES) await expect(rowControl(teamRow(), control), control).toHaveCount(0);

  await openWorkspaceList();
  await expect(workspaceListEntry('Export')).toBeVisible();
  await expect(workspaceListEntry('Import')).toHaveCount(0);
  await closeWorkspaceList();

  await openSettingsOn(FILES_SETTING);
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: /Download$/ })).toBeVisible();
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: 'Rename file', exact: true })).toHaveCount(0);
  await expect(listedFile(KEPT_FILE).getByRole('button', { name: 'delete', exact: true })).toHaveCount(0);
  await expect(listedFile(SETTINGS_FILE).getByRole('button', { name: /Download$/ })).toBeVisible();
  await expect(filesListButton('Export manifest')).toBeVisible();
  await expect(filesListButton('Upload…')).toHaveCount(0);
  await expect(filesListButton('Clear all')).toHaveCount(0);
  await closeSettingsWindow();

  await openSettingsOn(CERTIFICATES_SETTING);
  await expect(addCertificate()).toHaveCount(0);
  await closeSettingsWindow();
});

test('a reader again, the popup, the side panel and the onboarding page offer nothing to make', async () => {
  for (const file of SURFACES) {
    const surface = await openSurface(file);
    await expectSurfaceOnlyReads(surface);
    await closeSurface(surface);
  }
  await expectOnboardingOnlyReads();
});

test("a reader again, the DevTools panel's shared controls are gone with no reload: the owner's files listed with their Download, a plain name and no bin, and the card with the value the owner left, greyed, and no Save", async () => {
  await panel.bringToFront();
  await expectPanelOnlyReads('eu-west', [KEPT_FILE, SETTINGS_FILE]);
  await page.bringToFront();
});

test("a reader again, the DevTools panel's rule window and rule document save nothing with no reload: a rule's window with its switch greyed, no Save and the line, and the document with the body the owner saved, no Save and the line", async () => {
  await panel.bringToFront();
  await showPanelRules();
  for (const name of [REGION_RULE_NAME, ANSWER_RULE_NAME]) {
    await openPanelRuleWindow(name);
    await expectPanelRuleWindowOnlyReads();
    await closePanelRuleWindow();
  }

  await panelDocumentTab().click();
  await expectPanelDocumentOnlyReads();
  await expect(panelDocumentBody().locator('.view-lines')).toContainText('"draft"');
  await page.bringToFront();
});

test("a reader again, the DevTools panel's roads to a new rule are gone with no reload: a request's Headers tab with no create row, no Add Header and no Override on a header's row", async () => {
  await panel.bringToFront();
  await showPanelRequest();
  await expectPanelRequestOnlyReads();
  await page.bringToFront();
});

test("a create's window open in the DevTools panel when the role is taken keeps its fields, loses its Save and its link to the workbench and says the line, and the tab behind it loses its create row", async () => {
  await panel.bringToFront();
  await makeJohn('owner');
  await expect(panelCreateRow()).toBeVisible({ timeout: 10_000 });
  await openPanelCreateWindow();
  await expect(panelRuleSave()).toBeVisible();
  await expect(panelRuleWindowLink()).toBeVisible();

  await makeJohn('viewer');

  await expect(panelLine(panelRuleWindow())).toHaveCount(1, { timeout: 10_000 });
  await expect(panelRulePopover()).toBeVisible();
  await expect(panelRuleSave()).toHaveCount(0);
  await expect(panelRuleWindowLink()).toHaveCount(0);
  await expect(panelCreateRow()).toHaveCount(0);
  await closePanelRuleWindow();
  await page.bringToFront();
});

test('a window open when the role is taken closes, and nothing is made: Update, then Generate Collection', async () => {
  await tabNamed(SPEC_NAME).click();
  await makeJohn('owner');
  await expect(savedButton()).toBeVisible({ timeout: 10_000 });
  await openCollections();
  await collectionUpdate().click();
  await expect(updateWindow()).toBeVisible();

  await makeJohn('viewer');

  await expect(updateWindow()).toBeHidden({ timeout: 10_000 });
  await openCollections();
  await expect(collectionChanged()).toBeVisible();
  await expect(collectionUpdate()).toHaveCount(0);
  await closeCollections();

  await makeJohn('owner');
  await expect(savedButton()).toBeVisible({ timeout: 10_000 });
  await openCollections();
  await generateCollection().click();
  await expect(generateWindow()).toBeVisible();

  await makeJohn('viewer');

  await expect(generateWindow()).toBeHidden({ timeout: 10_000 });
  await expect(collectionsButton()).toHaveText('Collections (1)');
});
