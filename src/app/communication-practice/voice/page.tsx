'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Mic,
  Square,
  RotateCcw,
  MessageCircle,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Keyboard,
  ArrowRight,
  Check,
} from 'lucide-react';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { transcribeAudio, analyzeInterviewAnswer, RolewiseApiError } from '@/services/api';
import { ProcessingDialog } from '@/components/ui/ProcessingDialog';
import { CommunicationAnalysisResponse } from '@/types/database';

type PracticeState =
  | 'READY'
  | 'RECORDING'
  | 'RECORDED'
  | 'PROCESSING'
  | 'REVIEWED'
  | 'TYPING';

export default function VoicePracticePage() {
  const [flowState, setFlowState] = useState<PracticeState>('READY');
  // Processing dialog: 0 transcribe, 1 review, 2 write feedback, 3 done
  const [procStep, setProcStep] = useState(0);
  const reviewRef = useRef<HTMLDivElement>(null);

  // Bring the review into view once it's ready.
  useEffect(() => {
    if (flowState !== 'REVIEWED') return;
    const el = reviewRef.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  }, [flowState]);
  const [question] = useState<string>(
    'Tell me about a challenging situation you handled and what you learned from it.'
  );
  const [typedAnswer, setTypedAnswer] = useState<string>('');
  const [analysis, setAnalysis] = useState<CommunicationAnalysisResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    isRecording,
    isPermissionDenied,
    permissionError,
    formattedDuration,
    startRecording,
    stopRecording,
    resetRecording,
    clearPermissionError,
  } = useVoiceRecorder();

  const recordedRef = useRef<{ blob: Blob; durationSeconds: number; audioUrl: string } | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const transcriptRef = useRef<string | null>(null);

  const handleStart = async () => {
    setErrorMessage(null);
    clearPermissionError();
    const ok = await startRecording();
    if (ok) {
      setFlowState('RECORDING');
    }
  };

  const handleStop = async () => {
    const res = await stopRecording();
    if (!res || !res.blob) {
      setErrorMessage("Couldn't capture audio. Please try again.");
      setFlowState('READY');
      return;
    }
    recordedRef.current = res;
    setRecordedAudioUrl(res.audioUrl);
    transcriptRef.current = null;
    setFlowState('RECORDED');
  };

  const handleReRecord = () => {
    resetRecording();
    recordedRef.current = null;
    setRecordedAudioUrl(null);
    transcriptRef.current = null;
    setErrorMessage(null);
    setFlowState('READY');
  };

  const handleAnalyze = async (answerText?: string) => {
    setErrorMessage(null);
    let textToAnalyze = answerText || transcriptRef.current || '';
    // Skip the transcribe step when we already have text (typed answer or retry).
    setProcStep(textToAnalyze ? 1 : 0);
    setFlowState('PROCESSING');

    // If voice and no transcript yet, transcribe first
    if (!textToAnalyze && recordedRef.current?.blob) {
      try {
        const transRes = await transcribeAudio(
          recordedRef.current.blob,
          recordedRef.current.durationSeconds
        );
        textToAnalyze = transRes.transcript;
        transcriptRef.current = transRes.transcript;
      } catch (err: unknown) {
        console.error('Transcription notice:', err);
        setErrorMessage(
          "Your recording is saved. We couldn't transcribe it just now. Ask Rowi again or type your answer instead."
        );
        setFlowState('RECORDED');
        return;
      }
    }

    if (!textToAnalyze.trim()) {
      setErrorMessage('No response text detected. Please try recording again.');
      setFlowState('RECORDED');
      return;
    }

    setProcStep(1);
    const writeTimer = setTimeout(() => setProcStep((v) => Math.max(v, 2)), 2500);
    try {
      const result = await analyzeInterviewAnswer({
        question,
        transcript: textToAnalyze.trim(),
      });
      clearTimeout(writeTimer);
      setProcStep(3);
      await new Promise((r) => setTimeout(r, 600));
      setAnalysis(result);
      setFlowState('REVIEWED');
    } catch (err: unknown) {
      clearTimeout(writeTimer);
      console.error('Analysis error:', err);
      setErrorMessage(
        "Your recording is saved, but Rowi couldn't give feedback just now. You can retry without recording again."
      );
      setFlowState('RECORDED');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Breadcrumb Navigation */}
      <div>
        <Link
          href="/communication-practice"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6259] hover:text-[#1A1714] transition-colors touch-target"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Communication Practice</span>
        </Link>
      </div>

      {/* Header */}
      <section className="space-y-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFE58A] text-[#1A1714] text-xs font-semibold">
          <Mic className="w-3.5 h-3.5" />
          <span>Voice Practice</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#1A1714] tracking-tight">
          General Interview Question
        </h1>
      </section>

      {/* Permission Denied Notice */}
      {isPermissionDenied && (
        <div role="status" aria-live="polite" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E8E3CE] text-[#1A1714] text-xs sm:text-sm space-y-2 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#9A7B25]" />
            <div>
              <p className="font-semibold">Microphone access is required for voice practice.</p>
              <p className="text-xs mt-0.5 text-[#1A1714]">
                {permissionError || 'Please allow microphone access in your browser to practice speaking your answers.'}
              </p>
            </div>
          </div>
          <div className="pt-1 flex items-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              className="touch-target px-3 py-1.5 rounded-lg bg-white border border-[#D97968]/40 text-[#D97968] hover:bg-[#FFF0ED] text-xs font-medium transition-colors"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => {
                clearPermissionError();
                setFlowState('TYPING');
              }}
              className="touch-target px-3 py-1.5 rounded-lg bg-[#1A1714] text-white hover:bg-black text-xs font-medium transition-colors"
            >
              Type answer instead
            </button>
          </div>
        </div>
      )}

      {/* General Error Notice */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-[#FFF0ED] border border-[#F6D8D1] text-[#D97968] text-xs sm:text-sm space-y-2 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{errorMessage}</p>
            </div>
          </div>
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAnalyze()}
              className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D97968]/40 text-[#D97968] hover:bg-[#FFF0ED] text-xs font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Ask Rowi again</span>
            </button>
            <button
              type="button"
              onClick={handleReRecord}
              className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E6E0D7] text-[#1A1714] hover:bg-[#FAF8F4] text-xs font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Practice again</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setFlowState('TYPING');
              }}
              className="touch-target px-3 py-1.5 rounded-lg bg-white border border-[#E6E0D7] text-[#1A1714] hover:bg-[#FAF8F4] text-xs font-medium transition-colors cursor-pointer"
            >
              Type answer
            </button>
          </div>
        </div>
      )}

      {/* Prompt Card */}
      <section className="rolewise-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FFE58A] text-[#1A1714]">
            <MessageCircle className="w-3.5 h-3.5" />
            General Interview Communication
          </span>
        </div>

        <h2 className="text-base sm:text-lg font-semibold text-[#1A1714] leading-relaxed">
          &ldquo;{question}&rdquo;
        </h2>
        <p className="text-xs text-[#6B6259]">
          Cover the situation, what you did and what you learned.
        </p>
      </section>

      {/* STATE 1: READY */}
      {flowState === 'READY' && (
        <div className="rolewise-card p-8 space-y-6 text-center animate-in fade-in">
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-sm font-semibold text-[#1A1714]">Answer by voice</h3>
            <p className="text-xs text-[#6B6259]">
              Speak clearly into your microphone as if in a live conversation.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              className="touch-target inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-medium transition-colors shadow-sm cursor-pointer"
            >
              <Mic className="w-5 h-5" />
              <span>Start recording</span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearPermissionError();
                setFlowState('TYPING');
              }}
              className="text-xs text-[#6B6259] hover:text-[#1A1714] transition-colors underline pt-2 cursor-pointer"
            >
              Type instead
            </button>
          </div>
        </div>
      )}

      {/* STATE 2: RECORDING */}
      {flowState === 'RECORDING' && (
        <div className="rolewise-card p-8 space-y-6 text-center animate-in fade-in">
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#FFF0ED] border border-[#F6D8D1] text-[#D97968]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97968] animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-wider">Recording...</span>
            </div>

            <div className="text-3xl font-mono font-semibold text-[#1A1714]">
              {formattedDuration}
            </div>

            <p className="text-xs text-[#6B6259]">
              Speaking now. Click stop when you have completed your answer.
            </p>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleStop}
              className="touch-target inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#D97968] hover:bg-[#C96555] text-white text-sm font-medium transition-colors shadow-sm cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop recording</span>
            </button>
          </div>
        </div>
      )}

      {/* STATE 3: RECORDED (Review audio before AI analysis) */}
      {flowState === 'RECORDED' && (
        <div className="rolewise-card p-6 space-y-5 text-center animate-in fade-in">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF7F0] text-[#6FA77F] text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Recording captured ({formattedDuration})</span>
            </div>
            <h3 className="text-sm font-semibold text-[#1A1714] pt-2">Listen to your response</h3>
            <p className="text-xs text-[#6B6259]">
              Review your recording before getting communication feedback.
            </p>
          </div>

          {recordedAudioUrl && (
            <div className="max-w-md mx-auto pt-1">
              <audio controls src={recordedAudioUrl} className="w-full h-10 rounded-xl" />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleReRecord}
              className="touch-target inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#E6E0D7] hover:bg-[#FAF8F4] text-[#1A1714] text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#6B6259]" />
              <span>Re-record</span>
            </button>

            <button
              type="button"
              onClick={() => handleAnalyze()}
              className="touch-target inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-medium transition-colors shadow-sm cursor-pointer"
            >
              <span>Get feedback</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STATE 4: PROCESSING */}
      <ProcessingDialog
        open={flowState === 'PROCESSING'}
        title="Reviewing your answer"
        subtitle={question}
        steps={[
          { label: 'Transcribing what you said' },
          { label: 'Checking clarity and structure' },
          { label: 'Writing your feedback' },
        ]}
        activeStep={Math.min(procStep, 2)}
        complete={procStep >= 3}
      />

      {/* STATE 5: TYPING */}
      {flowState === 'TYPING' && (
        <div className="rolewise-card p-6 space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <label htmlFor="voice-practice-type" className="text-xs font-semibold text-[#1A1714]">
              Type your answer
            </label>
            <button
              type="button"
              onClick={() => {
                clearPermissionError();
                setFlowState('READY');
              }}
              className="text-xs text-[#1A1714] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record with voice instead</span>
            </button>
          </div>

          <textarea
            id="voice-practice-type"
            rows={5}
            value={typedAnswer}
            onChange={(e) => setTypedAnswer(e.target.value)}
            placeholder="Type your answer to this question..."
            className="w-full p-4 rounded-xl border border-[#E6E0D7] text-sm text-[#1A1714] placeholder:text-[#6B6259]/60 focus:outline-none focus:border-[#1A1714] bg-white transition-colors resize-y leading-relaxed"
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={!typedAnswer.trim()}
              onClick={() => handleAnalyze(typedAnswer)}
              className="touch-target inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-medium transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span>Submit answer</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STATE 6: REVIEWED (Analysis Result) */}
      {flowState === 'REVIEWED' && analysis && (
        <div ref={reviewRef} tabIndex={-1} aria-live="polite" className="space-y-6 animate-in fade-in scroll-mt-24 outline-none">
          <div className="rolewise-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6FA77F] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Communication Feedback
              </span>
              <button
                type="button"
                onClick={handleReRecord}
                className="text-xs text-[#1A1714] font-medium hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Practice another answer</span>
              </button>
            </div>

            {/* Strengths */}
            {analysis.strengths && analysis.strengths.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  What you did well
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#1A1714]">
                  {analysis.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3F7A52]" strokeWidth={2.75} aria-hidden="true" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Improvements */}
            {analysis.improvements && analysis.improvements.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#E6E0D7]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  Ways to sharpen delivery
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#1A1714]">
                  {analysis.improvements.map((imp, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-4 shrink-0 text-right font-semibold tabular-nums text-[#C58A2B]" aria-hidden="true">{i + 1}.</span>
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Qualitative Pattern Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E6E0D7]">
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E6E0D7] text-center">
                <p className="text-xs text-[#6B6259]">Clarity</p>
                <p className="text-xs font-semibold text-[#1A1714] mt-0.5">
                  {analysis.communication_feedback?.clarity || 'Observable'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E6E0D7] text-center">
                <p className="text-xs text-[#6B6259]">Structure</p>
                <p className="text-xs font-semibold text-[#1A1714] mt-0.5">
                  {analysis.communication_feedback?.structure || 'Observable'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E6E0D7] text-center">
                <p className="text-xs text-[#6B6259]">Specificity</p>
                <p className="text-xs font-semibold text-[#1A1714] mt-0.5">
                  {analysis.communication_feedback?.specificity || 'Observable'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E6E0D7] text-center">
                <p className="text-xs text-[#6B6259]">Conciseness</p>
                <p className="text-xs font-semibold text-[#1A1714] mt-0.5">
                  {analysis.communication_feedback?.conciseness || 'Observable'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Link
              href="/communication-practice"
              className="text-xs text-[#6B6259] hover:text-[#1A1714] touch-target"
            >
              ← Back to Practice Hub
            </Link>
            <button
              type="button"
              onClick={handleReRecord}
              className="touch-target inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-xs sm:text-sm font-medium transition-colors shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Practice again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
