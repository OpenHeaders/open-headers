/**
 * SpecCardFieldFold — what a field a card lists by its name says beyond
 * its line and its description, behind one closed fold on a line of its
 * own under them: "Properties", with the caret every fold of the card
 * has. What it holds is its field's to say (`SpecCardField`).
 *
 * Nothing it holds is drawn until it is first opened; closed again it
 * keeps what it holds, out of sight, so what was picked or typed in it
 * is there once it opens.
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useState } from 'react';

const SpecCardFieldFold: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const t = useT();
  // Null until the first press: what the fold holds is not drawn before.
  const [open, setOpen] = useState<boolean | null>(null);
  const Caret = open === true ? CaretDownOutlined : CaretRightOutlined;
  return (
    <div className="oh-spec-card-prop-fold" data-testid="spec-card-field-fold" data-open={open === true}>
      <button
        type="button"
        aria-expanded={open === true}
        className="oh-spec-card-prop-fold-press"
        onClick={() => setOpen(open !== true)}
        data-testid="spec-card-field-fold-press"
      >
        <Caret className="oh-spec-card-prop-fold-caret" />
        {t('workbench.editors.spec.preview.properties')}
      </button>
      {open !== null && (
        <div className="oh-spec-card-prop-fold-body" hidden={!open}>
          {children}
        </div>
      )}
    </div>
  );
};

export default SpecCardFieldFold;
