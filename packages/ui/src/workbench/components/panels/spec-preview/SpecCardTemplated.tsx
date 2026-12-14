/**
 * SpecCardTemplated — an address as it is read: a server's URL, a path.
 * A name in braces is no part of the address itself — a variable or a
 * parameter gives what stands there — so it is set quiet, and the rest
 * reads in the colour of the text around it (`spec-card.css`).
 */

import type React from 'react';
import './spec-card.css';

/** A name in braces, kept whole by the split. */
const NAME = /(\{[^{}]*\})/;

const SpecCardTemplated: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(NAME).map((part, index) =>
      index % 2 === 1 ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one text, in its own order
        <span key={index} className="oh-spec-card-template-name" data-testid="spec-card-template-name">
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

export default SpecCardTemplated;
