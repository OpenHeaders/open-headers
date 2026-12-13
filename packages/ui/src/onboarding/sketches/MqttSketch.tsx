import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { Method } from './parts';

const CREATED = '{"change":"created","order":{"id":1043}}';
const UPDATED = '{"change":"updated","order":{"id":1042}}';

/** An MQTT session: where it dials, that it is connected, what went by. */
const MqttSketch: React.FC = () => {
  const t = useT();
  return (
    <div className="onb-sk" data-sketch="mqtt">
      <div className="onb-row onb-req-top">
        <span className="onb-field">
          <Method name="MQTT" />
        </span>
        <span className="onb-field onb-mono onb-grow">ws://api.openheaders.com/mqtt</span>
        <span className="onb-okchip">{t('workbench.editors.mqtt.session.connectedBadge')}</span>
      </div>
      <div className="onb-tl-row">
        <i className="onb-arr is-in">↓</i>
        <span className="onb-chip is-a">orders/1043/events</span>
        <span className="onb-mono">{CREATED}</span>
      </div>
      <div className="onb-tl-row">
        <i className="onb-arr is-in">↓</i>
        <span className="onb-chip is-b">orders/1042/events</span>
        <span className="onb-mono">{UPDATED}</span>
      </div>
      <div className="onb-tl-row">
        <i className="onb-arr is-out">↑</i>
        <span className="onb-chip is-b">orders/1042/events</span>
        <span className="onb-mono">{UPDATED}</span>
      </div>
      <div className="onb-tl-row">
        <i className="onb-arr is-sub">+</i>
        {t('workbench.editors.mqtt.timeline.subscribed')}
        <span className="onb-chip is-c">orders/+/events</span>
      </div>
      <div className="onb-tl-row">
        <i className="onb-arr is-ok">✓</i>
        {t('workbench.editors.mqtt.timeline.connected')}
      </div>
      <div className="onb-net-pad" />
    </div>
  );
};

export default MqttSketch;
