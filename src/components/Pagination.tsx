import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  variant?: 'card' | 'embedded';
  scrollToTop?: boolean;
  scrollTargetRef?: React.RefObject<HTMLElement | null>;
  disabled?: boolean;
  className?: string;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = 20,
  onPageChange,
  itemLabel = 'results',
  variant = 'card',
  scrollToTop = true,
  scrollTargetRef,
  disabled = false,
  className,
}: PaginationProps) {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const handleSelectPage = (page: number) => {
    if (disabled || page < 1 || page > totalPages || page === safePage) return;
    onPageChange(page);

    if (scrollTargetRef?.current) {
      scrollTargetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const allPageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'flex flex-col gap-[1.1rem] transition-colors',
        variant === 'card'
          ? 'bg-white dark:bg-[#0A1638] border border-[#CFE0FB] dark:border-[#1E3B8A]/70 rounded-[1.8rem] p-[1.3rem] sm:p-[1.6rem] shadow-md shadow-blue-950/[0.05] dark:shadow-black/20'
          : 'px-[1.4rem] sm:px-[2rem] py-[1.4rem] border-t border-[#CFE0FB] dark:border-[#1E3B8A]/65 bg-[#F2F6FE] dark:bg-[#06102B]/90',
        className
      )}
    >
      {/* Top Status Readout */}
      <div className="flex flex-wrap items-center justify-between gap-[0.8rem]">
        <div className="text-[1.2rem] sm:text-[1.25rem] font-bold text-slate-600 dark:text-blue-200/80 tabular-nums">
          Showing <span className="font-black text-[#071845] dark:text-white">{startItem}</span>–
          <span className="font-black text-[#071845] dark:text-white">{endItem}</span> of{' '}
          <span className="font-black text-[#071845] dark:text-white">{totalItems}</span> {itemLabel}
        </div>

        <div className="text-[1.15rem] sm:text-[1.2rem] font-extrabold uppercase tracking-wider text-[#07266E] dark:text-[#FB923C] bg-[#EFF4FC] dark:bg-[#0E2052] px-[1rem] py-[0.35rem] rounded-xl border border-[#C7DAFA] dark:border-[#244599]/80 tabular-nums">
          Page {safePage} / {totalPages}
        </div>
      </div>

      {/* Main Page Controls */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-[1rem]">
        <button
          type="button"
          onClick={() => handleSelectPage(safePage - 1)}
          disabled={disabled || safePage === 1}
          aria-label="Previous page"
          className="order-2 sm:order-1 flex-1 sm:flex-none justify-center h-[3.5rem] sm:h-[3.8rem] px-[1.2rem] sm:px-[1.5rem] bg-[#07266E] hover:bg-[#0B3D9E] dark:bg-[#10296B] dark:hover:bg-[#193A91] text-white border border-[#0B3D9E] dark:border-[#2B53B8] font-extrabold text-[1.2rem] sm:text-[1.25rem] uppercase tracking-wider rounded-xl shadow-sm shadow-blue-950/15 disabled:bg-slate-200 disabled:text-slate-400 disabled:border-slate-200 disabled:shadow-none dark:disabled:bg-slate-800/70 dark:disabled:text-slate-500 dark:disabled:border-slate-700/60 disabled:pointer-events-none transition-all duration-150 flex items-center gap-[0.5rem] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-[1.5rem] h-[1.5rem] shrink-0" />
          <span>Prev</span>
        </button>

        {/* All Page Numbers — Visible on Both Mobile and Desktop */}
        <div className="order-1 sm:order-2 basis-full sm:basis-auto sm:flex-1 flex flex-wrap items-center justify-center gap-[0.6rem] sm:gap-[0.75rem]">
          {allPageNumbers.map((pageNum) => {
            const isActive = pageNum === safePage;
            return (
              <button
                key={pageNum}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectPage(pageNum)}
                aria-label={`Page ${pageNum}`}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'min-w-[3.5rem] h-[3.5rem] sm:min-w-[3.8rem] sm:h-[3.8rem] px-[0.8rem] rounded-xl font-black text-[1.4rem] sm:text-[1.45rem] tabular-nums transition-all duration-150 flex items-center justify-center cursor-pointer select-none',
                  isActive
                    ? 'bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white border-2 border-[#FDBA74] shadow-md shadow-orange-500/30 ring-2 ring-orange-500/20 scale-[1.04] z-10'
                    : 'bg-[#EFF4FC] dark:bg-[#0D1E4D] text-[#07266E] dark:text-blue-100 border border-[#BDD3FA] dark:border-[#25469B] shadow-xs hover:bg-[#07266E] hover:text-white hover:border-[#07266E] dark:hover:bg-[#F97316]/25 dark:hover:border-[#FB923C] dark:hover:text-white hover:-translate-y-0.5'
                )}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleSelectPage(safePage + 1)}
          disabled={disabled || safePage >= totalPages}
          aria-label="Next page"
          className="order-3 sm:order-3 flex-1 sm:flex-none justify-center h-[3.5rem] sm:h-[3.8rem] px-[1.2rem] sm:px-[1.5rem] bg-[#07266E] hover:bg-[#0B3D9E] dark:bg-[#10296B] dark:hover:bg-[#193A91] text-white border border-[#0B3D9E] dark:border-[#2B53B8] font-extrabold text-[1.2rem] sm:text-[1.25rem] uppercase tracking-wider rounded-xl shadow-sm shadow-blue-950/15 disabled:bg-slate-200 disabled:text-slate-400 disabled:border-slate-200 disabled:shadow-none dark:disabled:bg-slate-800/70 dark:disabled:text-slate-500 dark:disabled:border-slate-700/60 disabled:pointer-events-none transition-all duration-150 flex items-center gap-[0.5rem] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Next</span>
          <ChevronRight className="w-[1.5rem] h-[1.5rem] shrink-0" />
        </button>
      </div>
    </nav>
  );
}
