/** Concatène des classes en ignorant les valeurs falsy. */
export const cn = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');
