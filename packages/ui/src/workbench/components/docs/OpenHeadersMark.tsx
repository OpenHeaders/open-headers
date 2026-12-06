/**
 * Open Headers' mark in the Docs window: the app's own logo, at the size
 * of the icons the other areas draw. Its address is read when it is
 * drawn — a host installs how its files are found at boot, after this
 * module is read.
 */

import { hostAssets } from '@openheaders/core/assets';
import type React from 'react';

export const OpenHeadersMark: React.FC = () => (
  <img src={hostAssets.resolveUrl('images/logo-pixel.svg')} alt="" aria-hidden="true" className="oh-docs-logo-mark" />
);
