import { NextRequest, NextResponse } from 'next/server';
import { AgentUnavailableError, runAgent, type ChatTurn } from '@/lib/rowi/agent';
import { executeWrite } from '@/lib/rowi/tools';
import { clientForRequest } from '@/lib/rowi/server-clients';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Light per-instance rate limit: 20 requests per minute per IP.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 20;
}

const ROLE_PAGE = /^\/(?:roles|jobs)\/([0-9a-f-]{36})(?:\/|$)/i;

/**
 * POST /api/rowi/agent
 *   { messages: [{role, content}], page?: "/roles/<id>/fit" }  → { reply, steps, sources, pendingAction? }
 *   { confirm: { tool, args } }                                → { reply, link? }   (runs a confirmed change)
 * Send the user's Supabase access token as `Authorization: Bearer …` for personal answers.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  if (limited(ip)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as {
    messages?: ChatTurn[];
    page?: string;
    confirm?: { tool?: string; args?: Record<string, unknown> };
  };
  const { supabase, userId } = await clientForRequest(req.headers.get('authorization'));
  const ctx = { supabase, userId };

  if (body.confirm) {
    if (!userId) return NextResponse.json({ error: 'sign_in_required' }, { status: 401 });
    const out = await executeWrite({ tool: String(body.confirm.tool || ''), args: body.confirm.args ?? {} }, ctx);
    return NextResponse.json({ reply: out.message, ok: out.ok, link: out.ok ? out.link : undefined }, { status: out.ok ? 200 : 400 });
  }

  const messages = (body.messages ?? [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  const page = typeof body.page === 'string' ? body.page.slice(0, 120) : null;
  const pageRoleId = page?.match(ROLE_PAGE)?.[1] ?? null;

  try {
    const result = await runAgent(messages, ctx, { page, pageRoleId });
    return NextResponse.json({
      reply: result.reply,
      steps: result.steps,
      sources: result.sources.slice(0, 4),
      pendingAction: result.pendingAction ?? null,
      signedIn: Boolean(userId),
    });
  } catch (e) {
    const status = e instanceof AgentUnavailableError ? 503 : 500;
    console.error('[rowi/agent]', (e as Error).message);
    return NextResponse.json({ error: 'unavailable' }, { status });
  }
}
