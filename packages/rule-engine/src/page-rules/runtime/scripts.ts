/**
 * The functions of scripted rules. One is made when a request first needs it:
 * a page no rule's request is made on runs none of the person's code, gains no
 * script tag, and reports no violation of its policy.
 */

import type { PageRule, PageScriptFunction } from '../types';
import { scriptKey, scriptText } from '../user-script';

type ScriptedRule = PageRule & { script: string };

export interface PageScripts {
  learn(key: string, make: () => PageScriptFunction): void;
  /** `undefined` where the page's policy refused the script or it did not run. */
  functionOf(rule: ScriptedRule): PageScriptFunction | undefined;
}

export function createPageScripts(): PageScripts {
  const makers = new Map<string, () => PageScriptFunction>();
  const made = new Map<string, PageScriptFunction | undefined>();

  const make = (key: string, rule: ScriptedRule): PageScriptFunction | undefined => {
    try {
      if (!makers.has(key)) runAsPageScript(scriptText(rule));
      return makers.get(key)?.();
    } catch (error) {
      console.error('[Open Headers] a rule’s script did not run:', error);
      return undefined;
    }
  };

  return {
    learn(key, maker) {
      makers.set(key, maker);
      if (made.get(key) === undefined) made.delete(key);
    },
    functionOf(rule) {
      const key = scriptKey(rule);
      if (!made.has(key)) made.set(key, make(key, rule));
      return made.get(key);
    },
  };
}

/** Runs at once, under the page's policy. */
function runAsPageScript(text: string): void {
  const script = document.createElement('script');
  script.textContent = text;
  (document.head || document.documentElement).appendChild(script);
  script.remove();
}

/** What a person's function hands back, as a body; `undefined` when it threw. */
export function bodyMadeBy(make: PageScriptFunction, args: object, name: string): string | undefined {
  try {
    const made = make(args);
    return typeof made === 'object' ? JSON.stringify(made) : String(made);
  } catch (error) {
    console.error(`[Open Headers] ${name}() error:`, error);
    return undefined;
  }
}

export function parsedOrNull(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
