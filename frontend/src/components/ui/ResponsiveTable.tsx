import React from 'react';
import { cn } from '@/lib/utils';

export interface ResponsiveTableColumn<T> {
  key: keyof T | string;
  header: string;
  className?: string;
  render?: (value: any, row: T, index: number) => React.ReactNode;
  mobilePriority?: 'high' | 'medium' | 'low';
}

interface ResponsiveTableProps<T> {
  data: T[];
  columns: ResponsiveTableColumn<T>[];
  keyField: keyof T;
  onRowClick?: (row: T, index: number) => void;
  emptyMessage?: string;
  className?: string;
}

export function ResponsiveTable<T>({
  data,
  columns,
  keyField,
  onRowClick,
  emptyMessage = 'No data available',
  className,
}: ResponsiveTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className={cn('w-full bg-white dark:bg-[#111827] rounded-xl border border-surface-border dark:border-[#334155] shadow-sm p-8 text-center', className)}>
        <p className="text-sm text-[#64718A]">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Table View */}
      <div className="hidden lg:block w-full bg-white dark:bg-[#111827] rounded-xl border border-surface-border dark:border-[#334155] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50/90 dark:bg-[#1F2937] border-b border-slate-200 dark:border-[#334155] text-slate-600 dark:text-[#CBD5E1] uppercase text-[11px] font-bold tracking-wider">
              <tr>
                {columns.map((col) => (
                  <th key={String(col.key)} className={cn('px-4 py-3.5 font-bold', col.className)}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#334155] bg-white dark:bg-[#111827]">
              {data.map((row, index) => (
                <tr
                  key={String(row[keyField])}
                  onClick={() => onRowClick?.(row, index)}
                  className={cn(
                    'hover:bg-slate-50/70 dark:hover:bg-[#1F2937]/70 transition-colors cursor-pointer',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {columns.map((col) => (
                    <td key={String(col.key)} className={cn('px-4 py-3.5 text-slate-800 dark:text-[#F8FAFC]', col.className)}>
                      {col.render ? col.render(row[col.key as keyof T], row, index) : String(row[col.key as keyof T] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-3">
        {data.map((row, index) => (
          <div
            key={String(row[keyField])}
            onClick={() => onRowClick?.(row, index)}
            className={cn(
              'bg-white dark:bg-[#111827] rounded-xl border border-surface-border dark:border-[#334155] shadow-sm p-4',
              onRowClick && 'cursor-pointer hover:shadow-md transition-shadow'
            )}
          >
            <div className="space-y-3">
              {columns.map((col) => {
                const showOnMobile = col.mobilePriority !== 'low';
                if (!showOnMobile) return null;

                return (
                  <div key={String(col.key)} className="flex justify-between items-start gap-3">
                    <span className="text-xs font-medium text-[#64718A] dark:text-[#94A3B8] shrink-0 min-w-[100px]">
                      {col.header}
                    </span>
                    <div className={cn('text-xs text-slate-800 dark:text-[#F8FAFC] text-right flex-1', col.className)}>
                      {col.render ? col.render(row[col.key as keyof T], row, index) : String(row[col.key as keyof T] ?? '')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
