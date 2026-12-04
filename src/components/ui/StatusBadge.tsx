import React from 'react';
import { FitStatus } from '@/types/database';

interface StatusBadgeProps {
  status: FitStatus | string;
  size?: 'sm' | 'md';
  /** @deprecated status dots were removed; kept so existing callers still compile */
  showDot?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
}) => {
  const normalized = (status || '').toLowerCase().trim();

  let bgClass = 'bg-[#FFE58A] text-[#1A1714] border-[#D9D4FE]';
  let label = status;

  if (normalized.includes('strong') || normalized.includes('aligned')) {
    bgClass = 'bg-[#EAF6F0] text-[#4E9B76] border-[#CEEBDF]';
    label = 'Strong alignment';
  } else if (normalized.includes('transferable')) {
    bgClass = 'bg-[#FFE58A] text-[#1A1714] border-[#D8D4FD]';
    label = 'Transferable';
  } else if (normalized.includes('investigation') || normalized.includes('needs')) {
    bgClass = 'bg-[#FFF5DF] text-[#C58A2B] border-[#FCE6BD]';
    label = 'Needs investigation';
  } else if (normalized.includes('not demonstrated') || normalized.includes('gap')) {
    bgClass = 'bg-[#FFF0ED] text-[#E87967] border-[#FBD2CB]';
    label = 'Not demonstrated';
  } else if (normalized.includes('preparing') || normalized.includes('in progress')) {
    bgClass = 'bg-[#FFE58A] text-[#1A1714] border-[#D8D4FD]';
    label = status;
  }

  const paddingClass = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs sm:text-sm';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${bgClass} ${paddingClass} transition-colors select-none`}
    >
      <span>{label}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
  const norm = (priority || '').toLowerCase();
  let style = 'bg-[#FFF0ED] text-[#E87967] border-[#FBD2CB]';

  if (norm === 'high') {
    style = 'bg-[#FFF0ED] text-[#E87967] border-[#FBD2CB]';
  } else if (norm === 'medium') {
    style = 'bg-[#FFF5DF] text-[#C58A2B] border-[#FCE6BD]';
  } else {
    style = 'bg-[#FAF8F5] text-[#6B6259] border-[#EFEAE3]';
  }

  return (
    <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border ${style}`}>
      {priority} Priority
    </span>
  );
};
