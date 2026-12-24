import { en, type Messages } from './en';

export const locale = 'en';
export const m: Messages = en;
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
