/** Where the text is committed, as a module every host imports. */
export declare const INSIDE_TEXT_MODULE: string;

/** The inside's sources as they stand now, bundled to one text. */
export declare function bundleInsideText(): Promise<string>;

/** The module that holds `text`, as the writer commits it. */
export declare function renderInsideTextModule(text: string): string;
