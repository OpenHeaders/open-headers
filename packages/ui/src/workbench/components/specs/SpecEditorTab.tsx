/**
 * SpecEditorTab — the spec document's editor surface (tab mode
 * `spec-edit`).
 *
 * Phase C: Monaco editor over the root source file, live off the spec
 * sync mirror. Dirty derives from buffer-vs-canonical equality
 * (`useReprime` — the mirror row is the baseline; a peer edit reprimes
 * a clean buffer). Save writes the whole file row through
 * `applySpecSetFile` verbatim — the buffer persists byte-for-byte,
 * never normalized. The text's problems are read on idle
 * (`spec-validation.ts`), local only: the strip under the text counts
 * them and opens their list, a row there moves the caret to its
 * problem, and the text underlines them (`problems/`). Where the host
 * runs a spec's rules, an OpenAPI or AsyncAPI text that reads is handed
 * to them after each idle read and their findings join the problems;
 * the strip says how the text stands to them.
 *
 * The header names the spec and leads its actions with Lint, the panel
 * that says what was checked here; the row under it holds the format and
 * syntax marks and, outside the text, the shared Find / Replace /
 * Format cluster, the Editor menu and Copy.
 *
 * An OpenAPI or AsyncAPI text says what it is written in
 * (`spec-text-syntax`): the label, the colouring and, at Save, the
 * root file's extension follow the text, and the row's syntax picker
 * rewrites the text in the other syntax (`spec-syntax-convert`) as one
 * undoable edit.
 *
 * The outline lives in the sidebar, under the spec's row. The tab says
 * what its text's outline is after each parse-on-idle tick
 * (`spec-live-outline`), so those rows follow unsaved edits, says which
 * part its caret is in and which the sidebar marks (`spec-live-caret`:
 * the caret's while the text shows; under the page the one a row of the
 * sidebar last led to, whatever the page asks for), says the part a
 * row's own press last opened on the page until its caret is led or
 * used anew, which the Spec Preview window shows meanwhile, and takes
 * the rows' commands (`spec-editor-commands`): a reveal puts the caret
 * on a part and marks its section; an insert splices a scaffold snippet
 * into the BUFFER via `executeEdits` — undoable, dirty derives, the
 * mirror only ever sees a Save.
 *
 * A spec whose format has a page to read has two faces (`spec-face`),
 * picked in the header: Code, the text, and Visual, the same text read
 * as a page (`visual/`). The editor stays mounted under Visual, so the
 * caret, the undo history and the rows' commands are the text's own in
 * either face; the page follows the caret and holds no copy of the text.
 * The row under the header is the text's and stands over Code alone;
 * the page holds its sections' tabs itself, and is told each part a
 * reveal asked for, so a section asked for again is brought to its top.
 * What the page changes it asks as the rows do: an Add is the rows' own
 * insert, and the part it wrote is said to the page once its text has
 * been read, so the page can mark its row and take its name
 * (`spec-part-edits`: the name alone, one undoable edit). A part taken
 * out is its own lines alone, one undoable edit too; a field a part
 * does not say yet is written as the part's last lines, an Add's own
 * edit; a plain value given another text is its own stretch alone, as
 * a name is; an item a list takes or loses — a part it names, a word
 * it holds — is the item alone, the list's key with its first and its
 * last; whose an operation's ways to sign in are is the operation's own
 * list alone, written, written over or taken out; a scheme a way to
 * sign in needs, or needs no longer, is its own line alone, the way's
 * with its last and the list's key with its last way; another name for
 * an entry that has no row — the content type a body is written under —
 * is its key alone with every reference through it, as a part's name
 * is; such an entry a part takes or loses — a response under its
 * status — is its own lines alone, an Add's edit and a part taken
 * out's; a value of data typed anew — an example's — is the lines of
 * its own entry alone, written over; and the page's undo
 * and redo keys are steps of the text's own history. Each of these changes the text whole, so its text is
 * read at once and the caret is not said until it has been: the
 * outline's places are the text before's. A name and a value put the
 * caret where their stretch starts, a place of the same part in both
 * texts, which waits for no read; a value of the document's head puts
 * it in the head, which is then the page's focus.
 */

import { CheckCircleOutlined, FileTextOutlined, FolderOutlined, PlusOutlined, SyncOutlined } from '@ant-design/icons';
import { specTextReads } from '@openheaders/core/spec-problems';
import { SPEC_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Collection, SpecFile } from '@openheaders/core/types';
import { App, Badge, Button, Empty, Popover, Tooltip, Typography, theme } from 'antd';
import type * as monaco from 'monaco-editor';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useSpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { applySpecSetFile } from '@openheaders/ui/shared/sync/spec-write-client';
import type { Monaco } from '@monaco-editor/react';
import { postSpecPreviewReveal } from '../../data/spec-preview-reveal';
import { EditorSizesProvider } from '../editor-sizes';
import AddSpecToMockButton from '../mock/AddSpecToMockButton';
import { SPEC_SIZE_STEP } from '../panels/spec-preview/spec-card-sizes';
import CodeEditor from '../shared/CodeEditor';
import type { CodeEditorActionsTarget } from '../shared/CodeEditorActions';
import EditorHeader from '../shell/EditorHeader';
import GenerateCollectionModal from './GenerateCollectionModal';
import GenerateGraphqlCollectionModal from './GenerateGraphqlCollectionModal';
import GenerateProtoCollectionModal from './GenerateProtoCollectionModal';
import GenerateWsCollectionModal from './GenerateWsCollectionModal';
import SpecLintButton from './lint/SpecLintButton';
import SpecProblemsStrip from './problems/SpecProblemsStrip';
import { shownSpecProblems } from './problems/spec-rules-standing';
import { useProblemsInText } from './problems/use-problems-in-text';
import { useSpecRules } from './problems/use-spec-rules';
import {
  postSpecEditorCommand,
  type SpecEditorCommand,
  type SpecHistoryStep,
  subscribeSpecEditorCommands,
  takeSpecEditorCommand,
} from './spec-editor-commands';
import { attachSpecEditorServices } from './spec-editor-services';
import SpecEditorToolbar from './SpecEditorToolbar';
import SpecFaceSwitch from './SpecFaceSwitch';
import { SpecFormatMark } from './SpecFormatMark';
import SpecUpgradeNotice from './SpecUpgradeNotice';
import { findOutlineChain } from './outline-card';
import { setSpecFace, specFormatHasVisual, useSpecFace } from './spec-face';
import { specFormatLabel } from './spec-format-labels';
import { setSpecGrouping, useSpecGrouping } from './spec-grouping';
import { writeSpecInsertion } from './spec-insertion-write';
import {
  publishSpecLiveCaret,
  publishSpecLiveMark,
  publishSpecLiveOpened,
  retractSpecLiveCaret,
  retractSpecLiveOpened,
} from './spec-live-caret';
import { publishSpecLiveOutline, retractSpecLiveOutline } from './spec-live-outline';
import { findSpecOutlineSpan } from './spec-outline';
import { planSpecInsertion, type SpecInsertTarget, specAcceptsInserts } from './spec-outline-insert';
import { specOutlinePartAt } from './spec-outline-part';
import {
  planSpecData,
  planSpecEntry,
  planSpecField,
  planSpecItem,
  planSpecListed,
  planSpecMember,
  planSpecName,
  planSpecRemoval,
  planSpecRename,
  planSpecScheme,
  planSpecValue,
  planSpecWays,
  type SpecInsertion,
  type SpecPartData,
  type SpecPartEntry,
  type SpecPartField,
  type SpecPartItem,
  type SpecPartListed,
  type SpecPartMember,
  type SpecPartName,
  type SpecPartScheme,
  type SpecPartValue,
  type SpecPartWays,
  type SpecReplacement,
} from './spec-part-edits';
import { planSpecShared, type SpecPartShared } from './spec-part-shared';
import { specRootFile } from './spec-root-file';
import { convertSpecText } from './spec-syntax-convert';
import {
  SPEC_TEXT_SYNTAX_LABELS,
  type SpecTextSyntax,
  specFileNameSyntax,
  specFormatHasTextSyntax,
  specRootFileNameAtSave,
  specTextSyntax,
} from './spec-text-syntax';
import { specFileLanguage, specFileSyntaxLabel, useSpecAnalysis } from './spec-validation';
import { specUpgradeLabel, specUpgradeLeftLine, upgradeSpecText } from './spec-version-upgrade';
import UpdateCollectionModal from './UpdateCollectionModal';
import { useHistoryCarets } from './use-history-carets';
import { useSpecSourceHash } from './use-spec-drift';
import { useTextWrap } from './use-text-wrap';
import SpecVisualPage, { type SpecVisualAdded, type SpecVisualRevealed } from './visual/SpecVisualPage';
import { useSpecVisual } from './visual/use-spec-visual';
import { buildWsCollectionPlan } from './ws-collection-plan';

const SURFACE_ID = 'workbench';

/** Dirty keys on the buffer alone — rename reprimes nothing. */
const fileSignature = (f: SpecFile) => f.content;

const handedSpec = handedItemOf(SPEC_ENTITY_TYPE);

interface SpecEditorTabProps {
  specUid: string;
  workspaceId: string | null;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
  /** Generate Collection is drawn only for who may make the collection it writes. */
  mayGenerateCollection: boolean;
  /** A generated collection's Update is drawn only for who may make every change it writes. */
  mayUpdateCollection: boolean;
  /** Show a mock's tab at a route — where "Add to Mock" leads once its routes are written. */
  onOpenMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
}

const SpecEditorTab: React.FC<SpecEditorTabProps> = ({
  specUid,
  workspaceId,
  onDirtyChange,
  registerSaveRef,
  mayGenerateCollection,
  mayUpdateCollection,
  onOpenMock,
}) => {
  const { token } = theme.useToken();
  const { message, modal } = App.useApp();
  const t = useT();
  const localInstanceId = useLocalInstanceId();
  const specs = useSpecs(workspaceId);
  const spec = specs.find((s) => s.uid === specUid);
  const rootFile = useMemo(() => (spec ? specRootFile(spec) : null), [spec]);

  const [draft, setDraft] = useState<string>(() => rootFile?.content ?? '');

  const reprime = useReprime<SpecFile>({
    liveEntity: rootFile,
    scope: { entityType: SPEC_ENTITY_TYPE, entityId: spec?.uid ?? null },
    enabled: rootFile !== null,
    formFingerprint: draft,
    signature: fileSignature,
    populate: (f) => setDraft(f.content),
    // The draft is the root file's text: a handed spec is read to that file.
    handed: (version) => {
      const handed = handedSpec(version);
      return handed === null ? null : specRootFile(handed);
    },
  });
  const isDirty = reprime.isDirty;

  // Analysis content is null until the draft holds a real document —
  // before the entity loads, and during the render where the entity
  // just arrived but `populate` hasn't landed in the buffer yet. The
  // first real content then parses with no idle delay.
  const analysisContent = rootFile === null || (draft === '' && rootFile.content !== '') ? null : draft;
  const specFormat = spec?.format ?? 'openapi-3.1';
  const {
    problems: readProblems,
    text: readText,
    outline,
    outlineText,
    outlineBehind,
    syntax,
    version,
    readNext,
  } = useSpecAnalysis(analysisContent, specFormat, specFileNameSyntax(rootFile?.fileName ?? ''));

  // The rules of this host over the text as last read, under the
  // workspace's rules file, and the problems the strip counts: the
  // readers' own, then the rules' findings.
  const rulesFile = useSpecRulesFile(workspaceId);
  const rules = useSpecRules(readText, specFormat, readProblems !== null && specTextReads(readProblems), rulesFile);
  const problems = useMemo(
    () => shownSpecProblems(readProblems, rules.runHere, rules.standing),
    [readProblems, rules.runHere, rules.standing],
  );

  // The sidebar's rows under this spec, and the preview's cards, follow
  // this text while the tab is open, and the saved text once it closes.
  useEffect(() => {
    if (outline === null || outlineText === null) return;
    publishSpecLiveOutline(specUid, {
      groups: outline,
      syntax,
      format: specFormat,
      version,
      text: outlineText,
      behind: outlineBehind,
    });
  }, [specUid, outline, outlineText, outlineBehind, syntax, version, specFormat]);
  useEffect(() => () => retractSpecLiveOutline(specUid), [specUid]);

  // Generate Collection (Phase E). Linked collections derive from the
  // live collection list by specLink — never cached (drift and link
  // health are judged at read time, Phase F).
  const requestsApi = useRequests();
  const linkedCollections = useMemo(
    () => requestsApi.collections.filter((c) => c.specLink?.specUid === specUid),
    [requestsApi.collections, specUid],
  );
  const [generateOpen, setGenerateOpen] = useState(false);

  // "Add to Mock" gives its room to the spec's name: where the header has none left for the button, its press
  // is handed here and stands as a row of the header's menu.
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const [addToMockPress, setAddToMockPress] = useState<(() => void) | null>(null);
  const handleAddToMockFolded = useCallback((press: (() => void) | null) => setAddToMockPress(() => press), []);

  // Drift (Phase F) — judged per link against the SAVED source's hash,
  // derived at read time; a dirty buffer never drifts anything.
  const savedHash = useSpecSourceHash(rootFile?.content ?? null);
  const isDrifted = useCallback(
    (c: Collection) => savedHash !== null && c.specLink !== undefined && c.specLink.sourceHash !== savedHash,
    [savedHash],
  );
  const anyDrift = useMemo(() => linkedCollections.some(isDrifted), [linkedCollections, isDrifted]);
  const [updateTarget, setUpdateTarget] = useState<Collection | null>(null);

  // A window stands only while its answer does.
  useEffect(() => {
    if (!mayGenerateCollection) setGenerateOpen(false);
  }, [mayGenerateCollection]);
  useEffect(() => {
    if (!mayUpdateCollection) setUpdateTarget(null);
  }, [mayUpdateCollection]);

  // AsyncAPI generation go/no-go: per-family dispatch — operations
  // seed WebSocketRequests for a ws/wss server and MqttRequests for an
  // mqtt(s) server, each family gated on its OWN servers in the SAVED
  // census; only a document naming neither keeps the button hidden.
  const asyncApiGeneratable = useMemo(() => {
    if (spec?.format !== 'asyncapi') return false;
    const plan = buildWsCollectionPlan(spec);
    return plan.server !== null || plan.mqttServer !== null;
  }, [spec]);

  // The row above the text drives the editor from outside it. Wrap
  // follows the global `editor.wordWrap` until the Editor menu toggles
  // it for this tab.
  const actionsRef = useRef<CodeEditorActionsTarget | null>(null);
  const { wrap, setWrap, wordWrapOverride } = useTextWrap();
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const getText = useCallback(() => draftRef.current, []);

  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const navHighlightRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  // The mount callback reads the format through a ref so its identity
  // stays stable; language services detach with the tab (useEffect
  // teardown), not with the editor instance.
  const specFormatRef = useRef(spec?.format);
  specFormatRef.current = spec?.format;
  const editorServicesRef = useRef<monaco.IDisposable | null>(null);
  const [editorMounted, setEditorMounted] = useState(false);
  // The text underlines the problems the last read and the rules found;
  // a problem's row moves the caret to its place.
  const { attach: attachProblems, reveal: handleRevealProblem } = useProblemsInText(problems);
  const handleEditorMount = useCallback(
    (editor: monaco.editor.IStandaloneCodeEditor, monacoApi: Monaco) => {
      editorRef.current = editor;
      monacoRef.current = monacoApi;
      setEditorMounted(true);
      attachProblems(editor, monacoApi);
      navHighlightRef.current = editor.createDecorationsCollection();
      editorServicesRef.current?.dispose();
      if (specFormatRef.current !== undefined) {
        editorServicesRef.current = attachSpecEditorServices(editor, monacoApi, specFormatRef.current);
      }
    },
    [attachProblems],
  );
  useEffect(
    () => () => {
      editorServicesRef.current?.dispose();
      editorServicesRef.current = null;
    },
    [],
  );

  // A revealed part → caret + section highlight (vendor parity: a bar in
  // the lines-decorations gutter spanning the part's section, replaced
  // by the next reveal). The offsets come from the parse-on-idle AST, so
  // on a buffer edited since the last tick they can trail the text by a
  // beat — getPositionAt clamps, and the next tick trues it.
  const handleNavigate = useCallback((offset: number, end?: number) => {
    const editor = editorRef.current;
    const monacoApi = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monacoApi || !model) return;
    const position = model.getPositionAt(offset);
    let endLine = position.lineNumber;
    if (end !== undefined && end > offset) {
      const endPosition = model.getPositionAt(end);
      // A block node's end lands at column 1 of the line AFTER its last
      // content (trailing newline) — highlight must not bleed onto it.
      endLine =
        endPosition.column === 1 && endPosition.lineNumber > position.lineNumber
          ? endPosition.lineNumber - 1
          : endPosition.lineNumber;
    }
    navHighlightRef.current?.set([
      {
        range: new monacoApi.Range(position.lineNumber, 1, endLine, 1),
        options: { isWholeLine: true, linesDecorationsClassName: 'oh-spec-nav-section' },
      },
    ]);
    editor.setPosition(position);
    editor.revealPositionInCenterIfOutsideViewport(position);
    editor.focus();
  }, []);

  // Go to symbol: the engine's own list over the text, fed this spec's
  // parts by the tab's language services.
  const handleGoToSymbol = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    void editor.getAction('editor.action.quickOutline')?.run();
  }, []);

  // An outline row's "+" → scaffold snippet spliced into the buffer at the
  // AST-computed spot. `executeEdits` keeps it on the undo stack and
  // routes through onChange, so dirty derives like any typed edit; the
  // editable token ends up selected for immediate renaming. Planned
  // off the LIVE model text (not the parse-on-idle draft) so the spot
  // never trails a just-typed edit; a non-parsing buffer plans null —
  // the strip under the text is already explaining why. A text that has
  // turned JSON since its row offered the `+` takes none.
  const syntaxRef = useRef(syntax);
  syntaxRef.current = syntax;
  // A change of the whole text asked from outside it — an Add, a field
  // written, a part taken out, a step of undo — whose text has not been
  // read yet: the outline's places are those of the text before, where
  // the caret would stand in another part. `add` is where the part an
  // Add wrote starts: where it left the caret, or where the plan says.
  const awaitedReadRef = useRef<{ add: number | null } | null>(null);
  // Where the caret stood around each such change, for a step of undo
  // or redo asked from the page to put back.
  const { keep: keepCaret, restore: restoreCaret } = useHistoryCarets();
  // The part the sidebar marks for this tab, as last said, and whether
  // the caret said next is the mark's too: a row of the sidebar led to
  // it, or the marked part goes by another name from now on.
  const markRef = useRef<readonly string[] | null>(null);
  const leadsMarkRef = useRef(false);
  // The row a press of the page last opened, which the Spec Preview
  // window shows in place of the caret's part, and whether the caret
  // was led or used since it was last said: the window is then the
  // caret's again.
  const openedRef = useRef<string | null>(null);
  const caretUsedRef = useRef(false);
  const writeInsertion = useCallback(
    (plan: SpecInsertion, source: string, part: boolean) => {
      const editor = editorRef.current;
      const monacoApi = monacoRef.current;
      const model = editor?.getModel();
      if (!editor || !monacoApi || !model) return;
      awaitedReadRef.current = { add: part ? (plan.part ?? plan.selectionStart) : null };
      readNext();
      keepCaret(editor);
      const start = writeSpecInsertion(editor, model, monacoApi, plan, source);
      keepCaret(editor);
      editor.revealPositionInCenterIfOutsideViewport(start);
      editor.focus();
    },
    [readNext, keepCaret],
  );
  // Stretches written anew — a plain value's, a part's name with every
  // reference through it — as one edit between two undo stops, however
  // many they are. The caret goes to `from`, a place of the text as it
  // stands, before the write, as a hand that typed the edit would have
  // put it: a step of undo then brings the focus back to what it
  // changed — the head for the document's title — and not to where the
  // caret stood. It is left at `to`, a place of the text written. For
  // one stretch the two are where it starts, a place the text before
  // and the text after share, in the same part of both, so it waits
  // for no read; a stretch that is lines taken out starts where what
  // follows them will stand, which may be another part, and its plan
  // says a place above it, shared the same way.
  const writeStretches = useCallback(
    (stretches: readonly SpecReplacement[], source: string, from: number, to = from) => {
      const editor = editorRef.current;
      const monacoApi = monacoRef.current;
      const model = editor?.getModel();
      if (!editor || !monacoApi || !model) return;
      const edits = stretches.map(({ offset, end, text }) => {
        const first = model.getPositionAt(offset);
        const last = model.getPositionAt(end);
        return { range: new monacoApi.Range(first.lineNumber, first.column, last.lineNumber, last.column), text };
      });
      readNext();
      editor.setPosition(model.getPositionAt(from));
      keepCaret(editor);
      editor.pushUndoStop();
      // The engine asks where the caret is left once the edits are in: `to` is a place of that text.
      editor.executeEdits(source, edits, () => {
        const left = model.getPositionAt(to);
        return [new monacoApi.Selection(left.lineNumber, left.column, left.lineNumber, left.column)];
      });
      editor.pushUndoStop();
      keepCaret(editor);
    },
    [readNext, keepCaret],
  );
  const handleInsert = useCallback(
    (target: SpecInsertTarget): boolean => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return false;
      if (!specAcceptsInserts(format, specTextSyntax(model.getValue(), syntaxRef.current))) return false;
      const plan = planSpecInsertion(model.getValue(), target);
      if (!plan) return false;
      writeInsertion(plan, 'spec-outline-add', true);
      return true;
    },
    [writeInsertion],
  );

  // A field of the page's fold → the field written as its part's last
  // lines, an Add's own edit: one between two undo stops, its first
  // value selected. The part is found in the LIVE model text by the
  // names it is written under, so the plan is of the text as it stands;
  // the caret is left inside the part, which stays the open one.
  const handleField = useCallback(
    (field: SpecPartField) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const plan = planSpecField(text, format, specTextSyntax(text, syntaxRef.current), field);
      if (plan) writeInsertion(plan, 'spec-part-field', false);
    },
    [writeInsertion],
  );

  // A plain value the page draws — of an open row's card, of the
  // document's head — → the value's own stretch written anew, quoted
  // only where the text needs it. The value is found in the LIVE model
  // text by the names it is written under, as a field's part is; the
  // caret is left on it: inside the part, which stays the open one, or
  // in the head.
  const handleValue = useCallback(
    (value: SpecPartValue) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const plan = planSpecValue(text, format, specTextSyntax(text, syntaxRef.current), value);
      if (plan) writeStretches([plan], 'spec-part-value', plan.offset);
    },
    [writeStretches],
  );

  // A tick of a list of names the page draws, and a reusable parameter
  // picked at the foot of an operation's → a reference to the part
  // written as the list's last item, an Add's own edit, or the lines of
  // the item that is that reference taken out. The list is found in the
  // LIVE model text by the names it is written under, and the item by
  // the reference it is; the caret is left inside the part that lists
  // it, which stays the open one.
  const handleListed = useCallback(
    (listed: SpecPartListed) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecListed(text, format, specTextSyntax(text, syntaxRef.current), listed);
      if (written?.kind === 'add') writeInsertion(written.plan, 'spec-part-listed', false);
      if (written?.kind === 'take') writeStretches([written.plan], 'spec-part-listed', written.plan.caret);
    },
    [writeInsertion, writeStretches],
  );

  // A tick of a mark the page draws on a field — a property its schema
  // requires — → the field's name written as the last item of the list
  // that says the mark, in the style the list stands in, or the item
  // that says it taken out. The list is found in the LIVE model text by
  // the names it is written under, and the item by the word it says;
  // the caret is left inside the part, which stays the open one.
  const handleMember = useCallback(
    (member: SpecPartMember) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecMember(text, format, specTextSyntax(text, syntaxRef.current), member);
      if (written?.kind === 'add') writeInsertion(written.plan, 'spec-part-member', false);
      if (written?.kind === 'take') writeStretches([written.plan], 'spec-part-member', written.plan.caret);
    },
    [writeInsertion, writeStretches],
  );

  // A press of the choice the page draws beside an operation's ways to
  // sign in → what says whose they are: the operation's own list
  // written as its last lines, an Add's own edit, written over, or
  // taken out with its key. The list is found in the LIVE model text by
  // the names it is written under, and the document's ways are read off
  // the same text; the caret is left inside the operation, which stays
  // the open one.
  const handleWays = useCallback(
    (ways: SpecPartWays) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecWays(text, format, specTextSyntax(text, syntaxRef.current), ways);
      if (written?.kind === 'add') writeInsertion(written.plan, 'spec-part-ways', false);
      if (written?.kind === 'over') writeStretches([written.plan], 'spec-part-ways', written.caret);
    },
    [writeInsertion, writeStretches],
  );

  // A press on a way to sign in the page draws → a scheme written as
  // the way's last line, or as a way of its own, the list's last — an
  // Add's own edit, the scheme's name selected — or the scheme's lines
  // taken out, the way's with its last scheme and the list's key with
  // its last way. The way is found in the LIVE model text by the names
  // it is written under and its index in its list; the caret is left
  // in the way while it stands, so the part that holds it stays the
  // open one.
  const handleScheme = useCallback(
    (scheme: SpecPartScheme) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecScheme(text, format, specTextSyntax(text, syntaxRef.current), scheme);
      if (written?.kind === 'add') writeInsertion(written.plan, 'spec-part-scheme', false);
      if (written?.kind === 'over') writeStretches([written.plan], 'spec-part-scheme', written.caret);
    },
    [writeInsertion, writeStretches],
  );

  // The page's name field → the part's name written anew, and with it
  // every reference of the text that goes through the part, as the one
  // edit. The part's place is one of the text the outline was read
  // from, so a text changed since that read takes no name until its own
  // outline is in. The caret is left on the name: a reference above the
  // part may have moved it, so the plan says its place in the text
  // written. A row the sidebar marks goes by its part's name: where the
  // part named anew is the marked one, or holds it, the mark follows
  // the caret to it once the text written has been read.
  const outlineRef = useRef(outline);
  outlineRef.current = outline;
  const outlineTextRef = useRef(outlineText);
  outlineTextRef.current = outlineText;
  const handleRename = useCallback(
    (outlineKey: string, name: string) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const span = findSpecOutlineSpan(outlineRef.current, outlineKey);
      if (span === null || text !== outlineTextRef.current) return;
      const plan = planSpecRename(text, format, specTextSyntax(text, syntaxRef.current), span.offset, name);
      if (!plan) return;
      writeStretches(plan.stretches, 'spec-part-rename', plan.caret.from, plan.caret.to);
      if (markRef.current?.includes(outlineKey)) leadsMarkRef.current = true;
    },
    [writeStretches],
  );

  // A heading the page draws as an entry's name — the content type a
  // body is written under — → the entry's key written anew, and with it
  // every reference of the text that goes through the entry, as the one
  // edit a part's name is. The entry is found in the LIVE model text by
  // the names it is written under; the caret is left on the name,
  // inside the part that holds the entry, which stays the open one.
  const handleName = useCallback(
    (named: SpecPartName) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const plan = planSpecName(text, format, specTextSyntax(text, syntaxRef.current), named);
      if (plan) writeStretches(plan.stretches, 'spec-part-name', plan.caret.from, plan.caret.to);
    },
    [writeStretches],
  );

  // The press after an operation's responses, the one at the foot of a
  // body's content types and of a response's headers, and the word at
  // the end of a response's status line → an entry written under its
  // name as the last of its map — with the map's key where the text
  // writes none yet — an Add's own edit with what it first says
  // selected, or a response's lines taken out. The place is found in
  // the LIVE model text by the names it is written under; the caret is
  // left inside the operation, which stays the open one.
  const handleEntry = useCallback(
    (entry: SpecPartEntry) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecEntry(text, format, specTextSyntax(text, syntaxRef.current), entry);
      if (written?.kind === 'add') writeInsertion(written.plan, 'spec-part-entry', false);
      if (written?.kind === 'over') writeStretches([written.plan], 'spec-part-entry', written.caret);
    },
    [writeInsertion, writeStretches],
  );

  // The press at the foot of an operation's parameters, and of the
  // headers among them → a parameter written in place under its name as
  // the last item of their list — with the list's key where the text
  // writes none yet — an Add's own edit with its schema's type
  // selected. The list is found in the LIVE model text by the names it
  // is written under; the caret is left inside the operation, which
  // stays the open one.
  const handleItem = useCallback(
    (item: SpecPartItem) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const plan = planSpecItem(text, format, specTextSyntax(text, syntaxRef.current), item);
      if (plan) writeInsertion(plan, 'spec-part-item', false);
    },
    [writeInsertion],
  );

  // What is typed in the box of an example the page draws → the lines
  // of the example's value written over by what the JSON says, as the
  // text's syntax writes it, as one edit between two undo stops. The
  // value is found in the LIVE model text by the names it is written
  // under; the caret is left on what holds it, inside the part, which
  // stays the open one.
  const handleData = useCallback(
    (data: SpecPartData) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const written = planSpecData(text, format, specTextSyntax(text, syntaxRef.current), data);
      if (written) writeStretches([written.plan], 'spec-part-data', written.caret);
    },
    [writeStretches],
  );

  // The two presses at the foot of a schema the page reads in place →
  // the schema's own lines written over by a reference to a reusable
  // schema, and — for one made of it — what it said written under its
  // name among the text's reusable schemas, as one edit between two
  // undo stops. The schema is found in the LIVE model text by the names
  // it is written under; the caret is left on what holds it, inside the
  // part, which stays the open one.
  const handleShared = useCallback(
    (shared: SpecPartShared) => {
      const model = editorRef.current?.getModel();
      const format = specFormatRef.current;
      if (!model || format === undefined) return;
      const text = model.getValue();
      const plan = planSpecShared(text, format, specTextSyntax(text, syntaxRef.current), shared);
      if (plan) writeStretches(plan.stretches, 'spec-part-shared', plan.caret.from, plan.caret.to);
    },
    [writeStretches],
  );

  // The page's Delete → the part's own lines taken out as one edit
  // between two undo stops, its section's key line with them when it
  // was the section's last part. The caret is left on the group above
  // that still stands, so it is in no other part; the section mark a
  // reveal drew is of lines that may be gone, and goes.
  const handleRemove = useCallback(
    (outlineKey: string) => {
      const editor = editorRef.current;
      const monacoApi = monacoRef.current;
      const model = editor?.getModel();
      const format = specFormatRef.current;
      const groups = outlineRef.current;
      if (!editor || !monacoApi || !model || format === undefined || groups === null) return;
      const text = model.getValue();
      if (text !== outlineTextRef.current) return;
      const plan = planSpecRemoval(text, format, specTextSyntax(text, syntaxRef.current), groups, outlineKey);
      if (!plan) return;
      const start = model.getPositionAt(plan.offset);
      const end = model.getPositionAt(plan.end);
      const caret = model.getPositionAt(plan.caret);
      awaitedReadRef.current = { add: null };
      readNext();
      navHighlightRef.current?.clear();
      keepCaret(editor);
      editor.pushUndoStop();
      editor.executeEdits(
        'spec-part-remove',
        [{ range: new monacoApi.Range(start.lineNumber, start.column, end.lineNumber, end.column), text: plan.text }],
        [new monacoApi.Selection(caret.lineNumber, caret.column, caret.lineNumber, caret.column)],
      );
      editor.pushUndoStop();
      keepCaret(editor);
    },
    [readNext, keepCaret],
  );

  // The page's undo and redo keys → a step of the text's own history,
  // the one the text's face steps through. The editor is hidden under
  // the page and brings no caret back with the text, so the tab does;
  // the caret a step brings back is a place of the text it brings back.
  const sayCaretRef = useRef<() => void>(() => {});
  const handleHistory = useCallback(
    (step: SpecHistoryStep) => {
      const editor = editorRef.current;
      const model = editor?.getModel();
      if (!editor || !model) return;
      const before = model.getAlternativeVersionId();
      awaitedReadRef.current = { add: null };
      editor.trigger('spec-visual', step, null);
      if (model.getAlternativeVersionId() !== before) {
        readNext();
        restoreCaret(editor);
      }
      sayCaretRef.current();
    },
    [readNext, restoreCaret],
  );

  // The syntax picker's pick → the whole text rewritten in the other
  // syntax as ONE edit between two undo stops, so undo brings the text
  // back and the label, which follows the text, with it. Converted off
  // the LIVE model text. Comments have nowhere to go in JSON: a text
  // that holds any asks first, and the text is read again at the yes.
  const handleConvert = useCallback(
    (to: SpecTextSyntax) => {
      const editor = editorRef.current;
      const monacoApi = monacoRef.current;
      const model = editor?.getModel();
      if (!editor || !monacoApi || !model) return;
      const convert = () => {
        const text = model.getValue();
        if (text.trim() === '') return null;
        const { tabSize, insertSpaces } = model.getOptions();
        const result = convertSpecText(text, to, { tabSize, insertSpaces });
        if (result.ok) return result;
        message.error(t('workbench.editors.spec.convert.refused', { reason: result.message }));
        return null;
      };
      const apply = (text: string) => {
        navHighlightRef.current?.clear();
        editor.pushUndoStop();
        editor.executeEdits(
          'spec-convert',
          [{ range: model.getFullModelRange(), text }],
          [new monacoApi.Selection(1, 1, 1, 1)],
        );
        editor.pushUndoStop();
        editor.revealLine(1);
        editor.focus();
      };
      const result = convert();
      if (result === null) return;
      if (result.commentsLost === 0) {
        apply(result.text);
        return;
      }
      modal.confirm({
        title: t('workbench.editors.spec.convert.confirmTitle'),
        content: t('workbench.editors.spec.convert.confirmBody', { count: result.commentsLost }),
        okText: t('workbench.editors.spec.convert.confirmOk'),
        cancelText: t('shared.action.cancel'),
        onOk: () => {
          const again = convert();
          if (again !== null) apply(again.text);
        },
      });
    },
    [message, modal, t],
  );

  // The sidebar's commands for this spec. One parks until the editor
  // is up AND the first analysis has run — a reveal resolves its key
  // against the outline of THIS text, so a tab that has just opened
  // lands on the part once its text is in. A key the text no longer
  // holds reveals nothing; the tab is open, which is what was asked.
  // Under the tab's Visual face the part a reveal asked for is said to
  // the page, a new one with every ask: the caret may already stand in
  // it and say nothing anew.
  const face = useSpecFace(specUid, specFormat);
  const grouping = useSpecGrouping(specUid);
  const faceRef = useRef(face);
  faceRef.current = face;
  const [revealed, setRevealed] = useState<SpecVisualRevealed | null>(null);

  // The format mark's other line → the whole text rewritten as the newer
  // version's, in the syntax it is in, as ONE edit between two undo
  // stops: undo brings the text back, and the mark, which follows the
  // text, with it. Upgraded off the LIVE model text. What the newer text
  // has no place for, and the comments a text written anew cannot keep,
  // are said first: a text that would lose any asks, and is read again
  // at the yes. The press stands on both faces: under the page the
  // editor is hidden, so the caret a step of undo brings back is kept
  // here as around every change the page asks for.
  const upgradeTo = specUpgradeLabel(specFormat, version);
  const handleUpgrade = useCallback(() => {
    const editor = editorRef.current;
    const monacoApi = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monacoApi || !model || upgradeTo === null) return;
    const upgrade = () => {
      const text = model.getValue();
      const { tabSize, insertSpaces } = model.getOptions();
      const result = upgradeSpecText(text, specTextSyntax(text, syntaxRef.current), { tabSize, insertSpaces });
      if (result === null || result.ok) return result;
      message.error(t('workbench.editors.spec.upgrade.refused', { reason: result.message }));
      return null;
    };
    const apply = (text: string) => {
      awaitedReadRef.current = { add: null };
      readNext();
      navHighlightRef.current?.clear();
      keepCaret(editor);
      editor.pushUndoStop();
      editor.executeEdits(
        'spec-upgrade',
        [{ range: model.getFullModelRange(), text }],
        [new monacoApi.Selection(1, 1, 1, 1)],
      );
      editor.pushUndoStop();
      keepCaret(editor);
      editor.revealLine(1);
      if (faceRef.current !== 'visual') editor.focus();
    };
    const result = upgrade();
    if (result === null) return;
    const lines = [
      ...result.left.map((left) => specUpgradeLeftLine(left, t)),
      ...(result.commentsLost > 0
        ? [t('workbench.editors.spec.upgrade.left.comments', { count: result.commentsLost })]
        : []),
    ];
    if (lines.length === 0) {
      apply(result.text);
      return;
    }
    modal.confirm({
      title: t('workbench.editors.spec.upgrade.confirmTitle', { format: upgradeTo }),
      content: (
        <SpecUpgradeNotice
          lead={t('workbench.editors.spec.upgrade.confirmLead', { format: upgradeTo })}
          leftLead={t('workbench.editors.spec.upgrade.confirmLeft')}
          lines={lines}
        />
      ),
      okText: t('workbench.editors.spec.upgrade.confirmOk'),
      cancelText: t('shared.action.cancel'),
      onOk: () => {
        const again = upgrade();
        if (again !== null) apply(again.text);
      },
    });
  }, [upgradeTo, readNext, keepCaret, message, modal, t]);
  const analysisRan = readProblems !== null;
  useEffect(() => {
    if (!editorMounted || !analysisRan) return;
    const carry = (command: SpecEditorCommand) => {
      if (command.kind === 'insert') {
        // The caret is said once the text written has been read: the mark then goes with it to the new part.
        if (handleInsert(command.target) && command.fromRows === true) leadsMarkRef.current = true;
        return;
      }
      if (command.kind === 'rename') {
        handleRename(command.outlineKey, command.name);
        return;
      }
      if (command.kind === 'remove') {
        handleRemove(command.outlineKey);
        return;
      }
      if (command.kind === 'field') {
        handleField(command.field);
        return;
      }
      if (command.kind === 'value') {
        handleValue(command.value);
        return;
      }
      if (command.kind === 'listed') {
        handleListed(command.listed);
        return;
      }
      if (command.kind === 'member') {
        handleMember(command.member);
        return;
      }
      if (command.kind === 'ways') {
        handleWays(command.ways);
        return;
      }
      if (command.kind === 'scheme') {
        handleScheme(command.scheme);
        return;
      }
      if (command.kind === 'name') {
        handleName(command.named);
        return;
      }
      if (command.kind === 'entry') {
        handleEntry(command.entry);
        return;
      }
      if (command.kind === 'item') {
        handleItem(command.item);
        return;
      }
      if (command.kind === 'data') {
        handleData(command.data);
        return;
      }
      if (command.kind === 'shared') {
        handleShared(command.shared);
        return;
      }
      if (command.kind === 'history') {
        handleHistory(command.step);
        return;
      }
      const span = findSpecOutlineSpan(outlineRef.current, command.outlineKey);
      if (span === null) return;
      handleNavigate(span.offset, span.end);
      if (faceRef.current === 'visual') setRevealed({ outlineKey: command.outlineKey });
      // A row of the sidebar is marked at its own press, the caret already in its part or not.
      if (command.fromRows === true) leadsMarkRef.current = true;
    };
    // Whatever is asked of the tab leads or uses its caret, which is said anew at every ask: it may stand
    // where it stood and say nothing by itself.
    const run = () => {
      const command = takeSpecEditorCommand(specUid);
      if (command === null) return;
      caretUsedRef.current = true;
      carry(command);
      sayCaretRef.current();
    };
    run();
    return subscribeSpecEditorCommands(specUid, run);
  }, [
    specUid,
    editorMounted,
    analysisRan,
    handleNavigate,
    handleInsert,
    handleField,
    handleValue,
    handleListed,
    handleMember,
    handleWays,
    handleScheme,
    handleName,
    handleEntry,
    handleItem,
    handleData,
    handleShared,
    handleRename,
    handleRemove,
    handleHistory,
  ]);

  // The part an Add has just written: the one that starts where the Add
  // left the caret, known once the text the Add wrote has been read. It
  // stays the new part for as long as the caret is in it. Declared
  // before the caret's own effect, which then says the caret anew.
  const [added, setAdded] = useState<SpecVisualAdded | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: every read of the text settles a change that waits for it
  useEffect(() => {
    const awaited = awaitedReadRef.current;
    if (awaited === null) return;
    awaitedReadRef.current = null;
    if (awaited.add === null) return;
    const node = specOutlinePartAt(outline, awaited.add)?.node;
    if (node?.offset === awaited.add) setAdded({ outlineKey: node.key });
  }, [readText, outline]);

  // The part the caret is in, said when the caret reaches another one
  // and again when the outline follows the text. Between two ticks the
  // outline's places trail what was typed since, as a reveal's do; the
  // caret a whole change left is not said until the outline is of the
  // text on screen — its read came, or the text is back to the one last
  // read, which no read follows. The part the sidebar marks is said
  // with it while the text shows; under the page, only where a row of
  // the sidebar led the caret there. The row a press of the page opened
  // is said for as long as the caret is neither led nor used.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editorMounted || !editor) return;
    const tell = () => {
      const model = editor.getModel();
      const position = editor.getPosition();
      if (!model || !position) return;
      if (awaitedReadRef.current !== null) {
        if (model.getValue() !== outlineTextRef.current) return;
        awaitedReadRef.current = null;
      }
      const chain = specOutlinePartAt(outline, model.getOffsetAt(position))?.chain ?? [];
      publishSpecLiveCaret(specUid, chain);
      if (faceRef.current !== 'visual' || leadsMarkRef.current) {
        leadsMarkRef.current = false;
        markRef.current = chain;
        publishSpecLiveMark(specUid, chain);
      }
      if (openedRef.current !== null) {
        // A text that holds the part no longer leaves the window the caret's too.
        const pressed = caretUsedRef.current ? [] : findOutlineChain(outline ?? [], openedRef.current);
        if (pressed.length === 0) {
          openedRef.current = null;
          retractSpecLiveOpened(specUid);
        } else {
          publishSpecLiveOpened(specUid, pressed);
        }
      }
      caretUsedRef.current = false;
      setAdded((held) => (held !== null && !chain.includes(held.outlineKey) ? null : held));
    };
    sayCaretRef.current = tell;
    tell();
    // The editor is hidden under the page: a caret that moves there was led by what was asked from outside it.
    const subscription = editor.onDidChangeCursorPosition(() => {
      caretUsedRef.current = true;
      tell();
    });
    return () => subscription.dispose();
  }, [specUid, editorMounted, outline]);
  useEffect(() => () => retractSpecLiveCaret(specUid), [specUid]);

  // Under Visual the page reads what this tab says of itself, and a
  // press there is the rows' own command: a name moves the caret, which
  // the page follows, an Add writes its part, Delete takes one out, and
  // the undo keys step the text's history. "Show in code" is the part's
  // reveal, then the text's face.
  const visual = useSpecVisual(specUid, face === 'visual');
  const handleReveal = useCallback(
    (outlineKey: string) => postSpecEditorCommand(specUid, { kind: 'reveal', outlineKey }),
    [specUid],
  );
  const handlePageInsert = useCallback(
    (target: SpecInsertTarget) => postSpecEditorCommand(specUid, { kind: 'insert', target }),
    [specUid],
  );
  const handlePageRename = useCallback(
    (outlineKey: string, name: string) => postSpecEditorCommand(specUid, { kind: 'rename', outlineKey, name }),
    [specUid],
  );
  const handlePageRemove = useCallback(
    (outlineKey: string) => postSpecEditorCommand(specUid, { kind: 'remove', outlineKey }),
    [specUid],
  );
  const handlePageField = useCallback(
    (field: SpecPartField) => postSpecEditorCommand(specUid, { kind: 'field', field }),
    [specUid],
  );
  const handlePageValue = useCallback(
    (value: SpecPartValue) => postSpecEditorCommand(specUid, { kind: 'value', value }),
    [specUid],
  );
  const handlePageListed = useCallback(
    (listed: SpecPartListed) => postSpecEditorCommand(specUid, { kind: 'listed', listed }),
    [specUid],
  );
  const handlePageMember = useCallback(
    (member: SpecPartMember) => postSpecEditorCommand(specUid, { kind: 'member', member }),
    [specUid],
  );
  const handlePageWays = useCallback(
    (ways: SpecPartWays) => postSpecEditorCommand(specUid, { kind: 'ways', ways }),
    [specUid],
  );
  const handlePageScheme = useCallback(
    (scheme: SpecPartScheme) => postSpecEditorCommand(specUid, { kind: 'scheme', scheme }),
    [specUid],
  );
  const handlePageName = useCallback(
    (named: SpecPartName) => postSpecEditorCommand(specUid, { kind: 'name', named }),
    [specUid],
  );
  const handlePageEntry = useCallback(
    (entry: SpecPartEntry) => postSpecEditorCommand(specUid, { kind: 'entry', entry }),
    [specUid],
  );
  const handlePageItem = useCallback(
    (item: SpecPartItem) => postSpecEditorCommand(specUid, { kind: 'item', item }),
    [specUid],
  );
  const handlePageData = useCallback(
    (data: SpecPartData) => postSpecEditorCommand(specUid, { kind: 'data', data }),
    [specUid],
  );
  const handlePageShared = useCallback(
    (shared: SpecPartShared) => postSpecEditorCommand(specUid, { kind: 'shared', shared }),
    [specUid],
  );
  const handlePageHistory = useCallback(
    (step: SpecHistoryStep) => postSpecEditorCommand(specUid, { kind: 'history', step }),
    [specUid],
  );
  const handleShowCode = useCallback(
    (outlineKey: string) => {
      postSpecEditorCommand(specUid, { kind: 'reveal', outlineKey });
      setSpecFace(specUid, 'code');
    },
    [specUid],
  );
  // A row's own press opened it: the page's alone, so no caret moves and
  // the sidebar's mark stays, and the Spec Preview window shows its part.
  const handlePageOpened = useCallback(
    (outlineKey: string) => {
      const chain = findOutlineChain(outlineRef.current ?? [], outlineKey);
      if (chain.length === 0) return;
      openedRef.current = outlineKey;
      caretUsedRef.current = false;
      publishSpecLiveOpened(specUid, chain);
    },
    [specUid],
  );
  // A part is the new one, the one asked for, and the one a press
  // opened, on the face it was pressed on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the other face has no new part, was asked for none and opened none
  useEffect(() => {
    setAdded(null);
    setRevealed(null);
    openedRef.current = null;
    retractSpecLiveOpened(specUid);
  }, [face]);
  // Back on the text from the page, the editor is laid out again and
  // its caret, which kept moving under the page, is brought into view:
  // the sidebar marks its part again.
  const shownFaceRef = useRef(face);
  useEffect(() => {
    const was = shownFaceRef.current;
    shownFaceRef.current = face;
    const editor = editorRef.current;
    if (was !== 'visual' || face !== 'code' || !editor) return;
    editor.layout();
    const position = editor.getPosition();
    if (position) editor.revealPositionInCenterIfOutsideViewport(position);
    editor.focus();
    sayCaretRef.current();
  }, [face]);

  const handleSave = useCallback(async () => {
    if (!spec || !rootFile || !workspaceId || !isDirty) return;
    // The file's extension follows what the saved text is written in,
    // in the same write.
    const { fileName, taken } = specRootFileNameAtSave(spec, rootFile, specTextSyntax(draft, syntax));
    const result = await applySpecSetFile(
      spec.uid,
      { ...rootFile, fileName, content: draft },
      { workspaceId, surfaceId: SURFACE_ID },
    );
    if (result.ok) {
      if (taken !== null) message.warning(t('workbench.editors.spec.nameKept', { name: fileName, taken }));
      return;
    }
    if (result.reason === 'not-found') {
      message.error(t('workbench.editors.spec.deletedElsewhere'));
    } else {
      message.error(t('workbench.editors.spec.saveFailed'));
    }
  }, [spec, rootFile, workspaceId, isDirty, draft, syntax, message, t]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const shell = useEditorShell({
    entityType: SPEC_ENTITY_TYPE,
    entityId: spec?.uid ?? null,
    isDirty,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  if (!spec || !rootFile) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.spec.notFound')} />
      </div>
    );
  }

  const headerTitle = (
    <>
      <FileTextOutlined style={{ fontSize: 13, color: token.colorTextTertiary }} />
      <Typography.Text
        ref={nameRef}
        strong
        ellipsis
        style={{ fontSize: 13, minWidth: 0 }}
        data-testid="spec-header-name"
      >
        {spec.name}
      </Typography.Text>
      <PresenceBadge entityType={SPEC_ENTITY_TYPE} entityId={spec.uid} excludeInstanceId={localInstanceId} />
    </>
  );

  // An OpenAPI or AsyncAPI text says what it is written in; the label
  // and the colouring follow the text, not the file's name.
  const textSyntax = specFormatHasTextSyntax(spec.format) ? syntax : null;
  const language = textSyntax ?? specFileLanguage(rootFile.fileName);
  const syntaxLabel =
    textSyntax !== null ? SPEC_TEXT_SYNTAX_LABELS[textSyntax] : specFileSyntaxLabel(rootFile.fileName);

  // Vendor parity: the toolbar button reads "Generate Collection"
  // until a link exists, then flips to a "Collections" popover listing
  // every generated collection (one spec → many links); per-link
  // in-sync badges + Update ride Phase F. Protobuf specs generate
  // GrpcRequest rows through their own modal; the drift badge is
  // hash-based and format-neutral, but Update (spec-diff re-plan) is
  // an OpenAPI flow — proto links keep the button disabled. AsyncAPI
  // specs generate WebSocketRequest and MqttRequest rows through their
  // own modal, each family gated on its own servers in the census.
  const isProtobuf = spec.format === 'protobuf';
  const isAsyncApi = spec.format === 'asyncapi';
  // GraphQL schemas generate GraphqlRequest rows through their own
  // modal (one per Query / Mutation root field); like proto links,
  // Update (spec-diff re-plan) is an OpenAPI flow — the button stays
  // disabled with the honest tooltip.
  const isGraphql = spec.format === 'graphql';
  // A mock answers HTTP calls: only an OpenAPI spec's operations are routes.
  const isOpenApi = !isProtobuf && !isAsyncApi && !isGraphql;
  const updateUnavailableHint = isProtobuf
    ? t('workbench.editors.spec.update.protoUnavailable')
    : isGraphql
      ? t('workbench.editors.spec.update.graphqlUnavailable')
      : undefined;
  // The Collections list shows what was made from this spec, to
  // everyone; what makes or changes a collection is drawn beside it
  // only for who may.
  const generateAction =
    linkedCollections.length === 0 ? (
      mayGenerateCollection && (
        <Button
          size="small"
          onClick={() => setGenerateOpen(true)}
          style={{ fontSize: 11 }}
          data-testid="spec-generate-collection"
        >
          {t('workbench.editors.spec.generate.button')}
        </Button>
      )
    ) : (
      <Popover
        trigger="click"
        placement="bottomRight"
        title={
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>
            {t('workbench.editors.spec.generate.popoverTitle')}
          </span>
        }
        content={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 260 }}>
            {linkedCollections.map((c) => {
              const drifted = isDrifted(c);
              return (
                <div key={c.uid} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <FolderOutlined style={{ color: token.colorTextTertiary }} />
                  <Typography.Text style={{ fontSize: 12, flex: 1, minWidth: 0 }} ellipsis>
                    {c.name}
                  </Typography.Text>
                  <Tooltip
                    title={t(
                      drifted ? 'workbench.editors.spec.update.driftedBadge' : 'workbench.editors.spec.update.inSyncBadge',
                    )}
                  >
                    {drifted ? (
                      <SyncOutlined style={{ color: token.colorWarning }} data-testid={`spec-link-drifted-${c.uid}`} />
                    ) : (
                      <CheckCircleOutlined
                        style={{ color: token.colorSuccess }}
                        data-testid={`spec-link-in-sync-${c.uid}`}
                      />
                    )}
                  </Tooltip>
                  {mayUpdateCollection && (
                    <Tooltip title={updateUnavailableHint}>
                      <Button
                        size="small"
                        style={{ fontSize: 11 }}
                        disabled={!drifted || updateUnavailableHint !== undefined}
                        onClick={() => setUpdateTarget(c)}
                        data-testid={`spec-link-update-${c.uid}`}
                      >
                        {t('workbench.editors.spec.update.button')}
                      </Button>
                    </Tooltip>
                  )}
                </div>
              );
            })}
            {mayGenerateCollection && (
              <Button
                size="small"
                type="text"
                icon={<PlusOutlined />}
                onClick={() => setGenerateOpen(true)}
                style={{ fontSize: 11, justifyContent: 'flex-start', marginTop: 4 }}
                data-testid="spec-generate-collection"
              >
                {t('workbench.editors.spec.generate.button')}
              </Button>
            )}
          </div>
        }
      >
        <Badge dot={anyDrift} offset={[-2, 2]} title={anyDrift ? t('workbench.editors.spec.update.driftedBadge') : undefined}>
          <Button size="small" style={{ fontSize: 11 }} data-testid="spec-collections-popover">
            {t('workbench.editors.spec.generate.collectionsButton')} ({linkedCollections.length})
          </Button>
        </Badge>
      </Popover>
    );

  // The face switch, where the format has a page, then Lint on every
  // spec: what was checked here is everyone's to read. Preview fronts
  // the Spec Preview window, which otherwise opens from the rail alone.
  const headerActions = (
    <>
      {specFormatHasVisual(spec.format) && (
        <SpecFaceSwitch face={face} onChange={(next) => setSpecFace(specUid, next)} />
      )}
      <SpecLintButton
        problems={problems}
        standing={rules.standing}
        runHere={rules.runHere}
        format={spec.format}
        rulesFile={rulesFile}
        onCheckAgain={rules.checkAgain}
        specPath={spec.path}
        rootFileName={rootFile.fileName}
        workspaceId={workspaceId}
      />
      <Button size="small" onClick={postSpecPreviewReveal} style={{ fontSize: 11 }} data-testid="spec-preview-open">
        {t('workbench.editors.spec.preview.button')}
      </Button>
      {(!isAsyncApi || asyncApiGeneratable) && generateAction}
      {isOpenApi && (
        <AddSpecToMockButton
          workspaceId={workspaceId}
          specName={spec.name}
          content={rootFile.content}
          editorDirty={isDirty}
          nameRef={nameRef}
          onFolded={handleAddToMockFolded}
          onOpenMock={onOpenMock}
        />
      )}
    </>
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}>
        <EditorHeader
          title={headerTitle}
          actions={headerActions}
          overflowItems={
            addToMockPress === null
              ? undefined
              : [
                  {
                    key: 'add-to-mock',
                    label: <span data-testid="spec-add-to-mock-menu">{t('workbench.editors.mock.fromSpec.menu')}</span>,
                    onClick: addToMockPress,
                  },
                ]
          }
          shell={shell.headerProps}
        />
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 8 }}>
          {face !== 'visual' && (
            <SpecEditorToolbar
              formatLabel={specFormatLabel(spec.format, version)}
              upgradeTo={upgradeTo}
              onUpgrade={handleUpgrade}
              syntaxLabel={syntaxLabel}
              syntax={textSyntax}
              onConvert={handleConvert}
              language={language}
              actionsTarget={actionsRef}
              wrap={wrap}
              onWrapChange={setWrap}
              getText={getText}
              onGoToSymbol={handleGoToSymbol}
            />
          )}
          {face === 'visual' && visual !== null && (
            <EditorSizesProvider step={SPEC_SIZE_STEP}>
              <SpecVisualPage
                visual={visual}
                grouping={grouping}
                onGrouping={(next) => setSpecGrouping(specUid, next)}
                fallbackTitle={spec.name}
                formatMark={
                  upgradeTo !== null && (
                    <SpecFormatMark
                      label={specFormatLabel(spec.format, version)}
                      upgradeTo={upgradeTo}
                      onUpgrade={handleUpgrade}
                      testId="spec-visual-format"
                    />
                  )
                }
                added={added}
                revealed={revealed}
                onReveal={handleReveal}
                onOpened={handlePageOpened}
                onInsert={handlePageInsert}
                onRename={handlePageRename}
                onRemove={handlePageRemove}
                onField={handlePageField}
                onValue={handlePageValue}
                onListed={handlePageListed}
                onMember={handlePageMember}
                onWays={handlePageWays}
                onScheme={handlePageScheme}
                onName={handlePageName}
                onEntry={handlePageEntry}
                onItem={handlePageItem}
                onData={handlePageData}
                onShared={handlePageShared}
                onShowCode={handleShowCode}
                onHistory={handlePageHistory}
              />
            </EditorSizesProvider>
          )}
          <div style={{ flex: 1, minHeight: 0, display: face === 'visual' ? 'none' : 'flex', flexDirection: 'column' }}>
            <CodeEditor
              fill
              value={draft}
              onChange={setDraft}
              language={language}
              variableAutoComplete={false}
              linkDetection
              actions="external"
              actionsRef={actionsRef}
              wordWrapOverride={wordWrapOverride}
              onEditorMount={handleEditorMount}
            />
          </div>
        </div>
        {isGraphql ? (
          <GenerateGraphqlCollectionModal
            open={generateOpen}
            spec={spec}
            content={rootFile.content}
            editorDirty={isDirty}
            mayGenerate={mayGenerateCollection}
            onCancel={() => setGenerateOpen(false)}
          />
        ) : isProtobuf ? (
          <GenerateProtoCollectionModal
            open={generateOpen}
            spec={spec}
            content={rootFile.content}
            editorDirty={isDirty}
            mayGenerate={mayGenerateCollection}
            onCancel={() => setGenerateOpen(false)}
          />
        ) : isAsyncApi ? (
          <GenerateWsCollectionModal
            open={generateOpen}
            spec={spec}
            content={rootFile.content}
            editorDirty={isDirty}
            mayGenerate={mayGenerateCollection}
            onCancel={() => setGenerateOpen(false)}
          />
        ) : (
          <GenerateCollectionModal
            open={generateOpen}
            spec={spec}
            content={rootFile.content}
            editorDirty={isDirty}
            mayGenerate={mayGenerateCollection}
            onCancel={() => setGenerateOpen(false)}
          />
        )}
        {updateTarget !== null && (
          <UpdateCollectionModal
            open
            spec={spec}
            content={rootFile.content}
            collection={updateTarget}
            editorDirty={isDirty}
            mayUpdate={mayUpdateCollection}
            onCancel={() => setUpdateTarget(null)}
          />
        )}
        <SpecProblemsStrip
          problems={problems}
          rules={rules.standing}
          onCheckAgain={rules.checkAgain}
          onReveal={handleRevealProblem}
        />
      </div>
    </EntityScopeProvider>
  );
};

export default SpecEditorTab;
