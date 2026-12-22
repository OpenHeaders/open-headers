/**
 * The place button's face: a run glyph and the place's mark, no words.
 * The button after Save wears it, and so does a still of that button
 * (`PLACE_BUTTON_LOOK` is the button's own cut around it).
 */

import { FunctionOutlined } from '@ant-design/icons';
import type { ExecutionPlaceRole } from '@openheaders/core/execution-place';
import type React from 'react';
import { PlaceMark } from './PlaceMark';

export const PLACE_BUTTON_LOOK: React.CSSProperties = { fontSize: 11, paddingInline: 6 };

export const PlaceButtonFace: React.FC<{ place: ExecutionPlaceRole }> = ({ place }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, lineHeight: 0 }}>
    <FunctionOutlined />
    <PlaceMark place={place} size={13} />
  </span>
);
