/** Where the runner's text is committed, as a module every host imports. */
export declare const INSIDE_TEXT_MODULE: string;

/** Where the library's text is committed, beside the room's function that hands it in. */
export declare const LIBRARY_TEXT_MODULE: string;

/** The runner's sources as they stand now, bundled to one text. */
export declare function bundleInsideText(): Promise<string>;

/** The library's sources as they stand now, bundled to one text. */
export declare function bundleLibraryText(): Promise<string>;

/** The module that holds the runner's `text`, as the writer commits it. */
export declare function renderInsideTextModule(text: string): string;

/** The module that holds the library's `text`, as the writer commits it. */
export declare function renderLibraryTextModule(text: string): string;
