import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const variantStyles = {
      primary:
        'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 dark:bg-none dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white shadow-sm shadow-indigo-900/20 active:scale-[0.98]',
      secondary:
        'bg-slate-100 hover:bg-slate-200 text-slate-800 active:bg-slate-300 dark:bg-[#1F2937] dark:hover:bg-[#334155] dark:text-[#F8FAFC] dark:border dark:border-[#334155]',
      outline:
        'border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 dark:border-[#334155] dark:bg-[#111827] dark:hover:bg-[#1F2937] dark:text-[#F8FAFC]',
      ghost:
        'bg-transparent hover:bg-slate-100 text-slate-700 active:bg-slate-200 dark:hover:bg-[#1F2937] dark:text-[#CBD5E1]',
      danger:
        'bg-red-600 hover:bg-red-700 dark:bg-[#EF4444] dark:hover:bg-[#DC2626] text-white shadow-sm shadow-red-900/20 active:scale-[0.98]',
    }[variant];

    const sizeStyles = {
      sm: 'px-2.5 py-1.5 text-xs rounded-md gap-1.5 font-medium',
      md: 'px-3.5 py-2 text-xs sm:text-sm rounded-lg gap-2 font-semibold',
      lg: 'px-5 py-2.5 text-sm sm:text-base rounded-xl gap-2.5 font-semibold',
    }[size];

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-[#081220] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100',
          variantStyles,
          sizeStyles,
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current" />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
