/**
 * The release notes of the build this server runs, in a box as tall as
 * they are and at most the room its page has left: a long entry scrolls
 * inside it. A build that ships none keeps the box and says so inside
 * it, as a list with no line does. Images are shown as links: a render
 * must not fetch, and offline a link stays an honest pointer.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { demoteImagesToLinks } from '../../../../shared/markdown/demote-images';
import { MarkdownView } from '../../../../shared/markdown/MarkdownView';
import EmptyList from '../EmptyList';
import { CardTitle } from '../OpenCard';
import { SERVER_ADMIN_SECTION_MAP } from '../sections';

/** The longest line the notes are read in. */
const MEASURE_PX = 720;

const ReleaseNotes: React.FC<{ notes: string | null }> = ({ notes }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <section
      className="oh-admin-server-notes"
      style={{
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        padding: '10px 12px 0',
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        overflow: 'hidden',
      }}
      data-testid="server-admin-release-notes"
    >
      <CardTitle>{t('workbench.serverAdmin.notes.sectionTitle')}</CardTitle>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', paddingBottom: 12 }}>
        {notes === null ? (
          <EmptyList
            icon={SERVER_ADMIN_SECTION_MAP.get('server')?.icon}
            title={t('workbench.serverAdmin.notes.empty')}
          />
        ) : (
          <div style={{ maxWidth: MEASURE_PX }}>
            <MarkdownView>{demoteImagesToLinks(notes)}</MarkdownView>
          </div>
        )}
      </div>
    </section>
  );
};

export default ReleaseNotes;
