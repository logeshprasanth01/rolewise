import type { Metadata } from 'next';
import { Playfair_Display } from 'next/font/google';
import { Landing } from '@/components/landing/Landing';

const accent = Playfair_Display({
  variable: '--font-accent',
  subsets: ['latin'],
  style: ['italic'],
  weight: ['600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Rolewise — Prepare for the role, not just the interview',
  description:
    'Find real jobs in every field, add your resume, and Rolewise shows how well you fit each requirement, builds a preparation plan for the gaps, and runs mock interviews by text, voice and video.',
};

export default function WelcomePage() {
  return (
    <div className={accent.variable}>
      <Landing />
    </div>
  );
}
