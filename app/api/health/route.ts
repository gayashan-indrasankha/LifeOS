import { checkHealth } from '@/lib/dal/health';
import { logWarning } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await checkHealth();
  if (health.status !== 'ok') logWarning('health.database_unavailable');
  return Response.json(health, {
    status: health.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
