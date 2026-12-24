/** Address of the edge Worker. Empty on your own computer, where files stay on disk. */
export const ORIGIN_FOR_UPLOADS = process.env['EDGE_URL'] ?? '';
