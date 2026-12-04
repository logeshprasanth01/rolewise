'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Video,
  Square,
  RotateCcw,
  MessageCircleQuestion,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Mic,
  ArrowRight,
  Check,
} from 'lucide-react';
import { transcribeAudio, analyzeInterviewAnswer, RolewiseApiError } from '@/services/api';
import { ProcessingDialog } from '@/components/ui/ProcessingDialog';
import { startLiveTranscription, stopLiveTranscription, cancelLiveTranscription } from '@/lib/browser-speech';
import { CommunicationAnalysisResponse } from '@/types/database';

type VideoState =
  | 'READY'
  | 'RECORDING'
  | 'RECORDED'
  | 'PROCESSING'
  | 'REVIEWED';

export default function VideoPracticePage() {
  const [flowState, setFlowState] = useState<VideoState>('READY');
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
    'Tell me about a project you are proud of and the impact it had.'
  );
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<CommunicationAnalysisResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const recordedBlobRef = useRef<Blob | null>(null);
  const transcriptRef = useRef<string | null>(null);

  // Format seconds to mm:ss format
  const formatTime = (totalSeconds: number): string => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Teardown camera and audio stream
  const stopStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      stopStream();
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
      }
    };
  }, [stopStream, recordedVideoUrl]);

  // Initialize live camera preview
  const initCamera = useCallback(async () => {
    setIsPermissionDenied(false);
    setPermissionError(null);

    if (
      typeof window === 'undefined' ||
      !navigator?.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      setIsPermissionDenied(true);
      setPermissionError('Camera and microphone access is required for video practice.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      mediaStreamRef.current = stream;

      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play().catch(() => {});
      }

      return true;
    } catch (err: unknown) {
      console.warn('[VideoPractice] getUserMedia failed:', err);
      setIsPermissionDenied(true);
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setPermissionError('Camera and microphone access was denied. Please allow camera access in browser settings.');
      } else {
        setPermissionError('Could not start camera preview. Please check your camera connection.');
      }
      return false;
    }
  }, []);

  // Automatically start preview when on READY state
  useEffect(() => {
    let active = true;
    if (flowState === 'READY') {
      const timer = setTimeout(() => {
        if (active) {
          void initCamera();
        }
      }, 0);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }
  }, [flowState, initCamera]);

  // Start video recording
  const handleStartRecording = async () => {
    setErrorMessage(null);

    // If stream not active, request stream
    if (!mediaStreamRef.current || !mediaStreamRef.current.active) {
      const ok = await initCamera();
      if (!ok) return;
    }

    const stream = mediaStreamRef.current;
    if (!stream) return;

    let mimeType = 'video/webm';
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
      mimeType = 'video/webm;codecs=vp8,opus';
    } else if (MediaRecorder.isTypeSupported('video/mp4')) {
      mimeType = 'video/mp4';
    }

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.start(250);
    startLiveTranscription(); // free in-browser transcript (Chrome/Edge)
    startTimeRef.current = Date.now();
    setDurationSeconds(0);
    setFlowState('RECORDING');

    timerIntervalRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setDurationSeconds(elapsed);
    }, 500);
  };

  // Stop video recording
  const handleStopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    const elapsed = Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000));
    setDurationSeconds(elapsed);
    void stopLiveTranscription();

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopStream();
      setFlowState('READY');
      return;
    }

    recorder.onstop = () => {
      const mime = recorder.mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: mime });
      recordedBlobRef.current = blob;
      const url = URL.createObjectURL(blob);
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
      }
      setRecordedVideoUrl(url);
      stopStream();
      setFlowState('RECORDED');
    };

    try {
      recorder.stop();
    } catch {
      stopStream();
      setFlowState('READY');
    }
  };

  // Re-record
  const handleReRecord = () => {
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl);
      setRecordedVideoUrl(null);
    }
    recordedBlobRef.current = null;
    transcriptRef.current = null;
    cancelLiveTranscription();
    setAnalysis(null);
    setErrorMessage(null);
    setDurationSeconds(0);
    setFlowState('READY');
  };

  // Submit recorded video for observable communication analysis
  const handleSubmitRecording = async () => {
    const videoBlob = recordedBlobRef.current;
    if (!videoBlob) {
      setErrorMessage("No recorded video found. Please re-record.");
      return;
    }

    setProcStep(transcriptRef.current ? 1 : 0);
    setFlowState('PROCESSING');
    setErrorMessage(null);

    // 1. Transcribe once. Keep the transcript so feedback retries don't re-upload the video.
    let transcriptText = transcriptRef.current || '';
    if (!transcriptText) {
      try {
        const transRes = await transcribeAudio(videoBlob, durationSeconds);
        transcriptText = transRes.transcript.trim();
        if (transcriptText) transcriptRef.current = transcriptText;
      } catch (err: unknown) {
        console.warn('[VideoPractice] Transcription notice:', err);
        setErrorMessage("Your video is saved. We couldn't transcribe it just now. Please retry when the service is available.");
        setFlowState('RECORDED');
        return;
      }
    }

    if (!transcriptText || !transcriptText.trim()) {
      setErrorMessage("No clear speech detected in recording. Please speak louder and try again.");
      setFlowState('RECORDED');
      return;
    }

    // 2. Perform observable communication evaluation
    setProcStep(1);
    const writeTimer = setTimeout(() => setProcStep((v) => Math.max(v, 2)), 2500);
    try {
      const analysisResult = await analyzeInterviewAnswer({
        question,
        transcript: transcriptText.trim(),
      });
      clearTimeout(writeTimer);
      setProcStep(3);
      await new Promise((r) => setTimeout(r, 600));
      setAnalysis(analysisResult);
      setFlowState('REVIEWED');
    } catch (err: unknown) {
      clearTimeout(writeTimer);
      console.error('[VideoPractice] Analysis error:', err);
      setErrorMessage("Your video is saved, but Rowi couldn't give feedback just now. You can retry without recording again.");
      setFlowState('RECORDED');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Back breadcrumb */}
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
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EEF7F0] text-[#6FA77F] text-xs font-semibold">
          <Video className="w-3.5 h-3.5" />
          <span>Video Practice</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#1A1714] tracking-tight">
          Video Communication Practice
        </h1>
      </section>

      {/* Permission Denied Notice */}
      {isPermissionDenied && (
        <div role="status" aria-live="polite" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E8E3CE] text-[#1A1714] text-xs sm:text-sm space-y-2 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#9A7B25]" />
            <div>
              <p className="font-semibold">Camera and microphone access is required for video practice.</p>
              <p className="text-xs mt-0.5 text-[#1A1714]">
                {permissionError || 'Please allow camera and microphone permissions in your browser to record your answer.'}
              </p>
            </div>
          </div>
          <div className="pt-1 flex items-center gap-3">
            <button
              type="button"
              onClick={initCamera}
              className="touch-target px-3 py-1.5 rounded-lg bg-white border border-[#D97968]/40 text-[#D97968] hover:bg-[#FFF0ED] text-xs font-medium transition-colors cursor-pointer"
            >
              Try again
            </button>
            <Link
              href="/communication-practice/voice"
              className="touch-target px-3 py-1.5 rounded-lg bg-[#1A1714] text-white hover:bg-black text-xs font-medium transition-colors"
            >
              Switch to Voice Practice
            </Link>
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
              onClick={handleSubmitRecording}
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
          </div>
        </div>
      )}

      {/* Question Card (Requirement 19) */}
      <section className="rolewise-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#EEF7F0] text-[#6FA77F]">
            <MessageCircleQuestion className="w-3.5 h-3.5" />
            Question 1
          </span>
        </div>

        <h2 className="text-base sm:text-lg font-semibold text-[#1A1714] leading-relaxed">
          &ldquo;{question}&rdquo;
        </h2>
        <p className="text-xs text-[#6B6259]">
          Look at the camera. Cover the situation, your action and the result.
        </p>
      </section>

      {/* LIVE CAMERA & RECORDING PREVIEW (Requirement 19 & 22) */}
      {(flowState === 'READY' || flowState === 'RECORDING') && (
        <div className="rolewise-card p-4 sm:p-6 space-y-4 text-center">
          <div className="relative aspect-video max-h-72 sm:max-h-80 w-full rounded-2xl overflow-hidden bg-black mx-auto shadow-inner flex items-center justify-center">
            <video
              ref={videoPreviewRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transform -scale-x-100"
            />

            {/* Recording badge overlay */}
            {flowState === 'RECORDING' && (
              <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1 rounded-full bg-black/70 backdrop-blur text-white text-xs font-mono font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D97968] animate-pulse" />
                <span>REC {formatTime(durationSeconds)}</span>
              </div>
            )}
          </div>

          {/* Action button */}
          <div className="pt-2 flex justify-center">
            {flowState === 'READY' ? (
              <button
                type="button"
                onClick={handleStartRecording}
                disabled={isPermissionDenied}
                className="touch-target inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-medium transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Video className="w-5 h-5" />
                <span>Start recording</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="touch-target inline-flex items-center justify-center gap-2.5 px-6 py-2.5 rounded-xl bg-[#D97968] hover:bg-[#C96555] text-white text-sm font-medium transition-colors shadow-sm cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop recording ({formatTime(durationSeconds)})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* STATE: RECORDED (Review before submitting - Requirement 19) */}
      {flowState === 'RECORDED' && (
        <div className="rolewise-card p-4 sm:p-6 space-y-5 text-center animate-in fade-in">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF7F0] text-[#6FA77F] text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Video recording captured ({formatTime(durationSeconds)})</span>
            </div>
            <h3 className="text-sm font-semibold text-[#1A1714] pt-2">Review your video</h3>
            <p className="text-xs text-[#6B6259]">
              Play back your response to check delivery, pacing, and clarity.
            </p>
          </div>

          {recordedVideoUrl && (
            <div className="aspect-video max-h-72 sm:max-h-80 w-full rounded-2xl overflow-hidden bg-black mx-auto shadow-sm">
              <video
                controls
                src={recordedVideoUrl}
                className="w-full h-full object-contain"
              />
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
              onClick={handleSubmitRecording}
              className="touch-target inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-medium transition-colors shadow-sm cursor-pointer"
            >
              <span>Submit for feedback</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STATE: PROCESSING */}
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

      {/* STATE: REVIEWED (Requirement 20 - Observable feedback only) */}
      {flowState === 'REVIEWED' && analysis && (
        <div ref={reviewRef} tabIndex={-1} aria-live="polite" className="space-y-6 animate-in fade-in scroll-mt-24 outline-none">
          <div className="rolewise-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6FA77F] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Communication Delivery Review
              </span>
              <button
                type="button"
                onClick={handleReRecord}
                className="text-xs text-[#1A1714] font-medium hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Practice another take</span>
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

            {/* Qualitative Pattern Grid (Observable only, no biometric/facial claims) */}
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
              className="touch-target inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-xs sm:text-sm font-medium transition-colors shadow-sm cursor-pointer"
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
