/**
 * SpecFaceSwitch — the Code | Visual switch in a spec tab's header, on
 * a spec whose format has a page to read.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { ConfigProvider, Segmented } from 'antd';
import type React from 'react';
import type { SpecFace } from './spec-face';

interface SpecFaceSwitchProps {
  face: SpecFace;
  onChange: (face: SpecFace) => void;
}

const SpecFaceSwitch: React.FC<SpecFaceSwitchProps> = ({ face, onChange }) => {
  const t = useT();
  return (
    <ConfigProvider theme={{ token: { fontSize: 11 } }}>
      <Segmented<SpecFace>
        size="small"
        value={face}
        onChange={onChange}
        options={[
          { value: 'code', label: <span data-testid="spec-face-code">{t('workbench.editors.spec.face.code')}</span> },
          {
            value: 'visual',
            label: <span data-testid="spec-face-visual">{t('workbench.editors.spec.face.visual')}</span>,
          },
        ]}
        data-testid="spec-face"
      />
    </ConfigProvider>
  );
};

export default SpecFaceSwitch;
