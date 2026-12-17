-- Migration: 20261217_rowi_rag.sql
-- Additive only. Gives Rowi a retrieval (RAG) store:
--   * shared knowledge (help + interview-prep guides), user_id IS NULL, readable by everyone
--   * each user's own resume and job descriptions, readable/writable only by that user
-- Embeddings: Gemini gemini-embedding-001 at 768 dimensions (normalised), cosine distance.

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.rowi_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,       -- NULL = shared knowledge
  source_type TEXT NOT NULL,                                       -- 'help' | 'guide' | 'resume' | 'job'
  source_id TEXT NOT NULL,                                         -- help id, guide id, resume id or role id
  role_id UUID REFERENCES public.roles(id) ON DELETE CASCADE,      -- set for job chunks
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  chunk_index INT NOT NULL DEFAULT 0,
  content_hash TEXT NOT NULL,                                      -- hash of the whole source, to skip re-embedding
  link TEXT,
  embedding extensions.vector(768) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT rowi_chunks_source_type_check CHECK (source_type IN ('help','guide','resume','job'))
);

CREATE INDEX IF NOT EXISTS rowi_chunks_user_source_idx ON public.rowi_chunks (user_id, source_type, source_id);
CREATE INDEX IF NOT EXISTS rowi_chunks_role_idx ON public.rowi_chunks (role_id);
CREATE INDEX IF NOT EXISTS rowi_chunks_embedding_idx
  ON public.rowi_chunks USING hnsw (embedding extensions.vector_cosine_ops);

ALTER TABLE public.rowi_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read shared knowledge and own chunks" ON public.rowi_chunks;
CREATE POLICY "Read shared knowledge and own chunks"
  ON public.rowi_chunks FOR SELECT
  USING (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Users write their own chunks" ON public.rowi_chunks;
CREATE POLICY "Users write their own chunks"
  ON public.rowi_chunks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete their own chunks" ON public.rowi_chunks;
CREATE POLICY "Users delete their own chunks"
  ON public.rowi_chunks FOR DELETE
  USING (auth.uid() = user_id);
-- Shared knowledge (user_id IS NULL) is written only with the service role key.

-- Similarity search. SECURITY INVOKER so the caller's RLS applies:
-- a signed-out caller only ever sees shared knowledge.
CREATE OR REPLACE FUNCTION public.match_rowi_chunks(
  query_embedding extensions.vector(768),
  match_count INT DEFAULT 6,
  source_types TEXT[] DEFAULT NULL,
  filter_role_id UUID DEFAULT NULL,
  min_similarity FLOAT DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  source_type TEXT,
  source_id TEXT,
  role_id UUID,
  title TEXT,
  content TEXT,
  link TEXT,
  similarity FLOAT
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT c.id, c.source_type, c.source_id, c.role_id, c.title, c.content, c.link,
         1 - (c.embedding <=> query_embedding) AS similarity
  FROM public.rowi_chunks c
  WHERE (source_types IS NULL OR c.source_type = ANY (source_types))
    AND (filter_role_id IS NULL OR c.role_id = filter_role_id OR c.source_type <> 'job')
    AND 1 - (c.embedding <=> query_embedding) >= min_similarity
  ORDER BY c.embedding <=> query_embedding
  LIMIT LEAST(GREATEST(match_count, 1), 20);
$$;

GRANT EXECUTE ON FUNCTION public.match_rowi_chunks(extensions.vector, INT, TEXT[], UUID, FLOAT) TO anon, authenticated;
