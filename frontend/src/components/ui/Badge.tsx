import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple';
  size?: 'sm' | 'md';
}

export function Badge({
  className,
  variant = 'default',
  size = 'md',
  children,
  ...props
}: BadgeProps) {
  const variantStyles = {
    default: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#1F2937] dark:text-[#CBD5E1] dark:border-[#334155]',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:border-[#10B981]/30',
    warning: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24] dark:border-[#F59E0B]/30',
    danger: 'bg-red-50 text-red-700 border-red-200 dark:bg-[#EF4444]/15 dark:text-[#F87171] dark:border-[#EF4444]/30',
    info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#06B6D4]/15 dark:text-[#22D3EE] dark:border-[#06B6D4]/30',
    purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-[#6366F1]/15 dark:text-[#A5B4FC] dark:border-[#6366F1]/30',
  }[variant];

  const sizeStyles = {
    sm: 'px-1.5 py-0.5 text-[10px] font-semibold',
    md: 'px-2.5 py-0.5 text-xs font-semibold',
  }[size];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border leading-tight tracking-wide uppercase',
        variantStyles,
        sizeStyles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
