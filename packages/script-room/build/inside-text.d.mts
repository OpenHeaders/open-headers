/** Where the runner's text is committed, as a module every host imports. */
export declare const INSIDE_TEXT_MODULE: string;

/** Where the library's texts are committed, beside the room's function that hands them in. */
export declare const LIBRARY_TEXT_MODULE: string;

/** The runner's sources as they stand now, bundled to one text. */
export declare function bundleInsideText(): Promise<string>;

/** The library's sources as they stand now, each group bundled to one text, under the group's name. */
export declare function bundleLibraryTexts(): Promise<Record<string, string>>;

/** The module that holds the runner's `text`, as the writer commits it. */
export declare function renderInsideTextModule(text: string): string;

/** The module that holds the library's `texts`, each under its group's name, as the writer commits it. */
export declare function renderLibraryTextModule(texts: Record<string, string>): string;
