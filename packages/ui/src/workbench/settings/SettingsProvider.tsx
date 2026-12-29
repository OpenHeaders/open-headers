/**
 * SettingsProvider — triggers schema registration and async store init.
 *
 * Importing `./schema` executes every schema file's top-level
 * `registerSetting` calls. The provider then kicks off store init and
 * renders children either way — settings UI that needs the ready flag
 * consumes `useSettingsReady()`. The page's logger follows
 * `data.logLevel` for as long as the provider is mounted.
 */

import type React from 'react';
import { useEffect } from 'react';
import './schema';
import { followLogLevelSetting } from './logger-level';
import { initSettingsStore } from './store';

interface SettingsProviderProps {
  children: React.ReactNode;
}

export const SettingsProvider: React.FC<SettingsProviderProps> = ({ children }) => {
  useEffect(() => {
    void initSettingsStore();
    return followLogLevelSetting();
  }, []);
  return <>{children}</>;
};
