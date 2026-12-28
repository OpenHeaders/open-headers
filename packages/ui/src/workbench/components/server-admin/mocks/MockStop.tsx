/**
 * What a line offers: Stop, behind a confirm of its own — a row's
 * action (`RowActions`), quiet until its row is under the pointer or
 * holds the keyboard's focus, and held while the confirm is asking or
 * the stop is being made. Its face is the mock's own Stop: the square
 * and the word. The confirm says what the reader cannot undo: only a
 * member of the mock's workspace starts it again.
 */

import { Button, Popconfirm } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONFIRM_LOOK } from '../OpenCard';
import RowActions from '../RowActions';
import { lineIdOf, type MockLine } from './mock-line';

const MockStop: React.FC<{ line: MockLine; stopping: boolean; onStop: (line: MockLine) => void }> = ({
  line,
  stopping,
  onStop,
}) => {
  const t = useT();
  const [asking, setAsking] = useState(false);
  return (
    <RowActions held={asking || stopping}>
      <Popconfirm
        title={t('workbench.serverAdmin.mocks.stopConfirmTitle')}
        description={t('workbench.serverAdmin.mocks.stopConfirmBody', { workspace: line.workspace.name })}
        okText={t('workbench.editors.request.send.stop')}
        cancelText={t('shared.action.cancel')}
        okButtonProps={{ danger: true }}
        onConfirm={() => onStop(line)}
        onOpenChange={setAsking}
        styles={CONFIRM_LOOK}
        placement="topRight"
      >
        <Button
          type="text"
          size="small"
          danger
          icon={<span aria-hidden="true" className="oh-wf-stop-square" style={{ display: 'inline-block' }} />}
          loading={stopping}
          data-testid={`server-admin-mock-stop-${lineIdOf(line)}`}
        >
          {t('workbench.editors.request.send.stop')}
        </Button>
      </Popconfirm>
    </RowActions>
  );
};

export default MockStop;
