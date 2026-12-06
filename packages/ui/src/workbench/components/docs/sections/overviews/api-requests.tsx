/**
 * API Requests: Overview.
 *
 * The names on this page are the app's own, read from where the app
 * draws them: the view and its sections from the sidebar, the kinds
 * from the create menus, the editor's tabs and what each is for from
 * the tool window's `(i)`.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  Anchor,
  Callout,
  DocCard,
  DocLink,
  DocParagraph,
  DocTerms,
  SurfaceContext,
} from '@openheaders/ui/shared/docs/shared';
import { Tag } from 'antd';
import type React from 'react';
import { ALL_REQUEST_KINDS } from '../../../../request-kind-menu';

/** The tabs of an HTTP request's editor, each with what the tool window's `(i)` says of it. */
const EDITOR_TABS: readonly { name: MessageKey; says: MessageKey }[] = [
  {
    name: 'workbench.toolWindows.info.apiRequests.docsLabel',
    says: 'workbench.toolWindows.info.apiRequests.docsDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.paramsLabel',
    says: 'workbench.toolWindows.info.apiRequests.paramsDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.authorizationLabel',
    says: 'workbench.toolWindows.info.apiRequests.authorizationDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.headersLabel',
    says: 'workbench.toolWindows.info.apiRequests.headersDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.bodyLabel',
    says: 'workbench.toolWindows.info.apiRequests.bodyDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.scriptsLabel',
    says: 'workbench.toolWindows.info.apiRequests.scriptsDesc',
  },
  {
    name: 'workbench.toolWindows.info.apiRequests.settingsLabel',
    says: 'workbench.toolWindows.info.apiRequests.settingsDesc',
  },
];

const LIST_STYLE: React.CSSProperties = { marginTop: 6, marginBottom: 0, paddingLeft: 22 };

export const ApiRequestsOverviewSection: React.FC = () => {
  const t = useT();
  const view = t('workbench.sidebar.view.apiRequests');
  return (
    <>
      <SurfaceContext surfaces={['workbench']} />
      <DocParagraph>{t('workbench.docs.body.apiRequests.intro', { view })}</DocParagraph>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '4px 0 12px' }}>
        {ALL_REQUEST_KINDS.map((kind) => (
          <Tag key={kind.key} style={{ marginInlineEnd: 0 }}>
            {t(kind.labelKey)}
          </Tag>
        ))}
      </div>

      <Anchor id="api-requests-sidebar">
        <DocCard title={t('workbench.docs.body.apiRequests.sidebarTitle')}>
          <DocParagraph>
            {t('workbench.docs.body.apiRequests.sidebar1', {
              view,
              section: t('workbench.sidebar.section.requests'),
            })}
          </DocParagraph>
          <DocParagraph>
            {t('workbench.docs.body.apiRequests.sidebar2', {
              newCollection: t('workbench.sidebar.menu.newCollection'),
              newRequest: t('workbench.sidebar.menu.newRequest'),
              importDoor: t('workbench.sidebar.menu.import'),
            })}
          </DocParagraph>
          <DocParagraph>
            {t('workbench.docs.body.apiRequests.sidebar3', {
              specs: t('workbench.sidebar.section.specs'),
              mocks: t('workbench.sidebar.section.mocks'),
              packages: t('workbench.sidebar.section.packageLibrary'),
            })}
          </DocParagraph>
        </DocCard>
      </Anchor>

      <Anchor id="api-requests-editor">
        <DocCard title={t('workbench.toolWindows.info.apiRequests.editorHeading')}>
          <DocParagraph>
            {t('workbench.docs.body.apiRequests.editor1', { send: t('workbench.editors.request.send.label') })}
          </DocParagraph>
          <DocTerms terms={EDITOR_TABS.map((tab) => ({ name: t(tab.name), says: t(tab.says) }))} />
        </DocCard>
      </Anchor>

      <Anchor id="api-requests-can">
        <DocCard title={t('workbench.docs.body.apiRequests.canTitle')}>
          <ul style={LIST_STYLE}>
            <li>
              <DocLink to="variables-requests">{t('workbench.docs.body.variables.requestsHeading')}</DocLink>{' '}
              {t('workbench.docs.body.apiRequests.canVariables')}
            </li>
            <li>
              <strong>{t('workbench.toolWindows.info.apiRequests.scriptsLabel')}</strong>{' '}
              {t('workbench.docs.body.apiRequests.canScripts')}
            </li>
            <li>
              <DocLink to="workflows-overview">{t('workbench.sidebar.view.workflows')}</DocLink>{' '}
              {t('workbench.docs.body.apiRequests.canWorkflow')}
            </li>
          </ul>
        </DocCard>
      </Anchor>

      <Callout kind="note">{t('workbench.docs.body.overview.more')}</Callout>
    </>
  );
};
