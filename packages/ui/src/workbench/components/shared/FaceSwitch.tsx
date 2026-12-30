/**
 * FaceSwitch — the Code | Visual switch in an editor tab's header: the
 * thing as its text, or the same thing read as a page.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { ConfigProvider, Segmented } from 'antd';
import type React from 'react';

export type EditorFace = 'code' | 'visual';

interface FaceSwitchProps {
  face: EditorFace;
  onChange: (face: EditorFace) => void;
  /** The switch's test id; each option's is this with `-code` or `-visual`. */
  testId: string;
  /** The page cannot be shown as the text stands. */
  visualDisabled?: boolean;
}

const FaceSwitch: React.FC<FaceSwitchProps> = ({ face, onChange, testId, visualDisabled }) => {
  const t = useT();
  return (
    <ConfigProvider theme={{ token: { fontSize: 11 } }}>
      <Segmented<EditorFace>
        size="small"
        value={face}
        onChange={onChange}
        options={[
          { value: 'code', label: <span data-testid={`${testId}-code`}>{t('workbench.editors.spec.face.code')}</span> },
          {
            value: 'visual',
            label: <span data-testid={`${testId}-visual`}>{t('workbench.editors.spec.face.visual')}</span>,
            disabled: visualDisabled,
          },
        ]}
        data-testid={testId}
      />
    </ConfigProvider>
  );
};

export default FaceSwitch;
