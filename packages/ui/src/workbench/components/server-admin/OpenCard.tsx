/**
 * The card each part of an open row sits in, with the part's name over
 * it in the Administration pages' own small capitals (`CardTitle`, which
 * a box laid out its own way carries too).
 */

import { theme } from 'antd';
import type React from 'react';

/** A confirm asked from a card stays a small box beside its button: its sentence wraps. */
export const CONFIRM_LOOK = { root: { maxWidth: 300 } };

export const CardTitle: React.FC<{ children: string }> = ({ children }) => {
  const { token } = theme.useToken();
  return (
    <h3
      style={{
        flex: 'none',
        margin: '0 0 6px',
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: 0.3,
        textTransform: 'uppercase',
        color: token.colorTextSecondary,
      }}
    >
      {children}
    </h3>
  );
};

const OpenCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { token } = theme.useToken();
  return (
    <section
      style={{
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        padding: '10px 12px 12px',
      }}
    >
      <CardTitle>{title}</CardTitle>
      {children}
    </section>
  );
};

export default OpenCard;
