import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/server/auth';

const handle = async (m: 'GET' | 'POST', r: Request) => toNextJsHandler(await getAuth())[m](r);
export const GET = (r: Request) => handle('GET', r);
export const POST = (r: Request) => handle('POST', r);
