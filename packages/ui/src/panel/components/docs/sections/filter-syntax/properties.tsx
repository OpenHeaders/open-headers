/**
 * Filter Syntax › Property filters — the `key:value` tokens of the
 * traffic filter, each card filtering the one example capture.
 */

import { Card, Tag } from 'antd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Anchor, DiagramFrame, DocParagraph, OnThisPage } from '@openheaders/ui/shared/docs/shared';
import { FilterExample } from '../../filter-example';

const CARD_STYLE = { marginBottom: 8 } as const;

export function FilterPropertiesSection() {
  const t = useT();
  return (
    <div>
      <DocParagraph>
        {t('panel.docs.filterSyntax.propertyIntroPrefix')} <code>key:value</code>{' '}
        {t('panel.docs.filterSyntax.propertyIntroSuffix')}
      </DocParagraph>
      <OnThisPage />

      <Anchor id="filter-domain">
        <Card
          title={t('panel.docs.filterSyntax.domainTitle')}
          extra={<Tag color="green">domain:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.domain1Prefix')} <code>api.</code>, <code>cdn.</code>, <code>static.</code>{' '}
          {t('panel.docs.filterSyntax.domain1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.domainCaption')}>
            <FilterExample
              filter="domain:openheaders.com"
              verdicts={[
                { id: 'users', pass: true },
                { id: 'login', pass: true },
                { id: 'app', pass: true },
                { id: 'font', pass: true },
                { id: 'pixel', pass: false, reason: 'hostname is tracker-example.net' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-status-code">
        <Card
          title={t('panel.docs.filterSyntax.statusCodeTitle')}
          extra={<Tag color="green">status-code:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.statusCode1')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.statusCodeCaption')}>
            <FilterExample
              filter="status-code:404"
              verdicts={[
                { id: 'users', pass: false, reason: 'status is 200' },
                { id: 'login', pass: false, reason: 'status is 201' },
                { id: 'app', pass: false, reason: 'status is 200' },
                { id: 'font', pass: true },
                { id: 'pixel', pass: false, reason: 'status is 200' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-method">
        <Card
          title={t('panel.docs.filterSyntax.methodTitle')}
          extra={<Tag color="green">method:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.method1Prefix')} <code>method:post</code>{' '}
          {t('panel.docs.filterSyntax.method1And')} <code>method:POST</code>{' '}
          {t('panel.docs.filterSyntax.method1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.methodCaption')}>
            <FilterExample
              filter="method:POST"
              verdicts={[
                { id: 'users', pass: false, reason: 'method is GET' },
                { id: 'login', pass: true },
                { id: 'app', pass: false, reason: 'method is GET' },
                { id: 'font', pass: false, reason: 'method is GET' },
                { id: 'pixel', pass: false, reason: 'method is GET' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-mime-type">
        <Card
          title={t('panel.docs.filterSyntax.mimeTypeTitle')}
          extra={<Tag color="green">mime-type:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.mime1Prefix')} <code>mime-type:json</code>{' '}
          {t('panel.docs.filterSyntax.mime1Catches')} <code>application/json</code>, <code>mime-type:image</code>{' '}
          {t('panel.docs.filterSyntax.mime1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.mimeCaption')}>
            <FilterExample
              filter="mime-type:json"
              verdicts={[
                { id: 'users', pass: true },
                { id: 'login', pass: true },
                { id: 'app', pass: false, reason: 'text/javascript' },
                { id: 'font', pass: false, reason: 'not a JSON response' },
                { id: 'pixel', pass: false, reason: 'image/gif' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-has-response-header">
        <Card
          title={t('panel.docs.filterSyntax.responseHeaderTitle')}
          extra={<Tag color="green">has-response-header:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.respHeader1Prefix')} (<code>x-cache</code>){' '}
          {t('panel.docs.filterSyntax.respHeader1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.respHeaderCaption')}>
            <FilterExample
              filter="has-response-header:x-cache"
              verdicts={[
                { id: 'users', pass: false, reason: 'no x-cache header' },
                { id: 'login', pass: false, reason: 'no x-cache header' },
                { id: 'app', pass: true },
                { id: 'font', pass: false, reason: 'no x-cache header' },
                { id: 'pixel', pass: false, reason: 'no x-cache header' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-larger-than">
        <Card
          title={t('panel.docs.filterSyntax.largerThanTitle')}
          extra={<Tag color="green">larger-than:</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.largerThan1')} <code>larger-than:100k</code>, <code>larger-than:1M</code>.
          <DiagramFrame caption={t('panel.docs.filterSyntax.largerThanCaption')}>
            <FilterExample
              filter="larger-than:100k"
              verdicts={[
                { id: 'users', pass: false, reason: '1.2 kB' },
                { id: 'login', pass: false, reason: '0.4 kB' },
                { id: 'app', pass: true },
                { id: 'font', pass: false, reason: '2.1 kB' },
                { id: 'pixel', pass: false, reason: '0.1 kB' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-from-cache">
        <Card
          title={t('panel.docs.filterSyntax.fromCacheTitle')}
          extra={<Tag color="green">is:from-cache</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.fromCache1Prefix')} <code>304</code>
          {t('panel.docs.filterSyntax.fromCache1Middle')} (<code>-is:from-cache</code>){' '}
          {t('panel.docs.filterSyntax.fromCache1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.fromCacheCaption')}>
            <FilterExample
              filter="is:from-cache"
              verdicts={[
                { id: 'users', pass: false, reason: 'served from the network' },
                { id: 'login', pass: false, reason: 'served from the network' },
                { id: 'app', pass: false, reason: 'served from the network' },
                { id: 'font', pass: false, reason: 'served from the network' },
                { id: 'pixel', pass: true },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>
    </div>
  );
}
