import { NextRequest, NextResponse } from 'next/server';
import { knowledgeDocs, syncDocs } from '@/lib/rowi/rag';
import { serviceClient } from '@/lib/rowi/server-clients';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Syncs Rowi's shared knowledge (help answers + prep guides) into the vector store.
 * Only changed articles are re-embedded. Called by Vercel Cron, or by hand:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/rowi/index-kb
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const admin = serviceClient();
  if (!admin) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set' }, { status: 503 });
  try {
    const result = await syncDocs(admin, null, knowledgeDocs(), ['help', 'guide']);
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[rowi/index-kb]', (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
