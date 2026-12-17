/**
 * Tools the Rowi agent can call. Read tools run straight away; write tools never run
 * from the model: they come back to the user as a proposal and run only after "Confirm".
 * All queries use the caller's Supabase client, so row-level security applies.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { computeFitScore, fitBand } from '@/lib/fit-score';
import { knowledgeDocs, searchChunks, syncDocs, syncUserDocs, type RetrievedChunk } from './rag';
import { serviceClient } from './server-clients';

let knowledgeChecked = false;
/** First use on a fresh database: load the shared guides once (needs the service role key). */
async function ensureKnowledgeSeeded(supabase: SupabaseClient) {
  if (knowledgeChecked) return;
  const { count } = await supabase
    .from('rowi_chunks')
    .select('id', { count: 'exact', head: true })
    .is('user_id', null);
  if (!count) {
    const admin = serviceClient();
    if (!admin) return;
    await syncDocs(admin, null, knowledgeDocs(), ['help', 'guide']);
  }
  knowledgeChecked = true;
}

export const APPLICATION_STATUSES = ['saved', 'applied', 'screening', 'interview', 'offer', 'rejected', 'withdrawn'] as const;
export const PREP_STATUSES = ['not_started', 'in_progress', 'completed'] as const;

export interface ToolContext {
  supabase: SupabaseClient;
  userId: string | null;
  /** Set once per request after the user's resume and jobs have been indexed. */
  userDocsSynced?: boolean;
}

export interface Source {
  type: RetrievedChunk['source_type'];
  title: string;
  link: string | null;
}

export interface ToolOutput {
  /** JSON-able result handed back to the model. */
  result: unknown;
  /** Short line shown to the user as a step, e.g. "Searched your resume". */
  step: string;
  sources?: Source[];
}

export interface PendingAction {
  tool: WriteToolName;
  args: Record<string, string>;
  /** Plain sentence the user confirms, written by the server, not the model. */
  summary: string;
}

type JsonSchema = Record<string, unknown>;
interface ToolSpec {
  name: string;
  description: string;
  parameters: JsonSchema;
  needsUser: boolean;
  write: boolean;
}

const SPECS: ToolSpec[] = [
  {
    name: 'search_rolewise_knowledge',
    description:
      'Search Rolewise help articles and interview-prep guides (STAR answers, tell me about yourself, weaknesses, salary talk, follow-ups, questions to ask, how Rolewise features work). Use for any how-to or interview-advice question.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What to look up, in plain words.' } },
      required: ['query'],
    },
    needsUser: false,
    write: false,
  },
  {
    name: 'search_my_resume_and_jobs',
    description:
      "Search the signed-in user's own resume and the job descriptions they added. Use to find their experience, skills or projects, or what a specific job asks for.",
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What to look for.' },
        role_id: { type: 'string', description: 'Optional: limit job-description results to this job id.' },
      },
      required: ['query'],
    },
    needsUser: true,
    write: false,
  },
  {
    name: 'list_my_jobs',
    description:
      "List the user's jobs in the tracker: id, title, company, application status, fit score, applied date, next follow-up and interview time.",
    parameters: { type: 'object', properties: {} },
    needsUser: true,
    write: false,
  },
  {
    name: 'get_job_fit_and_prep',
    description:
      'For one job: each requirement with its fit status and explanation, the overall fit score, and the preparation items (id, title, priority, status). Get the role_id from list_my_jobs first.',
    parameters: {
      type: 'object',
      properties: { role_id: { type: 'string' } },
      required: ['role_id'],
    },
    needsUser: true,
    write: false,
  },
  {
    name: 'update_application_status',
    description:
      "Propose changing a job's application status. Only when the user asks for it. The user confirms before anything changes.",
    parameters: {
      type: 'object',
      properties: {
        role_id: { type: 'string' },
        status: { type: 'string', enum: [...APPLICATION_STATUSES] },
      },
      required: ['role_id', 'status'],
    },
    needsUser: true,
    write: true,
  },
  {
    name: 'update_prep_item_status',
    description:
      'Propose marking a preparation item as not_started, in_progress or completed (completed = "prepared"). Only when the user asks. The user confirms first.',
    parameters: {
      type: 'object',
      properties: {
        item_id: { type: 'string' },
        status: { type: 'string', enum: [...PREP_STATUSES] },
      },
      required: ['item_id', 'status'],
    },
    needsUser: true,
    write: true,
  },
  {
    name: 'set_follow_up_date',
    description:
      'Propose setting the next follow-up date (YYYY-MM-DD) for a job. Only when the user asks. The user confirms first.',
    parameters: {
      type: 'object',
      properties: {
        role_id: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['role_id', 'date'],
    },
    needsUser: true,
    write: true,
  },
];

export type WriteToolName = 'update_application_status' | 'update_prep_item_status' | 'set_follow_up_date';

export function isWriteTool(name: string): name is WriteToolName {
  return SPECS.some((s) => s.name === name && s.write);
}

/** OpenAI-style tool list for the model. Signed-out callers only get the knowledge search. */
export function toolDefinitions(signedIn: boolean) {
  return SPECS.filter((s) => signedIn || !s.needsUser).map((s) => ({
    type: 'function' as const,
    function: { name: s.name, description: s.description, parameters: s.parameters },
  }));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function toSources(chunks: RetrievedChunk[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const c of chunks) {
    const key = `${c.source_type}:${c.source_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ type: c.source_type, title: c.title, link: c.link });
  }
  return out;
}

function passages(chunks: RetrievedChunk[]) {
  return chunks.map((c, i) => ({
    ref: i + 1,
    source: c.title,
    relevance: Math.round(c.similarity * 100) / 100,
    text: c.content,
  }));
}

/** Runs a read tool. Write tools must go through proposeWrite / executeWrite instead. */
export async function runReadTool(name: string, rawArgs: Record<string, unknown>, ctx: ToolContext): Promise<ToolOutput> {
  const spec = SPECS.find((s) => s.name === name);
  if (!spec || spec.write) return { result: { error: `Unknown tool ${name}` }, step: 'Skipped an unknown step' };
  if (spec.needsUser && !ctx.userId) {
    return { result: { error: 'The user is signed out. Ask them to sign in to use their own data.' }, step: 'Needs sign-in' };
  }
  const { supabase, userId } = ctx;

  switch (name) {
    case 'search_rolewise_knowledge': {
      const query = str(rawArgs.query);
      if (!query) return { result: { error: 'query is required' }, step: 'Searched help' };
      await ensureKnowledgeSeeded(supabase);
      const chunks = await searchChunks(supabase, query, { types: ['help', 'guide'], k: 5 });
      return {
        result: chunks.length ? { passages: passages(chunks) } : { passages: [], note: 'Nothing relevant found.' },
        step: 'Searched Rolewise guides',
        sources: toSources(chunks),
      };
    }

    case 'search_my_resume_and_jobs': {
      const query = str(rawArgs.query);
      const roleId = UUID.test(str(rawArgs.role_id)) ? str(rawArgs.role_id) : null;
      if (!query) return { result: { error: 'query is required' }, step: 'Searched your documents' };
      if (!ctx.userDocsSynced) {
        await syncUserDocs(supabase, userId!);
        ctx.userDocsSynced = true;
      }
      const chunks = await searchChunks(supabase, query, { types: ['resume', 'job'], roleId, k: 6, minSimilarity: 0.25 });
      return {
        result: chunks.length
          ? { passages: passages(chunks) }
          : { passages: [], note: 'Nothing relevant in their resume or job descriptions. They may not have uploaded one yet.' },
        step: 'Searched your resume and jobs',
        sources: toSources(chunks),
      };
    }

    case 'list_my_jobs': {
      const { data: roles, error } = await supabase
        .from('roles')
        .select('id, title, job_title, company, application_status, applied_at, next_follow_up, interview_at, created_at')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      const ids = (roles ?? []).map((r) => r.id);
      const { data: fits } = ids.length
        ? await supabase.from('fit_analysis').select('role_id, status').in('role_id', ids)
        : { data: [] as { role_id: string; status: string }[] };
      const jobs = (roles ?? []).map((r) => {
        const statuses = (fits ?? []).filter((f) => f.role_id === r.id).map((f) => f.status);
        const score = statuses.length ? computeFitScore(statuses) : null;
        return {
          role_id: r.id,
          title: r.job_title || r.title,
          company: r.company,
          status: r.application_status || 'saved',
          fit_score: score,
          fit_label: score === null ? null : fitBand(score).label,
          applied_at: r.applied_at,
          next_follow_up: r.next_follow_up,
          interview_at: r.interview_at,
        };
      });
      return {
        result: { today: new Date().toISOString().slice(0, 10), count: jobs.length, jobs },
        step: 'Checked your job tracker',
        sources: [{ type: 'job', title: 'Your job tracker', link: '/jobs' }],
      };
    }

    case 'get_job_fit_and_prep': {
      const roleId = str(rawArgs.role_id);
      if (!UUID.test(roleId)) return { result: { error: 'role_id must be a job id from list_my_jobs' }, step: 'Looked up a job' };
      const { data: role } = await supabase
        .from('roles')
        .select('id, title, job_title, company, application_status')
        .eq('id', roleId)
        .eq('user_id', userId!)
        .maybeSingle();
      if (!role) return { result: { error: 'No job with that id for this user.' }, step: 'Looked up a job' };
      const [reqRes, fitRes, prepRes] = await Promise.all([
        supabase.from('role_requirements').select('id, requirement').eq('role_id', roleId),
        supabase.from('fit_analysis').select('requirement_id, status, explanation').eq('role_id', roleId),
        supabase
          .from('preparation_items')
          .select('id, title, priority, status, requirement_id')
          .eq('role_id', roleId)
          .order('created_at', { ascending: true }),
      ]);
      const fits = fitRes.data ?? [];
      const score = fits.length ? computeFitScore(fits.map((f) => f.status)) : null;
      const title = role.job_title || role.title;
      return {
        result: {
          job: { role_id: role.id, title, company: role.company, status: role.application_status || 'saved' },
          fit_score: score,
          fit_label: score === null ? null : fitBand(score).label,
          requirements: (reqRes.data ?? []).map((r) => {
            const f = fits.find((x) => x.requirement_id === r.id);
            return {
              requirement: r.requirement,
              fit: f?.status ?? 'Not analysed',
              why: f?.explanation ? String(f.explanation).slice(0, 280) : null,
            };
          }),
          prep_items: (prepRes.data ?? []).map((p) => ({
            item_id: p.id,
            title: p.title,
            priority: p.priority,
            status: p.status || 'not_started',
          })),
        },
        step: `Opened fit and prep for ${title}`,
        sources: [{ type: 'job', title: `Role fit: ${title} at ${role.company}`, link: `/roles/${role.id}/fit` }],
      };
    }
  }
  return { result: { error: `Unknown tool ${name}` }, step: 'Skipped an unknown step' };
}

/**
 * Validates a write the model proposed and turns it into a sentence for the user to confirm.
 * Returns an error string the model can recover from when the args are not valid.
 */
export async function proposeWrite(
  name: WriteToolName,
  rawArgs: Record<string, unknown>,
  ctx: ToolContext
): Promise<{ action: PendingAction } | { error: string }> {
  if (!ctx.userId) return { error: 'The user must sign in first.' };
  const { supabase, userId } = ctx;

  if (name === 'update_application_status' || name === 'set_follow_up_date') {
    const roleId = str(rawArgs.role_id);
    if (!UUID.test(roleId)) return { error: 'role_id must be a job id from list_my_jobs.' };
    const { data: role } = await supabase
      .from('roles')
      .select('id, title, job_title, company, application_status, next_follow_up')
      .eq('id', roleId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!role) return { error: 'No job with that id for this user.' };
    const job = `${role.job_title || role.title} at ${role.company}`;

    if (name === 'update_application_status') {
      const status = str(rawArgs.status).toLowerCase();
      if (!(APPLICATION_STATUSES as readonly string[]).includes(status)) {
        return { error: `status must be one of ${APPLICATION_STATUSES.join(', ')}.` };
      }
      if ((role.application_status || 'saved') === status) return { error: `${job} is already "${status}".` };
      return {
        action: { tool: name, args: { role_id: roleId, status }, summary: `Move ${job} from "${role.application_status || 'saved'}" to "${status}"?` },
      };
    }

    const date = str(rawArgs.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { error: 'date must be YYYY-MM-DD.' };
    return {
      action: { tool: name, args: { role_id: roleId, date }, summary: `Set the next follow-up for ${job} to ${formatDate(date)}?` },
    };
  }

  // update_prep_item_status
  const itemId = str(rawArgs.item_id);
  const status = str(rawArgs.status).toLowerCase();
  if (!UUID.test(itemId)) return { error: 'item_id must come from get_job_fit_and_prep.' };
  if (!(PREP_STATUSES as readonly string[]).includes(status)) return { error: `status must be one of ${PREP_STATUSES.join(', ')}.` };
  const { data: item } = await supabase.from('preparation_items').select('id, title, status, role_id').eq('id', itemId).maybeSingle();
  if (!item) return { error: 'No preparation item with that id for this user.' };
  const label = status === 'completed' ? 'prepared' : status.replace('_', ' ');
  return { action: { tool: name, args: { item_id: itemId, status }, summary: `Mark "${item.title}" as ${label}?` } };
}

/** Runs a write after the user pressed Confirm. Re-validates everything; nothing from the model is trusted. */
export async function executeWrite(
  action: { tool: string; args: Record<string, unknown> },
  ctx: ToolContext
): Promise<{ ok: true; message: string; link?: string } | { ok: false; message: string }> {
  if (!isWriteTool(action.tool)) return { ok: false, message: "I can't do that action." };
  const check = await proposeWrite(action.tool, action.args, ctx);
  if ('error' in check) return { ok: false, message: check.error };
  const { supabase, userId } = ctx;
  const a = check.action.args;
  const now = new Date().toISOString();

  if (action.tool === 'update_application_status') {
    const { data: prev } = await supabase.from('roles').select('application_status, applied_at').eq('id', a.role_id).single();
    const patch: Record<string, unknown> = { application_status: a.status, updated_at: now };
    if (a.status === 'applied' && !prev?.applied_at) patch.applied_at = now.slice(0, 10);
    const { error } = await supabase.from('roles').update(patch).eq('id', a.role_id).eq('user_id', userId!);
    if (error) return { ok: false, message: "That change couldn't be saved. Please try again." };
    await supabase.from('application_events').insert({
      role_id: a.role_id,
      user_id: userId,
      event_type: 'status',
      from_status: prev?.application_status || 'saved',
      to_status: a.status,
      note: 'Updated with Rowi',
    });
    return { ok: true, message: `Done. The status is now "${a.status}".`, link: `/jobs/${a.role_id}` };
  }

  if (action.tool === 'set_follow_up_date') {
    const { error } = await supabase
      .from('roles')
      .update({ next_follow_up: a.date, updated_at: now })
      .eq('id', a.role_id)
      .eq('user_id', userId!);
    if (error) return { ok: false, message: "That change couldn't be saved. Please try again." };
    await supabase.from('application_events').insert({
      role_id: a.role_id,
      user_id: userId,
      event_type: 'follow_up',
      note: `Follow-up set for ${a.date} with Rowi`,
    });
    return { ok: true, message: `Done. I'll show it as due on ${formatDate(a.date)}.`, link: `/jobs/${a.role_id}` };
  }

  const { data, error } = await supabase
    .from('preparation_items')
    .update({ status: a.status, updated_at: now })
    .eq('id', a.item_id)
    .select('role_id')
    .maybeSingle();
  if (error || !data) return { ok: false, message: "That change couldn't be saved. Please try again." };
  return { ok: true, message: 'Done. Your prep plan is updated.', link: `/roles/${data.role_id}/preparation` };
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
