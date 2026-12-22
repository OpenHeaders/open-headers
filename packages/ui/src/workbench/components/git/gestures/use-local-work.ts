/**
 * What a pull, a merge or a force-push answer did with the person's own
 * work, said once the pass is over: a file both sides changed kept its
 * local bytes, uncommitted work in a file the pass wrote was committed
 * first, part of the incoming change was left out. It also carries the
 * question a pass asks before it writes a file that holds uncommitted
 * work, the one the tool windows raise.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { committedLocalNotice, keptLocalNotice, leftOutNotice } from '../../panels/git/kept-local';
import { type PassAnswers, usePassAnswers } from '../../panels/git/use-pass-answers';

export interface PassOutcome {
  keptLocal?: string[];
  committedLocal?: string[];
  skipped?: { path: string }[];
}

export interface LocalWork {
  answers: PassAnswers;
  say: (result: PassOutcome) => void;
}

export function useLocalWork(): LocalWork {
  const t = useT();
  const { message } = AntApp.useApp();
  const answers = usePassAnswers();
  const say = (result: PassOutcome): void =>
    answers.say((nameOf) => {
      const kept = keptLocalNotice(result.keptLocal, t, nameOf);
      if (kept !== null) message.warning(kept, 8);
      const first = committedLocalNotice(result.committedLocal, t, nameOf);
      if (first !== null) message.info(first, 8);
      const leftOut = leftOutNotice(result.skipped, t, nameOf);
      if (leftOut !== null) message.warning(leftOut, 8);
    });
  return { answers, say };
}
