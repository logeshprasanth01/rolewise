/**
 * Interview-prep guides that Rowi retrieves from (RAG knowledge base).
 * Field-neutral on purpose: Rolewise is for job seekers in every field.
 * Edit freely; run the knowledge sync (POST /api/rowi/index-kb) after changes.
 */

export interface Guide {
  id: string;
  title: string;
  body: string;
  link?: string;
}

export const GUIDES: Guide[] = [
  {
    id: 'star-method',
    title: 'Answering behavioural questions with STAR',
    body: `Behavioural questions usually start with "Tell me about a time…" or "Give an example of…". Interviewers use them to see how you acted in a real situation.

Use STAR. Situation: one or two sentences of context, such as the team, the project and what was at stake. Task: what you were responsible for. Action: the steps you personally took; say "I", not "we", and spend most of the answer here. Result: what changed, ideally with a number such as time saved, revenue, error rate, customers or grades, plus what you learned.

Keep it to about two minutes. Prepare five to seven stories that you can adapt: a success, a failure, a conflict, a deadline, leading or influencing others, learning something fast, and a time you went beyond your role. Map each story to the requirements in the job description so you can pick the right one quickly.`,
  },
  {
    id: 'tell-me-about-yourself',
    title: 'Tell me about yourself',
    body: `This is usually the first question and sets the tone. Use present, past, future. Present: your current role or focus in one sentence. Past: one or two achievements or experiences that match this job's requirements, with a result. Future: why this role at this company is your logical next step.

Aim for 60 to 90 seconds. Do not walk through your whole resume or share personal history unless it is relevant. Use words from the job description so the interviewer hears the match. Freshers can use projects, internships, coursework, competitions or volunteering instead of jobs.`,
  },
  {
    id: 'weakness-question',
    title: 'What is your biggest weakness?',
    body: `Pick a real but non-critical weakness for this role, something you have actively worked on. Describe it briefly, show the specific steps you have taken to improve, and give evidence of progress.

Avoid disguised strengths like "I work too hard" and avoid weaknesses that are core requirements of the job. A good shape: "Earlier I found X difficult. I started doing Y, and now Z." Keep it under a minute and end on the improvement.`,
  },
  {
    id: 'why-this-company',
    title: 'Why do you want to work here?',
    body: `Show that you researched the company. Mention something specific: its product or services, customers, recent news, mission, or how the team works. Then connect it to your skills and goals: what you can contribute and what you want to grow in.

Research sources: the company website and careers page, recent news, its social media, its products as a customer would use them, and employee reviews. Avoid answers only about salary, location or brand name.`,
  },
  {
    id: 'questions-to-ask',
    title: 'Questions to ask the interviewer',
    body: `Always prepare two to four questions. Good ones show interest in doing the job well. Examples: What would success look like in the first 90 days? What are the biggest challenges for the team right now? How is performance reviewed? How does the team work together day to day? What do you enjoy about working here? What are the next steps in the process?

Avoid questions answered on the company's website. Save detailed salary and leave questions for HR or the offer stage unless the interviewer brings them up.`,
  },
  {
    id: 'research-before-interview',
    title: 'Preparing in the days before an interview',
    body: `Re-read the job description and list its main requirements. For each, note one example from your experience; where you have a gap, prepare how you would learn it quickly or a related experience.

Research the company and, if you know them, the interviewers. Practise answers out loud, not only in your head; recording yourself helps you notice filler words and long answers. Prepare your questions for the interviewer. Check logistics: time zone, the video link or address, travel time, documents, and a quiet place with a charged device for online interviews.`,
  },
  {
    id: 'online-interview',
    title: 'Video and phone interviews',
    body: `Test your camera, microphone and internet connection beforehand and keep the meeting app updated. Sit facing a light source with a plain background, place the camera at eye level, and look at the camera when speaking.

Silence notifications and keep a glass of water, your resume and notes nearby, but do not read from them. If the connection drops, rejoin calmly and continue. For phone interviews, stand or sit upright and smile while you talk; it changes how your voice sounds.`,
  },
  {
    id: 'salary-discussion',
    title: 'Discussing salary expectations',
    body: `Research the market range for the role, city and experience level before the interview, using salary sites, job posts that show pay and people in your network.

When asked, you can give a researched range whose lower end you would accept, or ask about the budgeted range first. Consider the whole package: fixed and variable pay, benefits, leave, learning budget, remote options and growth. Be polite and specific, and take time to review a written offer before accepting.`,
  },
  {
    id: 'follow-up-after-interview',
    title: 'Following up after an interview',
    body: `Send a short thank-you message within 24 hours: thank them for their time, mention one specific thing you discussed, and restate your interest in the role in one sentence.

If you have not heard back by the date they gave, or after about a week, send one polite follow-up asking about the timeline. Keep tracking every application, its status and the next follow-up date so nothing slips. A rejection is a chance to ask, politely, for brief feedback.`,
  },
  {
    id: 'handling-gaps',
    title: 'Handling requirements you do not fully meet',
    body: `Few candidates meet every requirement. For a gap, be honest, then show transferable experience: a similar tool, a related project, or a time you learned something comparable quickly. Show what you are already doing to close it, such as a course, a side project or practice.

Do not claim skills you lack; interviewers often probe. Lead the conversation towards your strongest matches. On your resume, reword relevant bullets in the job description's language so related experience is easy to spot.`,
  },
  {
    id: 'resume-tailoring',
    title: 'Tailoring your resume to a job',
    body: `Read the job description and mark the skills, tools and responsibilities it repeats. Move your most relevant experience to the top and reword bullets to use the same terms where they are true for you.

Write bullets as action plus result: what you did and what changed, with numbers where possible. Keep the layout simple so applicant tracking systems can read it: standard headings, no text inside images, and a PDF or DOCX exported from a word processor rather than a scan.`,
  },
  {
    id: 'nerves',
    title: 'Managing interview nerves',
    body: `Some nervousness is normal and can even help focus. Preparation is the best fix: practising answers out loud several times makes them feel familiar.

On the day, arrive or log in early, take slow breaths before starting, and it is fine to pause, ask for a question to be repeated, or take a few seconds to think. If you lose your place, briefly summarise what you have said and continue.`,
  },
];
