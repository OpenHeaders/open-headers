/**
 * What the switch for requests from joined devices is about, as a still
 * of what a joined device shows: the request editors' place button and,
 * while the switch is on, the list it opens with this server picked;
 * while it is off, the sentence a send to this server is refused with.
 * The button's face, the list and the sentence are the editors' own
 * parts, so the still never says other than they do. Nothing in it is
 * pressable: it is inert, and a screen reader passes it by — the card's
 * own sentences say the same in words.
 */

import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { PLACE_BUTTON_LOOK, PlaceButtonFace } from '../../../execution-place/PlaceButtonFace';
import { PlaceRoster, type PlaceRosterRow } from '../../../execution-place/PlaceRoster';
import { useWorkspaceServerName } from '../../../execution-place/useWorkspaceServerName';
import RefusedSendBox from '../../shared/RefusedSendBox';

/** Every place a joined device may list, each able to run the send. */
const PLACES: readonly PlaceRosterRow[] = [
  { role: 'here', available: true },
  { role: 'desktop-app', available: true },
  { role: 'workspace-server', available: true },
];

const RequestPlacePicture: React.FC<{ allowed: boolean }> = ({ allowed }) => {
  const t = useT();
  const { token } = theme.useToken();
  const serverName = useWorkspaceServerName();
  return (
    <div
      inert
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        marginTop: 10,
        padding: 10,
        borderRadius: 8,
        background: token.colorFillQuaternary,
        userSelect: 'none',
      }}
      data-testid="server-admin-requests-picture"
      data-allowed={allowed ? 'true' : 'false'}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, fontSize: 11, color: token.colorTextSecondary }}>
          {allowed
            ? t('workbench.serverAdmin.requests.pictureAllowed')
            : t('workbench.serverAdmin.requests.pictureRefused')}
        </span>
        <Button size="small" style={PLACE_BUTTON_LOOK}>
          <PlaceButtonFace place="workspace-server" />
        </Button>
      </div>
      {allowed ? (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: token.colorBgElevated,
            boxShadow: token.boxShadowSecondary,
          }}
        >
          <PlaceRoster
            title={t('shared.executionPlace.picker.title')}
            rows={PLACES}
            selected="workspace-server"
            serverName={serverName}
          />
        </div>
      ) : (
        <RefusedSendBox>{t('shared.peerExecute.serverDisabled', { place: serverName })}</RefusedSendBox>
      )}
    </div>
  );
};

export default RequestPlacePicture;
