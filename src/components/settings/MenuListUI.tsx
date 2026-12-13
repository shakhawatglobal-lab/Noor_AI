import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';

export function MenuCategoryGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="px-1.5 text-xs font-semibold tracking-wide text-[#5C728A] dark:text-[#8FB0D4]">
        {title}
      </h3>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export function MenuListRow({
  icon,
  label,
  subtitle,
  valueHint,
  badgeCount,
  onClick,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  valueHint?: string;
  badgeCount?: number;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="group w-full min-h-[56px] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 text-start transition-all duration-150 cursor-pointer bg-[#F1F3F6] hover:bg-[#E7ECF2] active:scale-[0.996] border border-[#E5E9F0] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] dark:border-sky-400/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <span className="h-9 w-9 rounded-xl bg-white dark:bg-[#09152B] border border-[#E2E7EF] dark:border-sky-400/20 text-[#092B67] dark:text-cyan-300 flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(9,43,103,0.05)]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium leading-snug text-[#0C1E38] dark:text-[#F0F7FF] truncate">
            {label}
          </p>
          {subtitle && (
            <p className="text-xs leading-snug text-[#5C7896] dark:text-[#8FB0D4] truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {typeof badgeCount === 'number' && badgeCount > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white tabular-nums">
            {badgeCount}
          </span>
        )}
        {valueHint && (
          <span className="text-xs font-medium text-[#5C7896] dark:text-[#98B4D4] truncate max-w-[125px] sm:max-w-[220px]">
            {valueHint}
          </span>
        )}
        <ChevronRight className="h-4 w-4 text-[#6B829B] dark:text-[#86A4C4] transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5 shrink-0" />
      </div>
    </button>
  );
}

export function DetailSubpageHeader({
  title,
  subtitle,
  backLabel,
  onBack,
  testId,
}: {
  title: string;
  subtitle?: string;
  backLabel: string;
  onBack: () => void;
  testId?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E9F0] dark:border-sky-400/18">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          data-testid={testId ?? 'subpage-back-btn'}
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E2E7EF] dark:border-sky-400/20 text-[#092B67] dark:text-[#F0F7FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180 shrink-0" />
          <span>{backLabel}</span>
        </button>

        <div className="min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#092B67] dark:text-[#F0F7FF] truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4] truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
