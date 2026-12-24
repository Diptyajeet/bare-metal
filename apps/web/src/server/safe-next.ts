/** Where to go after signing in. Only addresses on this site. */
export const safeNext = (s: unknown) => (typeof s === 'string' && /^\/(?![/\\])[\w\-/?=&.%~]*$/.test(s) ? s : '/garage');
