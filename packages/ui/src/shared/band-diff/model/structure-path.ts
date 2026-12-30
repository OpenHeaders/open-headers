/**
 * Where a line sits in its file's structure — what a fold says of the
 * lines it hides: the keys and the places in a list that are open where
 * the line starts (JSON), the keys the line is indented under (YAML),
 * the headings it stands under (Markdown). A language with no reader
 * here has no path, and its folds say nothing.
 *
 * Each reader is one pass down the text that notes the path at the
 * lines asked for; the lines are 0-based and come in rising order.
 */

type Reader = (lines: readonly string[], at: readonly number[]) => string[][];

interface JsonFrame {
  /** What the parent calls this container: a key, or a place in a list; the root has none. */
  name: string | null;
  list: boolean;
  place: number;
  key: string | null;
}

const readJson: Reader = (lines, at) => {
  const out: string[][] = [];
  const open: JsonFrame[] = [];
  let next = 0;
  let inString = false;
  let escaped = false;
  let word = '';
  let lastWord: string | null = null;
  for (let index = 0; index < lines.length && next < at.length; index++) {
    if (index === at[next]) {
      out.push(open.flatMap((frame) => (frame.name === null ? [] : [frame.name])));
      next++;
    }
    for (const char of lines[index]) {
      if (inString) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') {
          inString = false;
          lastWord = word;
          continue;
        }
        word += char;
        continue;
      }
      const top = open.at(-1);
      if (char === '"') {
        inString = true;
        word = '';
      } else if (char === ':') {
        if (top !== undefined && !top.list) top.key = lastWord;
      } else if (char === ',') {
        if (top?.list) top.place++;
        else if (top !== undefined) top.key = null;
      } else if (char === '{' || char === '[') {
        const name = top === undefined ? null : top.list ? String(top.place) : top.key;
        open.push({ name, list: char === '[', place: 0, key: null });
      } else if (char === '}' || char === ']') {
        open.pop();
      }
    }
  }
  return out;
};

const YAML_KEY = /^(\s*(?:-\s+)*)(?:"([^"]+)"|'([^']+)'|([^\s:#'"-][^:#]*?))\s*:(?:\s|$)/;

const readYaml: Reader = (lines, at) => {
  const out: string[][] = [];
  const open: Array<{ indent: number; key: string }> = [];
  let next = 0;
  for (let index = 0; index < lines.length && next < at.length; index++) {
    const line = lines[index];
    const blank = line.trim() === '' || line.trimStart().startsWith('#');
    if (!blank) {
      const indent = line.length - line.trimStart().length;
      while (open.length > 0 && open[open.length - 1].indent >= indent) open.pop();
    }
    if (index === at[next]) {
      out.push(open.map((frame) => frame.key));
      next++;
    }
    if (blank) continue;
    const found = YAML_KEY.exec(line);
    if (found === null) continue;
    // A key after a list's dash stands at its own column, so the keys beside it are its peers.
    open.push({ indent: found[1].length, key: found[2] ?? found[3] ?? found[4] });
  }
  return out;
};

const MARKDOWN_HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const MARKDOWN_FENCE = /^\s*(```|~~~)/;

const readMarkdown: Reader = (lines, at) => {
  const out: string[][] = [];
  const open: Array<{ level: number; title: string }> = [];
  let next = 0;
  let fenced = false;
  for (let index = 0; index < lines.length && next < at.length; index++) {
    if (index === at[next]) {
      out.push(open.map((heading) => heading.title));
      next++;
    }
    const line = lines[index];
    if (MARKDOWN_FENCE.test(line)) {
      fenced = !fenced;
      continue;
    }
    const found = fenced ? null : MARKDOWN_HEADING.exec(line);
    if (found === null || found[2] === '') continue;
    while (open.length > 0 && open[open.length - 1].level >= found[1].length) open.pop();
    open.push({ level: found[1].length, title: found[2] });
  }
  return out;
};

const READERS: Record<string, Reader> = { json: readJson, yaml: readYaml, markdown: readMarkdown };

/** The path at the start of each line asked for, or null where the language has no reader. */
export function structurePaths(
  lines: readonly string[],
  language: string,
  at: readonly number[],
): readonly (readonly string[])[] | null {
  const read = READERS[language];
  return read === undefined ? null : read(lines, at);
}
