'use client';

import React, { useRef } from 'react';

interface OtpInputProps {
  length: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
}

/** Separate digit boxes: auto-advance, backspace to previous, arrow keys, paste a whole code. */
export function OtpInput({ length, value, onChange, onComplete, error, disabled }: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const setAt = (index: number, digit: string) => {
    const next = digits.slice();
    next[index] = digit;
    const joined = next.join('').slice(0, length);
    onChange(joined);
    if (joined.length === length && !next.includes('')) onComplete?.(joined);
  };

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focus(pasted.length >= length ? length - 1 : pasted.length);
    if (pasted.length === length) onComplete?.(pasted);
  };

  return (
    <div className={`flex justify-between gap-3 ${error ? 'rw-otp-shake' : ''}`} role="group" aria-label={`${length}-digit code`}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={error || undefined}
          autoFocus={i === 0}
          onFocus={(e) => e.currentTarget.select()}
          onPaste={handlePaste}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '');
            if (!raw) return setAt(i, '');
            if (raw.length > 1) {
              // Autofill or fast typing can drop several digits into one box.
              const merged = (digits.slice(0, i).join('') + raw).slice(0, length);
              onChange(merged);
              focus(merged.length);
              if (merged.length === length) onComplete?.(merged);
              return;
            }
            setAt(i, raw);
            if (i < length - 1) focus(i + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) {
              e.preventDefault();
              setAt(i - 1, '');
              focus(i - 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              focus(i + 1);
            }
          }}
          className={`h-[72px] w-full min-w-0 rounded-2xl border text-center text-[28px] font-semibold text-[#1A1714] outline-none transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-60 ${
            error
              ? 'border-[#D97968] bg-[#FFF0ED]'
              : d
              ? 'border-[#1A1714]/50 bg-[#FFFDF5]'
              : 'border-[#E6E0D7] bg-white'
          } focus:border-[#1A1714] focus:shadow-[0_0_0_4px_rgba(255,216,77,0.45)]`}
        />
      ))}
    </div>
  );
}
