import React from 'react';
import { AlertCircle, BookOpen, RefreshCw } from 'lucide-react';

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0D261E] dark:text-[#ECF3EF] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-sm text-[#4F635B] dark:text-[#9CB3A8]">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SurfaceCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#0F2019] border border-[#E4E8E3] dark:border-[#1D352B] ${className}`}
    >
      {children}
    </div>
  );
}

export function LoadingState({ message = 'Loading verified content...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="h-10 w-10 rounded-full border-2 border-[#0D4A38]/20 border-t-[#0D4A38] dark:border-emerald-400/20 dark:border-t-emerald-400 animate-spin" />
      <p className="mt-4 text-sm font-medium text-[#4F635B] dark:text-[#9CB3A8]">
        {message}
      </p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <SurfaceCard className="p-6 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
        Unable to complete request
      </h3>
      <p className="mt-1 text-sm text-[#4F635B] dark:text-[#9CB3A8] max-w-md mx-auto">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D4A38] px-4 py-2 text-sm font-medium text-white hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Try again</span>
        </button>
      )}
    </SurfaceCard>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <SurfaceCard className="p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300">
        <BookOpen className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
        {title}
      </h3>
      <p className="mt-1 text-sm text-[#4F635B] dark:text-[#9CB3A8] max-w-sm mx-auto">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </SurfaceCard>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0D4A38] via-[#0B3B2D] to-[#06241B] text-white/90 islamic-lattice ${className}`}
      >
        <span className="font-display text-lg font-medium tracking-tight px-4 text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
