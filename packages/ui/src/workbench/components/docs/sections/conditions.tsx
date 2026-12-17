import { Tag } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  ActionsRuleAnatomyDiagram,
  ConditionsHostVsOriginDiagram,
  ConditionsMatchingDiagram,
  DomainTypeDiagram,
  ExcludeDomainsDiagram,
  HeadersConditionDiagram,
  InitiatorDomainsDiagram,
  MethodsDiagram,
  RequestDomainsDiagram,
  ResourceTypesDiagram,
  UrlPatternDiagram,
  UrlRegexDiagram,
} from '../diagrams';
import {
  Anchor,
  BrowserTag,
  DiagramFrame,
  DocCard,
  DocLink,
  DocParagraph,
  OnThisPage,
  SurfaceContext,
} from '@openheaders/ui/shared/docs/shared';

// ── Conditions Reference (one section, multiple sub-anchors) ─────

export const ConditionsSection: React.FC = () => {
  const t = useT();
  return (
    <>
      <SurfaceContext surfaces={['popup', 'side-panel', 'workbench', 'devtools']} />
      <DocParagraph>
        {t('workbench.docs.body.conditions.intro1Prefix')}{' '}
        <code>declarativeNetRequest</code> {t('workbench.docs.body.conditions.intro1Suffix')}
      </DocParagraph>
      <DocParagraph>
        {t('workbench.docs.body.conditions.intro2Prefix')}{' '}
        <strong>{t('workbench.docs.body.conditions.exclStrong')}</strong>{' '}
        {t('workbench.docs.body.conditions.intro2Suffix')}
      </DocParagraph>
      <DiagramFrame caption={t('workbench.docs.body.conditions.anatomyCaption')}>
        <ActionsRuleAnatomyDiagram focus="conditions" />
      </DiagramFrame>
      <DiagramFrame caption={t('workbench.docs.body.conditions.matchingCaption')}>
        <ConditionsMatchingDiagram />
      </DiagramFrame>
      <DiagramFrame caption={t('workbench.docs.body.conditions.hostVsOriginCaption')}>
        <ConditionsHostVsOriginDiagram />
      </DiagramFrame>
      <OnThisPage />

      <Anchor id="url-pattern">
        <DocCard
          title={t('workbench.docs.body.conditions.urlPatternTitle')}
          extra={<Tag color="blue">urlFilter</Tag>}
        >
          {t('workbench.docs.body.conditions.urlPattern1Prefix')} <code>*</code>{' '}
          {t('workbench.docs.body.conditions.urlPattern1Middle')} <code>*://</code>{' '}
          {t('workbench.docs.body.conditions.urlPattern1Middle2')} <code>https://</code>{' '}
          {t('workbench.docs.body.conditions.urlPattern1Suffix')} <code>||openheaders.com^</code>{' '}
          {t('workbench.docs.body.conditions.urlPatternDomainAnchor')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.urlPatternCaption')}>
            <UrlPatternDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="url-regex">
        <DocCard
          title={t('workbench.docs.body.conditions.urlRegexTitle')}
          extra={<Tag color="purple">regexFilter</Tag>}
        >
          {t('workbench.docs.body.conditions.urlRegex1')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.urlRegexCaption')}>
            <UrlRegexDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="request-domains">
        <DocCard
          title={t('workbench.docs.body.conditions.requestDomainsTitle')}
          extra={<Tag color="green">requestDomains</Tag>}
        >
          {t('workbench.docs.body.conditions.requestDomains1Prefix')}{' '}
          <code>api.</code>, <code>cdn.</code>, <code>www.</code>
          {t('workbench.docs.body.conditions.requestDomains1Suffix')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.requestDomainsCaption')}>
            <RequestDomainsDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="exclude-domains">
        <DocCard
          title={t('workbench.docs.body.conditions.excludeDomainsTitle')}
          extra={<Tag color="warning">excludedRequestDomains</Tag>}
        >
          {t('workbench.docs.body.conditions.excludeDomains1')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.excludeDomainsCaption')}>
            <ExcludeDomainsDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="initiator-domains">
        <DocCard
          title={t('workbench.docs.body.conditions.initiatorDomainsTitle')}
          extra={<Tag>initiatorDomains</Tag>}
        >
          {t('workbench.docs.body.conditions.initiatorDomains1')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.initiatorDomainsCaption')}>
            <InitiatorDomainsDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="methods">
        <DocCard
          title={t('workbench.docs.body.conditions.methodsTitle')}
          extra={<Tag>requestMethods</Tag>}
        >
          {t('workbench.docs.body.conditions.methods1')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.methodsCaption')}>
            <MethodsDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="condition-resource-types">
        <DocCard
          title={t('workbench.docs.body.conditions.resourceTypesTitle')}
          extra={<Tag>resourceTypes</Tag>}
        >
          {t('workbench.docs.body.conditions.resourceTypes1Prefix')}{' '}
          <DocLink to="resource-types">{t('workbench.docs.body.conditions.resourceTypesLink')}</DocLink>{' '}
          {t('workbench.docs.body.conditions.resourceTypes1Suffix')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.resourceTypesCaption')}>
            <ResourceTypesDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="domain-type">
        <DocCard
          title={t('workbench.docs.body.conditions.domainTypeTitle')}
          extra={<Tag>domainType</Tag>}
        >
          {t('workbench.docs.body.conditions.domainType1Prefix')} <code>firstParty</code>{' '}
          {t('workbench.docs.body.conditions.domainType1Middle')} <code>thirdParty</code>{' '}
          {t('workbench.docs.body.conditions.domainType1Suffix')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.domainTypeCaption')}>
            <DomainTypeDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>

      <Anchor id="headers">
        <DocCard
          title={t('workbench.docs.body.conditions.headersTitle')}
          extra={<BrowserTag min="chrome-128" />}
        >
          {t('workbench.docs.body.conditions.headers1')}
          <DiagramFrame caption={t('workbench.docs.body.conditions.headersCaption')}>
            <HeadersConditionDiagram />
          </DiagramFrame>
        </DocCard>
      </Anchor>
    </>
  );
};
