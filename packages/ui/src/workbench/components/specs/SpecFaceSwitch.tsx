/**
 * SpecFaceSwitch — the Code | Visual switch in a spec tab's header, on
 * a spec whose format has a page to read.
 */

import type React from 'react';
import FaceSwitch from '../shared/FaceSwitch';
import type { SpecFace } from './spec-face';

interface SpecFaceSwitchProps {
  face: SpecFace;
  onChange: (face: SpecFace) => void;
}

const SpecFaceSwitch: React.FC<SpecFaceSwitchProps> = ({ face, onChange }) => (
  <FaceSwitch face={face} onChange={onChange} testId="spec-face" />
);

export default SpecFaceSwitch;
