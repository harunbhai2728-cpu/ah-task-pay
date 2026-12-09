import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, Wallet, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface BlockedActionModalProps {
  isOpen: boolean;
  title: string;
  message?: string;
  variant?: 'blocked' | 'warning';
  onClose: () => void;
}

export function BlockedActionModal({
  isOpen,
  title,
  message,
  variant = 'blocked',
  onClose,
}: BlockedActionModalProps) {
  const isWarning = variant === 'warning';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#02081B]/75 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="blocked-action-modal-title"
            className={cn(
              "bg-white dark:bg-[#0A1638] border rounded-[2rem] w-full max-w-sm p-6 sm:p-7 shadow-2xl text-center space-y-5 relative",
              isWarning
                ? "border-amber-200 dark:border-amber-900/60"
                : "border-rose-200 dark:border-rose-900/60"
            )}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close popup"
              className="absolute top-4 right-4 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div
              className={cn(
                "w-16 h-16 mx-auto rounded-full border flex items-center justify-center shadow-sm",
                isWarning
                  ? "bg-amber-100 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400"
                  : "bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400"
              )}
            >
              {isWarning ? <Wallet className="w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
            </div>

            <div className="space-y-1.5">
              <h3
                id="blocked-action-modal-title"
                className={cn(
                  "font-display text-xl sm:text-2xl font-black tracking-tight",
                  isWarning
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-rose-600 dark:text-rose-400"
                )}
              >
                {title}
              </h3>
              {message && (
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-relaxed">
                  {message}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3.5 px-6 bg-[#07266E] hover:bg-[#0B3D9E] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white rounded-2xl font-extrabold text-sm uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
            >
              OK
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
