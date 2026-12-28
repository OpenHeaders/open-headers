/**
 * The words that say what a press of a spec's page adds, where a part
 * does not say a thing yet: "Add", then the word for the thing as its
 * label or its heading reads. A language that sets the word inside its
 * sentence takes it as it reads there: in small letters, but for a
 * word written in capitals — an ID, a URL.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';

/** A label as it reads inside a sentence: each word in small letters, one written in capitals as it is. */
function inSentence(label: string): string {
  return label
    .split(' ')
    .map((word) => (word.length > 1 && word === word.toLocaleUpperCase() ? word : word.toLocaleLowerCase()))
    .join(' ');
}

export function promptText(label: string, t: Translate): string {
  return t('workbench.editors.spec.visual.prompt', { field: label, fieldInSentence: inSentence(label) });
}
