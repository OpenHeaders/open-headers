/**
 * ArrivalTrustTag — the chip a held leaf's Scripts tab carries in place
 * of the script mode's: the shield with its mark in the warning tone,
 * whose press opens the grant's box. Chip clicks never bubble to the
 * tab node — opening the box does not switch tabs. It keeps its own
 * lead, as the label's count and dot do.
 */

import { Popover, Tooltip, theme } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { ShieldAlertIcon } from '@openheaders/ui/shared/icons';
import ArrivalTrustBox from './ArrivalTrustBox';
import { scriptCarriersOf, scriptsCarriedBy } from './scripts-carried';
import type { TrustTarget } from './trust-target';

interface ArrivalTrustTagProps {
  target: TrustTarget;
  /** The workspace runs its scripts in Developer mode on this device. */
  developerMode: boolean;
}

/** The box with its count read off the page's trees — mounted only while the popover is open. */
const CountedBox: React.FC<ArrivalTrustTagProps> = ({ target, developerMode }) => {
  const { collectionTrees, folders, requests, graphqlRequests, grpcRequests, websocketRequests, mqttRequests } =
    useRequests();
  const scriptCount = useMemo(
    () =>
      scriptsCarriedBy(
        target,
        collectionTrees,
        scriptCarriersOf(folders, requests, graphqlRequests, grpcRequests, websocketRequests, mqttRequests),
      ),
    [target, collectionTrees, folders, requests, graphqlRequests, grpcRequests, websocketRequests, mqttRequests],
  );
  return <ArrivalTrustBox target={target} developerMode={developerMode} scriptCount={scriptCount} />;
};

const ArrivalTrustTag: React.FC<ArrivalTrustTagProps> = ({ target, developerMode }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const title = t('workbench.editors.request.arrivalTrust.title');

  return (
    <span
      onClick={(e) => e.stopPropagation()}
      style={{ display: 'inline-flex', verticalAlign: 'middle', marginLeft: 4 }}
    >
      <Popover
        open={open}
        onOpenChange={setOpen}
        trigger="click"
        placement="bottomLeft"
        arrow={false}
        destroyOnHidden
        content={<CountedBox target={target} developerMode={developerMode} />}
      >
        <Tooltip title={title} placement="top" mouseEnterDelay={0.3} open={open ? false : undefined}>
          <span
            role="button"
            tabIndex={0}
            aria-label={title}
            data-testid="oh-arrival-trust-tag"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              borderRadius: token.borderRadiusSM,
              background: hovered || open ? token.colorBgTextHover : 'transparent',
              color: token.colorWarning,
              fontSize: 12,
              cursor: 'pointer',
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            <ShieldAlertIcon />
          </span>
        </Tooltip>
      </Popover>
    </span>
  );
};

export default ArrivalTrustTag;
