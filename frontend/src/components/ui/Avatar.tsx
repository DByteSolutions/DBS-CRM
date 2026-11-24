import React from 'react';
import { cn } from '@/lib/utils';

export interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  imageUrl?: string;
  className?: string;
}

export function Avatar({
  name,
  size = 'md',
  imageUrl,
  className,
}: AvatarProps) {
  const sizeStyles = {
    sm: 'w-7 h-7 text-[10px]',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
  }[size];

  const initials = name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={cn('rounded-full object-cover flex-shrink-0 border border-slate-200', sizeStyles, className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white font-bold flex items-center justify-center flex-shrink-0 shadow-sm select-none',
        sizeStyles,
        className
      )}
      title={name}
    >
      {initials}
    </div>
  );
}
