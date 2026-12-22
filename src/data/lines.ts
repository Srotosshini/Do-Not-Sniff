/**
 * Lines in the JSON files can start with a marker. `TODO:` is a placeholder, and the
 * game shows that it is one. `DRAFT:` is a suggestion nobody has approved yet, which
 * the game shows like any other line.
 */
const MARKER = /^(TODO|DRAFT):\s*/;

export const isPlaceholder = (line: string): boolean => line.startsWith('TODO:');

/** The line as it is said. */
export const spoken = (line: string): string => line.replace(MARKER, '');
