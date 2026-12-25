import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA } from './db';
import { report } from './log';

export type Mail = { to: string; subject: string; text: string };
export interface Mailer { send(m: Mail): Promise<void> }

/** Prints messages and keeps them in .data/mail, so accounts work without a mail service. */
const local: Mailer = {
  async send(m) {
    const dir = path.join(DATA, 'mail');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, `${Date.now()}-${m.to.replace(/[^a-z0-9@.-]/gi, '_')}.txt`), `To: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`);
    console.info(`\n--- mail to ${m.to}: ${m.subject}\n${m.text}\n---`);
  },
};
/** Any service with a simple JSON interface, such as Resend. */
const http = (url: string, key: string, from: string): Mailer => ({
  async send(m) {
    const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ from, to: m.to, subject: m.subject, text: m.text }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) report.error('mail.failed', new Error(`Mail service answered ${r.status}`));
  },
});
/** On a real server nobody can confirm an address without a mail service, so accounts stay closed until one is set. */
export const accountsOpen = () => !process.env['DATABASE_URL'] || !!(process.env['MAIL_URL'] && process.env['MAIL_KEY'] && process.env['MAIL_FROM']);
export function mailer(): Mailer {
  const { MAIL_URL: url, MAIL_KEY: key, MAIL_FROM: from } = process.env as Record<string, string | undefined>;
  return url && key && from ? http(url, key, from) : local;
}
