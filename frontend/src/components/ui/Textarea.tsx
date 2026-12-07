import React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, disabled, rows = 3, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        disabled={disabled}
        className={cn(
          'w-full p-3 text-xs sm:text-sm bg-white dark:bg-[#1F2937] border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 dark:focus:ring-offset-[#081220] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] disabled:bg-slate-50 dark:disabled:bg-[#111827] disabled:text-slate-400 dark:disabled:text-[#64748B] disabled:cursor-not-allowed resize-y',
          error
            ? 'border-red-400 focus:border-red-500 focus:ring-red-400/30 dark:border-[#EF4444]'
            : 'border-slate-300 dark:border-[#334155] focus:border-indigo-600 focus:ring-indigo-500/20 dark:focus:border-[#6366F1] dark:focus:ring-[#6366F1]/25',
          className
        )}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
