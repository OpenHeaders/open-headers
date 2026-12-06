/**
 * Filter Syntax › Text filters — bare terms, negation and exact phrases.
 * Each card's diagram filters the SAME five-request example capture
 * (`filter-example.tsx`), so every card is a different slice of one
 * picture.
 */

import { Card, Tag } from 'antd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Anchor, DiagramFrame, DocParagraph } from '@openheaders/ui/shared/docs/shared';
import { FilterExample } from '../../filter-example';

const CARD_STYLE = { marginBottom: 8 } as const;

export function FilterTextSection() {
  const t = useT();
  return (
    <div>
      <DocParagraph>
        {t('panel.docs.filterSyntax.intro1Prefix')} <code>key:value</code>{' '}
        {t('panel.docs.filterSyntax.intro1Suffix')}
      </DocParagraph>

      <Anchor id="filter-text">
        <Card
          title={t('panel.docs.filterSyntax.textTitle')}
          extra={
            <Tag color="blue">
              <code>api users</code>
            </Tag>
          }
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.text1')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.textCaption')}>
            <FilterExample
              filter="api users"
              verdicts={[
                { id: 'users', pass: true },
                { id: 'login', pass: false, reason: 'contains “api” but not “users”' },
                { id: 'app', pass: false, reason: 'contains neither term' },
                { id: 'font', pass: false, reason: 'contains neither term' },
                { id: 'pixel', pass: false, reason: 'contains neither term' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-negation">
        <Card
          title={t('panel.docs.filterSyntax.negationTitle')}
          extra={<Tag color="blue">-term</Tag>}
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.negation1Prefix')} <code>-</code>{' '}
          {t('panel.docs.filterSyntax.negation1Middle')} <code>-analytics</code>{' '}
          {t('panel.docs.filterSyntax.negation1Middle2')} <code>-domain:ads.example</code>,{' '}
          <code>-is:from-cache</code>.
          <DiagramFrame caption={t('panel.docs.filterSyntax.negationCaption')}>
            <FilterExample
              filter="-analytics"
              verdicts={[
                { id: 'users', pass: true },
                { id: 'login', pass: true },
                { id: 'app', pass: true },
                { id: 'font', pass: true },
                { id: 'pixel', pass: false, reason: 'URL contains “analytics”' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-phrase">
        <Card title={t('panel.docs.filterSyntax.phraseTitle')} extra={<Tag color="blue">"…"</Tag>} style={CARD_STYLE}>
          {t('panel.docs.filterSyntax.phrase1Prefix')} <code>?</code> {t('panel.docs.filterSyntax.phrase1Or')}{' '}
          <code>=</code> {t('panel.docs.filterSyntax.phrase1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.phraseCaption')}>
            <FilterExample
              filter='"users?page=2"'
              verdicts={[
                { id: 'users', pass: true },
                { id: 'login', pass: false, reason: 'no such phrase in the URL' },
                { id: 'app', pass: false, reason: 'no such phrase in the URL' },
                { id: 'font', pass: false, reason: 'no such phrase in the URL' },
                { id: 'pixel', pass: false, reason: 'no such phrase in the URL' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>
    </div>
  );
}
