import { currentUser } from '@/server/auth';
import { getDb } from '@/server/db';
import { exportUser } from '@/server/garage';

export async function GET() {
  const me = await currentUser();
  if (!me) return Response.json({ error: 'Not found' }, { status: 404 });
  return Response.json(await exportUser(await getDb(), me.id), { headers: { 'content-disposition': 'attachment; filename="my-data.json"', 'cache-control': 'no-store' } });
}
