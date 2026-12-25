import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/server/auth';
import { accountsOpen } from '@/server/mail';

const handle = async (m: 'GET' | 'POST', r: Request) => (accountsOpen() ? toNextJsHandler(await getAuth())[m](r) : new Response('Not found', { status: 404 }));
export const GET = (r: Request) => handle('GET', r);
export const POST = (r: Request) => handle('POST', r);
