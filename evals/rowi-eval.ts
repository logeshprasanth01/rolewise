/**
 * Rowi evaluation harness.
 *   GEMINI_API_KEY=... npm run eval:rowi            # retrieval + tool routing
 *   GEMINI_API_KEY=... npm run eval:rowi -- --retrieval
 *
 * Retrieval: embeds the shared knowledge base in memory (no database needed) and checks
 * whether the expected article is the top hit (hit@1), in the top 3 (hit@3), plus MRR.
 * Routing: checks which tool the agent picks first for typical questions.
 * Exits with code 1 when a score falls below its threshold, so it can run in CI.
 */
import { readFileSync } from 'fs';
import path from 'path';
import { chunkText, embed, knowledgeDocs } from '../src/lib/rowi/rag';
import { firstToolChoice } from '../src/lib/rowi/agent';

const THRESHOLDS = { hit1: 0.7, hit3: 0.9, routing: 0.85 };

type EvalSet = {
  retrieval: { q: string; expect: string }[];
  routing: { q: string; signedIn: boolean; expect: (string | null)[] }[];
};
const set = JSON.parse(readFileSync(path.join(__dirname, 'rowi-eval-set.json'), 'utf8')) as EvalSet;

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

async function evalRetrieval() {
  const chunks = knowledgeDocs().flatMap((d) =>
    chunkText(d.text).map((c) => ({ key: `${d.sourceType}:${d.sourceId}`, text: `${d.title}\n\n${c}` }))
  );
  const docVecs = await embed(chunks.map((c) => c.text), 'RETRIEVAL_DOCUMENT');
  const qVecs = await embed(set.retrieval.map((r) => r.q), 'RETRIEVAL_QUERY');

  let hit1 = 0, hit3 = 0, rr = 0;
  const misses: string[] = [];
  set.retrieval.forEach((r, i) => {
    const ranked: string[] = [];
    chunks
      .map((c, j) => ({ key: c.key, score: dot(qVecs[i], docVecs[j]) }))
      .sort((a, b) => b.score - a.score)
      .forEach((x) => !ranked.includes(x.key) && ranked.push(x.key));
    const rank = ranked.indexOf(r.expect) + 1;
    if (rank === 1) hit1++;
    if (rank >= 1 && rank <= 3) hit3++;
    if (rank >= 1) rr += 1 / rank;
    if (rank !== 1) misses.push(`  rank ${rank || '-'}  "${r.q}"  expected ${r.expect}, got ${ranked[0]}`);
  });
  const n = set.retrieval.length;
  const res = { hit1: hit1 / n, hit3: hit3 / n, mrr: rr / n };
  console.log(`\nRetrieval (${n} questions, ${chunks.length} chunks)`);
  console.log(`  hit@1 ${(res.hit1 * 100).toFixed(0)}%   hit@3 ${(res.hit3 * 100).toFixed(0)}%   MRR ${res.mrr.toFixed(2)}`);
  if (misses.length) console.log(misses.join('\n'));
  return res.hit1 >= THRESHOLDS.hit1 && res.hit3 >= THRESHOLDS.hit3;
}

async function evalRouting() {
  let ok = 0;
  console.log(`\nTool routing (${set.routing.length} questions)`);
  for (const r of set.routing) {
    const got = await firstToolChoice(r.q, r.signedIn);
    const pass = r.expect.includes(got);
    if (pass) ok++;
    console.log(`  ${pass ? 'PASS' : 'FAIL'}  "${r.q}" → ${got ?? '(answered directly)'}${pass ? '' : `  expected ${r.expect.join(' or ')}`}`);
  }
  const score = ok / set.routing.length;
  console.log(`  accuracy ${(score * 100).toFixed(0)}%`);
  return score >= THRESHOLDS.routing;
}

(async () => {
  const only = process.argv.find((a) => a === '--retrieval' || a === '--routing');
  const results: boolean[] = [];
  if (!only || only === '--retrieval') results.push(await evalRetrieval());
  if (!only || only === '--routing') results.push(await evalRouting());
  const pass = results.every(Boolean);
  console.log(`\n${pass ? 'All thresholds met.' : 'Below threshold.'}`);
  process.exit(pass ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
