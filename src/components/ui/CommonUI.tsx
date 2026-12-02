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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#071A1E] dark:text-[#E6F7F8] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-sm text-[#436468] dark:text-[#8FB4B8]">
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
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={`noor-card ${interactive ? 'noor-card-interactive' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function LoadingState({ message = 'Initializing sanctuary modules...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="relative h-11 w-11">
        <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-500 dark:border-cyan-400/20 dark:border-t-cyan-400 animate-spin" />
        <div className="absolute inset-2 rounded-full border-2 border-emerald-500/20 border-b-emerald-500 dark:border-emerald-400/20 dark:border-b-emerald-400 animate-spin" style={{ animationDirection: 'reverse' }} />
      </div>
      <p className="mt-4 text-sm font-medium text-[#436468] dark:text-[#8FB4B8]">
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
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
        Unable to complete request
      </h3>
      <p className="mt-1 text-sm text-[#436468] dark:text-[#8FB4B8] max-w-md mx-auto">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="noor-btn-3d mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-white cursor-pointer"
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
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 text-teal-700 dark:text-cyan-300">
        <BookOpen className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
        {title}
      </h3>
      <p className="mt-1 text-sm text-[#436468] dark:text-[#8FB4B8] max-w-sm mx-auto">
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
        className={`flex items-center justify-center bg-gradient-to-br from-[#062830] via-[#041A21] to-[#040B0E] text-cyan-100 islamic-lattice ${className}`}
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
