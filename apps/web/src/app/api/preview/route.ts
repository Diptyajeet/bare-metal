import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readToken } from '@/server/tokens';

export async function GET(r: Request) {
  const token = new URL(r.url).searchParams.get('token');
  const jar = await cookies();
  if (token === 'off') jar.delete('preview');
  else if (token && readToken(token, 'preview')) jar.set('preview', token, { httpOnly: true, sameSite: 'lax', secure: new URL(r.url).protocol === 'https:', path: '/', maxAge: 86400 });
  else return new Response('This preview link has ended. Ask for a new one.', { status: 404 });
  redirect('/m4');
}
