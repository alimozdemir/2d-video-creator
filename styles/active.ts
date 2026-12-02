/** Styles that exist in the code base. */
export const allStyles = ['2d', 'mat', 'mono'] as const;
export type StyleName = (typeof allStyles)[number];

/**
 * Styles the web tools show and every new asset must support.
 * `mat` and `mono` still work; add them here to bring them back.
 */
export const activeStyles: readonly StyleName[] = ['2d'];
