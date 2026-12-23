import { RightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

/** How a pillar is laid out: a card of the popup's two columns, or a row of the side panel's stack. */
export type PillarLayout = 'card' | 'row';

interface PillarCardProps {
  pillar: 'interceptor' | 'api-requests';
  layout: PillarLayout;
  mark: React.ReactNode;
  name: string;
  /** What the area holds, in a line; `null` while it is not known. */
  fact: string | null;
  /**
   * What is said of the tab beside the fact, and the act that answers it: on
   * the fact's line and beside the side action in a card, on a line of their
   * own under a row.
   */
  note?: React.ReactNode;
  act?: React.ReactNode;
  onOpen: () => void;
  /** A control that shows the area's state, drawn beside its name. */
  state?: React.ReactNode;
  /** The side action: make a new one. */
  create?: React.ReactNode;
  /** The pillar's companion, drawn under it. */
  children: React.ReactNode;
}

/**
 * One pillar of the home. A press anywhere on it opens the area: one
 * button lies under the whole face, and the controls drawn on the face
 * sit above it.
 */
const PillarCard: React.FC<PillarCardProps> = ({
  pillar,
  layout,
  mark,
  name,
  fact,
  note,
  act,
  onOpen,
  state,
  create,
  children,
}) => {
  const t = useT();
  const text = (
    <>
      <div className="oh-home-card-name">{name}</div>
      <div className="oh-home-fact">
        {fact ?? ' '}
        {layout === 'card' && note && <> · {note}</>}
      </div>
    </>
  );
  return (
    <section className="oh-home-card" data-pillar={pillar}>
      <div className="oh-home-card-face">
        <button type="button" className="oh-home-press" aria-label={name} onClick={onOpen} />
        {layout === 'card' ? (
          <>
            <div className="oh-home-card-top">
              <span className="oh-home-tile oh-home-tile-big">{mark}</span>
              <span className="oh-home-spacer" />
              {state}
              <RightOutlined className="oh-home-chevron" />
            </div>
            {text}
            <div className="oh-home-card-foot">
              <span className="oh-home-open-pill">{t('popup.home.open')}</span>
              {create}
              {act}
            </div>
          </>
        ) : (
          <>
            <span className="oh-home-tile">{mark}</span>
            <div className="oh-home-text">{text}</div>
            {state}
            {create}
            <RightOutlined className="oh-home-chevron" />
            {(note || act) && (
              <div className="oh-home-card-say">
                <span className="oh-home-fact">{note}</span>
                {act}
              </div>
            )}
          </>
        )}
      </div>
      {children}
    </section>
  );
};

export default PillarCard;
