/**
 * WsSpecTab — the AsyncAPI binding surface, in the one column every
 * Spec tab has (`DefinitionColumn`): the spec box (link a workspace
 * AsyncAPI spec, ids-only; let it go; open it; read it again), the
 * census summary, the channel browser (pick a message row to land its
 * synthesized example on the compose surface), and every census issue
 * named honestly. A linked spec that is gone, or whose text does not
 * read, is the card on top.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tree, Typography } from 'antd';
import type React from 'react';
import DefinitionColumn, { type DefinitionFault } from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { useSpecMadeHere } from '../shared/useSpecMadeHere';
import type { WsComposeAids } from './useWsComposeAids';

const { Text } = Typography;

interface WsSpecTabProps {
  aids: WsComposeAids;
  workspaceId: string | null;
  /** Whether the person may make a spec — the import and the spec made here. */
  mayCreateSpec: boolean;
  onLinkSpec: (specUid: string) => void;
  onUnlinkSpec: () => void;
}

const WsSpecTab: React.FC<WsSpecTabProps> = ({ aids, workspaceId, mayCreateSpec, onLinkSpec, onUnlinkSpec }) => {
  const t = useT();
  const made = useSpecMadeHere({
    workspaceId,
    mayCreateSpec,
    kind: 'websocket',
    onLinked: onLinkSpec,
    testid: 'websocket-spec-tab',
  });
  const { asyncapiSpecs, linkedSpecUid, linkedSpec, census, refreshCensus, browserTree, handleBrowserSelect } = aids;
  const fault: DefinitionFault | null =
    linkedSpecUid !== null && linkedSpec === null
      ? { sentence: t('workbench.editors.request.definition.specMissing'), details: [] }
      : census.parseError !== null
        ? {
            sentence: t('workbench.editors.request.definition.unreadable'),
            details: [census.parseError],
            onRetry: refreshCensus,
          }
        : null;
  return (
    <>
      {made.picker}
      <DefinitionColumn
        testid="websocket-spec-tab"
        fault={fault}
        {...made.rows}
        box={
          <SpecBox
            testid="websocket-spec-select"
            specs={asyncapiSpecs}
            value={linkedSpecUid}
            placeholder={t('workbench.editors.websocket.spec.selectPlaceholder')}
            format="AsyncAPI"
            onChange={(specUid) => (specUid === undefined ? onUnlinkSpec() : onLinkSpec(specUid))}
            onRefresh={refreshCensus}
            readAt={census.readAt}
          />
        }
      >
        {census.census && (
          <Text type="secondary" style={{ fontSize: 11 }}>
            {t('workbench.editors.websocket.spec.summary', {
              servers: census.census.servers.length,
              channels: census.census.channels.length,
              operations: census.census.operations.length,
            })}
          </Text>
        )}
        {browserTree.length > 0 && (
          <div data-testid="ws-asyncapi-browser">
            <Text type="secondary" style={{ display: 'block', fontSize: 11, marginBottom: 4 }}>
              {t('workbench.editors.websocket.spec.browser.hint')}
            </Text>
            <Tree
              treeData={browserTree}
              showIcon
              defaultExpandAll
              selectedKeys={[]}
              onSelect={handleBrowserSelect}
              blockNode
            />
          </div>
        )}
        {census.census?.issues.map((issue) => (
          <Text key={`${issue.kind}:${issue.reference}`} type="warning" style={{ fontSize: 11 }}>
            {`${issue.kind}: ${issue.reference}`}
          </Text>
        ))}
      </DefinitionColumn>
    </>
  );
};

export default WsSpecTab;
