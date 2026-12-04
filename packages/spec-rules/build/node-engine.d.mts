/** The file's name in the folder it is built into: a module wherever it lies. */
export declare const NODE_ENGINE_FILE: string;

/** Where the writer puts the file. */
export declare const NODE_ENGINE_FOLDER: string;

/**
 * The engine's sources as they stand now, built to the one file in
 * `folder`, which is emptied first. Answers the modules the file asks
 * its host for.
 */
export declare function buildNodeEngine(folder: string): Promise<string[]>;
