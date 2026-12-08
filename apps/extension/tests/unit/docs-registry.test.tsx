// @vitest-environment jsdom
/**
 * The Docs pages' lists hold together. A host files its pages under the
 * areas they are about, and a page names its parts once, in that list;
 * this suite holds the list against what the page really draws and
 * against every link a page carries:
 *
 *   • the workbench's pages stand under the app's own areas, the
 *     sidebar's views by the sidebar's names and marks, each area with
 *     a mark and a line of its own, each page with its icon;
 *   • an area of one run of pages has no small label, an area of
 *     several labels each;
 *   • a page is filed under its area, then its group's label — on its
 *     own page and in its (i) card alike;
 *   • no id is held twice in a host's list;
 *   • a page draws exactly the parts its entry names, in that order;
 *   • a link inside a page lands on a page or a part its host holds;
 *   • "On this page" lists the page's own parts, sub-headings left out;
 *   • a page’s cards are the window’s own, at its text size — none of
 *     the library’s;
 *   • the two areas new to the window hold an Overview each: a card a
 *     part, the names it quotes the app’s own, the kinds of step that
 *     work on a connection said only where the host offers them;
 *   • the status pills' pages are pages of the workbench;
 *   • the panel's Filter Syntax is one area of four pages, a page a
 *     kind of token, and a filter box's card opens the one on its
 *     toggles.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import { SisternodeOutlined } from '@ant-design/icons';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import PanelDocsWindow from '@openheaders/ui/panel/components/docs/PanelDocsWindow';
import { FILTER_BOX_DOC_ID, FILTER_SYNTAX_AREA } from '@openheaders/ui/panel/components/docs/registry';
import { DEBUG_DOCS_SECTION_ID } from '@openheaders/ui/shared/debug-mode';
import { buildDocIndex, type DocArea, type DocSection, docFilingKeys } from '@openheaders/ui/shared/docs/registry';
import { DocSectionContext, SectionRegistryContext } from '@openheaders/ui/shared/docs/shared';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import { ApiRequestsIcon, RequestRulesIcon, VariablesIcon } from '@openheaders/ui/shared/icons';
import { STATUS_DOCS_SECTION_ID } from '@openheaders/ui/shared/status';
import { OpenHeadersMark } from '@openheaders/ui/workbench/components/docs/OpenHeadersMark';
import {
  DOC_AREAS,
  DOC_AREAS_WITH_FILTER_SYNTAX,
  hostDocAreas,
  WORKBENCH_DOCS,
} from '@openheaders/ui/workbench/components/docs/registry';
import DocInfo from '@openheaders/ui/workbench/components/shared/DocInfo';
import { ALL_REQUEST_KINDS } from '@openheaders/ui/workbench/request-kind-menu';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isValidElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const t = getTranslator(DEFAULT_LOCALE);

/** The workbench's list on a host with the Traffic Monitor — every page a host can hold. */
function fullWorkbenchAreas(): readonly DocArea[] {
  registerCapability('liveNetwork', () => true);
  try {
    return hostDocAreas();
  } finally {
    unregisterCapability('liveNetwork');
  }
}

const HOSTS: [string, readonly DocArea[]][] = [
  ['the workbench', DOC_AREAS],
  ['the workbench with the Traffic Monitor', fullWorkbenchAreas()],
  ['the DevTools panel', DOC_AREAS_WITH_FILTER_SYNTAX],
];

const sectionsOf = (areas: readonly DocArea[]): DocSection[] =>
  areas.flatMap((area) => area.groups.flatMap((group) => [...group.sections]));

/** Every page a host can hold, once: the list of the two hosts that hold them all. */
const PAGES: [string, DocSection, readonly DocArea[]][] = sectionsOf(DOC_AREAS_WITH_FILTER_SYNTAX).map(
  (section): [string, DocSection, readonly DocArea[]] => [section.id, section, DOC_AREAS_WITH_FILTER_SYNTAX],
);

interface DrawnPage {
  /** The parts the page drew with `<Anchor>`, in document order. */
  parts: string[];
  /** Where each link inside the page goes. */
  links: string[];
  /** The "On this page" list's entries, as read. */
  onThisPage: string[];
  /** The titles of the page's cards, in order. */
  cards: string[];
  /** How many of the library's own cards the page drew. */
  libraryCards: number;
  container: HTMLElement;
}

function draw(section: DocSection): DrawnPage {
  const registered = new Set<string>();
  const { container } = render(
    <DocsNavProvider>
      <SectionRegistryContext.Provider
        value={(id, el) => {
          if (el) registered.add(id);
        }}
      >
        <DocSectionContext.Provider value={section}>
          <section.Component />
        </DocSectionContext.Provider>
      </SectionRegistryContext.Provider>
    </DocsNavProvider>,
  );
  return {
    parts: [...container.querySelectorAll('div[id]')].map((el) => el.id).filter((id) => registered.has(id)),
    links: [...container.querySelectorAll('[data-doc-link]')].map((el) => el.getAttribute('data-doc-link') ?? ''),
    onThisPage: [...container.querySelectorAll('a[href^="#"]')].map((el) => el.textContent ?? ''),
    cards: [...container.querySelectorAll('.oh-docs-card > .oh-docs-card-head > .oh-docs-card-title')].map(
      (el) => el.textContent ?? '',
    ),
    libraryCards: container.querySelectorAll('.ant-card').length,
    container,
  };
}

function sectionOf(id: string): DocSection {
  const target = WORKBENCH_DOCS.find(id);
  if (target === null) throw new Error(`the workbench holds no page ${id}`);
  return target.section;
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the workbench’s areas', () => {
  it('are the app’s own, each with its pages in reading order', () => {
    expect(
      DOC_AREAS.map((area) => [area.id, area.groups.map((group) => group.sections.map((section) => section.id))]),
    ).toEqual([
      ['open-headers', [['paradigm', 'comparison', 'roadmap']]],
      [
        'http-rules',
        [
          ['conditions', 'actions', 'request-tracking', 'execution'],
          ['header-actions', 'block', 'redirect', 'query-param', 'request-body'],
          ['response'],
          ['inject', 'delay'],
          ['resource-types', 'limitations'],
        ],
      ],
      ['api-requests', [['api-requests-overview']]],
      ['workflows', [['workflows-overview']]],
      ['variables', [['variables']]],
      ['workbench', [['multi-tab', 'system-status', 'debug-mode', 'keyboard-shortcuts']]],
    ]);
  });

  it('take the sidebar’s own name and mark where the sidebar has the view', () => {
    const names = new Map<string, string>(DOC_AREAS.map((area) => [area.id, area.nameKey]));
    expect(names.get('http-rules')).toBe('workbench.sidebar.view.httpRules');
    expect(names.get('api-requests')).toBe('workbench.sidebar.view.apiRequests');
    expect(names.get('workflows')).toBe('workbench.sidebar.view.workflows');
    expect(names.get('variables')).toBe('workbench.sidebar.view.variables');
    const marks = new Map<string, unknown>(
      DOC_AREAS.map((area) => [area.id, isValidElement(area.mark) ? area.mark.type : null]),
    );
    expect(marks.get('open-headers')).toBe(OpenHeadersMark);
    expect(marks.get('http-rules')).toBe(RequestRulesIcon);
    expect(marks.get('api-requests')).toBe(ApiRequestsIcon);
    expect(marks.get('workflows')).toBe(SisternodeOutlined);
    expect(marks.get('variables')).toBe(VariablesIcon);
  });

  it('say no area is new to the window, and hold an Overview alone in API Requests and in Workflows', () => {
    const areas = fullWorkbenchAreas();
    expect(areas.filter((area) => area.isNew === true).map((area) => area.id)).toEqual([]);
    const overviews = areas.filter((area) => area.id === 'api-requests' || area.id === 'workflows');
    expect(overviews.map((area) => sectionsOf([area]).map((section) => t(section.titleKey)))).toEqual([
      ['Overview'],
      ['Overview'],
    ]);
  });

  it.each(HOSTS)('%s gives every area a mark and a line no other area says', (_host, areas) => {
    expect(areas.filter((area) => !isValidElement(area.mark)).map((area) => area.id)).toEqual([]);
    const lines = areas.map((area) => area.summaryKey);
    expect(lines.filter((line, at) => lines.indexOf(line) !== at)).toEqual([]);
  });

  it.each(HOSTS)('%s labels each run of pages in an area of several, and none in an area of one', (_host, areas) => {
    for (const area of areas) {
      const labelled = area.groups.filter((group) => group.labelKey !== undefined).length;
      expect(labelled, area.id).toBe(area.groups.length > 1 ? area.groups.length : 0);
    }
  });

  it.each(HOSTS)('%s gives every page an icon', (_host, areas) => {
    expect(
      sectionsOf(areas)
        .filter((section) => !isValidElement(section.icon))
        .map((section) => section.id),
    ).toEqual([]);
  });
});

describe('what a page is filed under', () => {
  const filed = (id: string): readonly string[] => {
    const target = WORKBENCH_DOCS.find(id);
    if (target === null) throw new Error(`the workbench holds no page ${id}`);
    return docFilingKeys(target);
  };

  it('is its area, then its group’s label where the group has one', () => {
    expect(filed('conditions')).toEqual(['workbench.sidebar.view.httpRules', 'workbench.docs.nav.group.concepts']);
    expect(filed('url-regex')).toEqual(['workbench.sidebar.view.httpRules', 'workbench.docs.nav.group.concepts']);
    expect(filed('variables')).toEqual(['workbench.sidebar.view.variables']);
    expect(filed('debug-mode')).toEqual(['workbench.docs.nav.area.workbench']);
  });

  const cardKicker = async (docId: Parameters<typeof DocInfo>[0]['docId']): Promise<string> => {
    render(
      <DocsNavProvider>
        <DocInfo docId={docId} />
      </DocsNavProvider>,
    );
    fireEvent.click(screen.getByRole('button'));
    const kicker = await vi.waitFor(() => {
      const el = document.querySelector('.oh-info-popover-kicker');
      if (el === null) throw new Error('the (i) opened no card');
      return el;
    });
    return kicker.textContent ?? '';
  };

  it('is what a page’s (i) card says over its title', async () => {
    expect(await cardKicker('response-static')).toBe('Browser Interceptor · Modify Responses');
  });

  it('gives way to the page’s own title in the (i) card of a part', async () => {
    expect(await cardKicker('url-regex')).toBe('Conditions');
  });
});

describe('a host’s list of pages', () => {
  it.each(HOSTS)('%s holds no id twice', (_host, areas) => {
    const ids = sectionsOf(areas).flatMap((section) => [section.id, ...(section.parts ?? []).map((part) => part.id)]);
    expect(ids.filter((id, at) => ids.indexOf(id) !== at)).toEqual([]);
  });

  it.each(HOSTS)('%s puts a sub-heading under a part of its own page', (_host, areas) => {
    for (const section of sectionsOf(areas)) {
      const own = (section.parts ?? []).map((part) => part.id);
      for (const part of section.parts ?? []) {
        if (part.within !== undefined) expect(own, `${part.id} of ${section.id}`).toContain(part.within);
      }
    }
  });

  it('finds a page by its id, a part with its page, and nothing for an id it does not hold', () => {
    const index = buildDocIndex(DOC_AREAS);
    expect(index.find('conditions')).toMatchObject({
      section: { id: 'conditions' },
      part: null,
      area: { id: 'http-rules' },
      group: { labelKey: 'workbench.docs.nav.group.concepts' },
    });
    expect(index.find('url-regex')).toMatchObject({ section: { id: 'conditions' }, part: { id: 'url-regex' } });
    expect(index.find('auth')).toBeNull();
    expect(index.sections).toEqual(sectionsOf(DOC_AREAS));
  });
});

describe('a page', () => {
  it.each(PAGES)('%s draws exactly the parts its entry names, in that order', (_id, section) => {
    expect(draw(section).parts).toEqual((section.parts ?? []).map((part) => part.id));
  });

  it.each(PAGES)('%s links only to pages and parts its host holds', (_id, section, areas) => {
    const index = buildDocIndex(areas);
    expect(draw(section).links.filter((to) => index.find(to) === null)).toEqual([]);
  });
});

describe('a page’s cards', () => {
  it.each(PAGES)('%s draws none of the library’s', (_id, section) => {
    expect(draw(section).libraryCards).toBe(0);
  });

  it('are a card a part on Conditions, each under its part’s heading, its tag beside it', () => {
    const conditions = draw(sectionOf('conditions'));
    expect(conditions.cards).toEqual(conditions.onThisPage);
    expect(conditions.cards).toHaveLength(9);
    const first = conditions.container.querySelector('#url-pattern .oh-docs-card');
    expect(first?.querySelector('.oh-docs-card-head')?.textContent).toBe('URL PatternurlFilter');
    expect(first?.querySelector('.oh-docs-card-body')?.textContent).toContain('Wildcard pattern');
  });

  it('hold the shortcuts of each surface on Keyboard Shortcuts', () => {
    expect(draw(sectionOf('keyboard-shortcuts')).cards).toEqual(['Panels', 'Tabs', 'Navigation', 'Actions']);
  });
});

describe('an Overview page', () => {
  const terms = (page: DrawnPage, partId: string): string[] =>
    [...page.container.querySelectorAll(`#${partId} .oh-docs-terms dt`)].map((el) => el.textContent ?? '');

  const OVERVIEWS = ['api-requests-overview', 'workflows-overview'];

  it.each(OVERVIEWS)('%s is a card a part, under the part’s heading', (id) => {
    const section = sectionOf(id);
    expect(draw(section).cards).toEqual((section.parts ?? []).map((part) => t(part.titleKey)));
  });

  it.each(OVERVIEWS)('%s says every name it quotes, and ends on the pages still to come', (id) => {
    const page = draw(sectionOf(id));
    expect(page.container.textContent).not.toMatch(/\{[a-zA-Z]+\}/);
    expect(page.container.textContent?.endsWith('More pages of this area are on their way.')).toBe(true);
  });

  it('of API Requests names the cards, the kinds the create menus offer, and the editor’s tabs', () => {
    const page = draw(sectionOf('api-requests-overview'));
    expect(page.cards).toEqual(['Requests in the sidebar', 'Request editor', 'What a request can do']);
    expect([...page.container.querySelectorAll('.ant-tag')].map((el) => el.textContent)).toEqual(
      ALL_REQUEST_KINDS.map((kind) => t(kind.labelKey)),
    );
    expect(ALL_REQUEST_KINDS).toHaveLength(6);
    expect(page.container.querySelector('#api-requests-sidebar')?.textContent).toContain(
      'The API Requests view lists your collections under REQUESTS.',
    );
    expect(page.container.querySelector('#api-requests-sidebar')?.textContent).toContain(
      'The + of the section offers “New Collection”, “New Request” and “Import…”.',
    );
    expect(terms(page, 'api-requests-editor')).toEqual([
      'Docs',
      'Params',
      'Authorization',
      'Headers',
      'Body',
      'Scripts',
      'Settings',
    ]);
    expect(page.links).toEqual(['variables-requests', 'workflows-overview']);
  });

  it('of Workflows names the cards, what is set on a step, and where a run is read', () => {
    const page = draw(sectionOf('workflows-overview'));
    expect(page.cards).toEqual(['Workflows in the sidebar', 'Steps', 'Runs']);
    expect(terms(page, 'workflows-steps')).toEqual([
      'Depends on',
      'Run condition',
      'Success criteria',
      'Poll',
      'Retry policy',
      'Timeout',
      'Captures',
    ]);
    expect(terms(page, 'workflows-runs')).toEqual([
      'Last run',
      'Needs attention',
      'Environments',
      'History',
      'Workflow Status',
    ]);
    expect(page.container.querySelector('#workflows-runs')?.textContent).toContain(
      "Run, at the top of the workflow's tab, runs the saved workflow in the active environment.",
    );
    expect(page.container.querySelector('#workflows-runs')?.textContent).toContain(
      "The workflow's panel and the Workflow Status window say how a run went:",
    );
    expect(page.links).toEqual(['variables-workflows']);
  });

  it('of Workflows says the kinds of step that work on a connection only where the host offers them', () => {
    const says = (): string => draw(sectionOf('workflows-overview')).container.textContent ?? '';
    expect(says()).not.toContain('MQTT connection');
    cleanup();
    registerCapability('workflowSessionAuthoring', () => true);
    try {
      expect(says()).toContain(
        'a Listen step opens it and keeps it open until the run ends, a Send step publishes a saved message, and a Wait step waits for a message.',
      );
    } finally {
      unregisterCapability('workflowSessionAuthoring');
    }
  });
});

describe('"On this page"', () => {
  it('lists the page’s parts by their headings', () => {
    expect(draw(sectionOf('conditions')).onThisPage).toEqual([
      'URL Pattern',
      'URL Regex',
      'Request Domains',
      'Exclude Domains',
      'Initiator Domains',
      'Methods',
      'Resource Types',
      'Domain Type',
      'Response Headers',
    ]);
  });

  it('leaves a sub-heading out, though a link still lands on it', () => {
    const variables = sectionOf('variables');
    const listed = draw(variables).onThisPage;
    expect(listed).toHaveLength((variables.parts ?? []).filter((part) => part.within === undefined).length);
    expect(listed).toHaveLength(7);
    expect(WORKBENCH_DOCS.find('variables-vault')).toMatchObject({
      section: { id: 'variables' },
      part: { within: 'variables-scopes' },
    });
  });

  it('draws nothing on a page of few parts', () => {
    expect(draw(sectionOf('actions')).onThisPage).toEqual([]);
  });
});

describe('the status pills', () => {
  it.each([STATUS_DOCS_SECTION_ID, DEBUG_DOCS_SECTION_ID])('open a page the workbench holds — %s', (id) => {
    expect(WORKBENCH_DOCS.find(id)).toMatchObject({ part: null });
  });

  it('Debug mode’s page says its popover draws the browser, and its first diagram rings one drawn tab in place of a list', () => {
    const { container } = draw(sectionOf(DEBUG_DOCS_SECTION_ID));
    const page = container.textContent ?? '';
    expect(page).toContain(t('workbench.docs.body.debugMode.drawn1'));
    expect(page).not.toContain('Attached tabs');
    expect(page).not.toContain('Tab #11 · example.com');

    const surface = [...container.querySelectorAll('svg[role="img"]')].find(
      (svg) => svg.getAttribute('aria-label') === t('workbench.docs.diagrams.debugMode.surfaceAria'),
    );
    expect(surface?.querySelectorAll('[data-ring="attached"]')).toHaveLength(1);
    expect(surface?.textContent).toContain(t('workbench.docs.diagrams.debugMode.attached'));
  });
});

describe('the DevTools panel’s Docs window', () => {
  it('lists the workbench’s areas and Filter Syntax last — the very list of a workbench with the Traffic Monitor', () => {
    expect(DOC_AREAS_WITH_FILTER_SYNTAX.map((area) => area.id)).toEqual([
      'open-headers',
      'http-rules',
      'api-requests',
      'workflows',
      'variables',
      'workbench',
      'filter-syntax',
    ]);
    expect(fullWorkbenchAreas()).toBe(DOC_AREAS_WITH_FILTER_SYNTAX);
  });

  it('opens on a card an area, by the names the workbench gives them', () => {
    const { container } = render(
      <DocsNavProvider>
        <PanelDocsWindow onClose={() => undefined} />
      </DocsNavProvider>,
    );
    expect([...container.querySelectorAll('[data-docs-area] .oh-docs-area-name')].map((el) => el.textContent)).toEqual([
      'Open Headers',
      'Browser Interceptor',
      'API Requests',
      'Workflows',
      'Variables',
      'The workbench',
      'Filter Syntax',
    ]);
    expect(container.querySelectorAll('[data-docs-row]')).toHaveLength(0);
  });
});

describe('the panel’s Filter Syntax', () => {
  const panel = buildDocIndex([FILTER_SYNTAX_AREA]);

  it('is one area of four pages, none of them the whole syntax', () => {
    expect([FILTER_SYNTAX_AREA].map((area) => [area.id, area.groups.length])).toEqual([['filter-syntax', 1]]);
    expect(panel.sections.map((section) => [section.id, (section.parts ?? []).length])).toEqual([
      ['filter-syntax-text', 3],
      ['filter-syntax-properties', 7],
      ['filter-syntax-toggles', 3],
      ['filter-syntax-other-inputs', 0],
    ]);
  });

  it('opens a filter box’s card on the page of its toggles', () => {
    expect(panel.find(FILTER_BOX_DOC_ID)).toMatchObject({ section: { id: 'filter-syntax-toggles' }, part: null });
    expect(panel.find('filter-match-case')).toMatchObject({ section: { id: 'filter-syntax-toggles' } });
  });

  it('lists the property filters on their own page, and no list on a page of three', () => {
    const page = (id: string): DocSection => {
      const target = panel.find(id);
      if (target === null) throw new Error(`the panel holds no page ${id}`);
      return target.section;
    };
    expect(draw(page('filter-syntax-properties')).onThisPage).toEqual([
      'Domain',
      'Status Code',
      'Method',
      'MIME Type',
      'Response Header',
      'Larger Than',
      'From Cache',
    ]);
    expect(draw(page('filter-syntax-toggles')).onThisPage).toEqual([]);
  });
});
