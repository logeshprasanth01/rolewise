/**
 * Rowi retrieval (RAG): chunking, Gemini embeddings, indexing and similarity search.
 * Server-only. Every query runs through a Supabase client, so row-level security decides
 * what a caller can read: shared knowledge for everyone, a user's own resume and jobs only for them.
 */
import { createHash } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HELP } from '@/lib/assistant-kb';
import { GUIDES } from './guides';

export const EMBED_MODEL = 'gemini-embedding-001';
export const EMBED_DIM = 768;
const EMBED_URL = `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:batchEmbedContents`;

export type SourceType = 'help' | 'guide' | 'resume' | 'job';

export interface SourceDoc {
  sourceType: SourceType;
  sourceId: string;
  title: string;
  text: string;
  link?: string | null;
  roleId?: string | null;
}

export interface RetrievedChunk {
  id: string;
  source_type: SourceType;
  source_id: string;
  role_id: string | null;
  title: string;
  content: string;
  link: string | null;
  similarity: number;
}

export class EmbeddingUnavailableError extends Error {}

export function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 32);
}

/** Paragraph-aware chunks of about `size` characters with a small overlap for context. */
export function chunkText(text: string, size = 900, overlap = 150): string[] {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const paras = clean.split(/\n\s*\n/).flatMap((p) => (p.length > size ? splitLong(p, size) : [p]));
  const chunks: string[] = [];
  let cur = '';
  for (const p of paras) {
    if (cur && cur.length + p.length + 2 > size) {
      chunks.push(cur.trim());
      cur = cur.slice(-overlap) + '\n\n' + p; // carry a little context forward
    } else {
      cur = cur ? `${cur}\n\n${p}` : p;
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

function splitLong(p: string, size: number): string[] {
  const sentences = p.match(/[^.!?\n]+[.!?]*\s*/g) ?? [p];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && cur.length + s.length > size) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
    while (cur.length > size) {
      out.push(cur.slice(0, size));
      cur = cur.slice(size);
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function normalise(v: number[]): number[] {
  const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

/** Embeds texts with Gemini. Truncated 768-dim vectors are re-normalised for cosine search. */
export async function embed(
  texts: string[],
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'
): Promise<number[][]> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new EmbeddingUnavailableError('GEMINI_API_KEY is not set');
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 90) {
    const batch = texts.slice(i, i + 90);
    const res = await fetch(EMBED_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        requests: batch.map((text) => ({
          model: `models/${EMBED_MODEL}`,
          content: { parts: [{ text: text.slice(0, 8000) }] },
          taskType,
          outputDimensionality: EMBED_DIM,
        })),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.error('[rowi/embed]', res.status, (await res.text()).slice(0, 300));
      throw new EmbeddingUnavailableError(`Embedding request failed (${res.status})`);
    }
    const data = (await res.json()) as { embeddings?: { values: number[] }[] };
    if (!data.embeddings || data.embeddings.length !== batch.length) {
      throw new EmbeddingUnavailableError('Embedding response was incomplete');
    }
    out.push(...data.embeddings.map((e) => normalise(e.values)));
  }
  return out;
}

const toPgVector = (v: number[]) => `[${v.join(',')}]`;

/** The shared knowledge base: built-in help answers plus the prep guides. */
export function knowledgeDocs(): SourceDoc[] {
  return [
    ...HELP.map((h) => ({
      sourceType: 'help' as const,
      sourceId: h.id,
      title: `Rolewise help: ${h.id.replace(/-/g, ' ')}`,
      text: h.answer,
      link: h.link?.href ?? null,
    })),
    ...GUIDES.map((g) => ({
      sourceType: 'guide' as const,
      sourceId: g.id,
      title: g.title,
      text: g.body,
      link: g.link ?? null,
    })),
  ];
}

/**
 * Brings stored chunks in line with `docs` for one owner (userId, or null for shared knowledge).
 * Only sources whose text changed are re-embedded; sources that disappeared are removed.
 */
export async function syncDocs(
  client: SupabaseClient,
  userId: string | null,
  docs: SourceDoc[],
  types: SourceType[]
): Promise<{ embedded: number; removed: number; unchanged: number }> {
  let q = client.from('rowi_chunks').select('source_type, source_id, content_hash').in('source_type', types);
  q = userId ? q.eq('user_id', userId) : q.is('user_id', null);
  const { data: existing, error } = await q;
  if (error) throw new Error(`rowi_chunks read failed: ${error.message}`);

  const stored = new Map<string, string>();
  for (const r of existing ?? []) stored.set(`${r.source_type}:${r.source_id}`, r.content_hash);

  const wanted = new Map(docs.map((d) => [`${d.sourceType}:${d.sourceId}`, d]));
  const toEmbed = docs.filter((d) => stored.get(`${d.sourceType}:${d.sourceId}`) !== hashText(d.text));
  const toRemove = [...stored.keys()].filter(
    (k) => !wanted.has(k) || toEmbed.some((d) => `${d.sourceType}:${d.sourceId}` === k)
  );

  for (const k of toRemove) {
    const [type, ...rest] = k.split(':');
    let del = client.from('rowi_chunks').delete().eq('source_type', type).eq('source_id', rest.join(':'));
    del = userId ? del.eq('user_id', userId) : del.is('user_id', null);
    const { error: delErr } = await del;
    if (delErr) throw new Error(`rowi_chunks delete failed: ${delErr.message}`);
  }

  const rows: Record<string, unknown>[] = [];
  const texts: string[] = [];
  for (const d of toEmbed) {
    const hash = hashText(d.text);
    chunkText(d.text).forEach((content, i) => {
      // The title is embedded with the chunk so short chunks keep their meaning.
      texts.push(`${d.title}\n\n${content}`);
      rows.push({
        user_id: userId,
        source_type: d.sourceType,
        source_id: d.sourceId,
        role_id: d.roleId ?? null,
        title: d.title,
        content,
        chunk_index: i,
        content_hash: hash,
        link: d.link ?? null,
      });
    });
  }
  if (rows.length) {
    const vectors = await embed(texts, 'RETRIEVAL_DOCUMENT');
    rows.forEach((r, i) => (r.embedding = toPgVector(vectors[i])));
    for (let i = 0; i < rows.length; i += 200) {
      const { error: insErr } = await client.from('rowi_chunks').insert(rows.slice(i, i + 200));
      if (insErr) throw new Error(`rowi_chunks insert failed: ${insErr.message}`);
    }
  }
  return { embedded: toEmbed.length, removed: toRemove.length, unchanged: docs.length - toEmbed.length };
}

const MAX_SOURCE_CHARS = 12_000;

/** Indexes the signed-in user's most recent resumes and job descriptions (only what changed). */
export async function syncUserDocs(client: SupabaseClient, userId: string) {
  const [resumesRes, rolesRes] = await Promise.all([
    client
      .from('resumes')
      .select('id, file_name, resume_text, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
    client
      .from('roles')
      .select('id, title, job_title, company, job_description, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(15),
  ]);

  // Resumes are often re-uploaded per job; index each distinct text once (newest wins), max 3.
  const seen = new Set<string>();
  const resumes: SourceDoc[] = [];
  for (const r of resumesRes.data ?? []) {
    const text = (r.resume_text || '').trim().slice(0, MAX_SOURCE_CHARS);
    if (text.split(/\s+/).length < 40) continue;
    const h = hashText(text);
    if (seen.has(h)) continue;
    seen.add(h);
    resumes.push({
      sourceType: 'resume',
      sourceId: r.id,
      title: `Your resume${r.file_name ? ` (${r.file_name})` : ''}`,
      text,
      link: '/resume',
    });
    if (resumes.length === 3) break;
  }

  const jobs: SourceDoc[] = (rolesRes.data ?? [])
    .filter((r) => (r.job_description || '').trim().length > 80)
    .map((r) => ({
      sourceType: 'job' as const,
      sourceId: r.id,
      roleId: r.id,
      title: `Job description: ${r.job_title || r.title} at ${r.company}`,
      text: (r.job_description as string).trim().slice(0, MAX_SOURCE_CHARS),
      link: `/roles/${r.id}/fit`,
    }));

  return syncDocs(client, userId, [...resumes, ...jobs], ['resume', 'job']);
}

/** Similarity search. RLS limits results to shared knowledge plus the caller's own chunks. */
export async function searchChunks(
  client: SupabaseClient,
  query: string,
  opts: { types?: SourceType[]; roleId?: string | null; k?: number; minSimilarity?: number } = {}
): Promise<RetrievedChunk[]> {
  const [vector] = await embed([query.slice(0, 2000)], 'RETRIEVAL_QUERY');
  const { data, error } = await client.rpc('match_rowi_chunks', {
    query_embedding: toPgVector(vector),
    match_count: opts.k ?? 5,
    source_types: opts.types ?? null,
    filter_role_id: opts.roleId ?? null,
    min_similarity: opts.minSimilarity ?? 0.3,
  });
  if (error) throw new Error(`match_rowi_chunks failed: ${error.message}`);
  return (data ?? []) as RetrievedChunk[];
}
