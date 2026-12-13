import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { getInitialsFromName, isValidSafeAvatarSrc } from '../../utils/profileImage';

export type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<
  UserAvatarSize,
  { container: string; text: string; icon: string }
> = {
  xs: { container: 'h-5 w-5', text: 'text-[9px]', icon: 'h-3 w-3' },
  sm: { container: 'h-7 w-7', text: 'text-[11px]', icon: 'h-3.5 w-3.5' },
  md: { container: 'h-10 w-10', text: 'text-xs', icon: 'h-4 w-4' },
  lg: { container: 'h-16 w-16 sm:h-[72px] sm:w-[72px]', text: 'text-lg sm:text-xl', icon: 'h-7 w-7' },
  xl: { container: 'h-24 w-24', text: 'text-2xl', icon: 'h-9 w-9' },
};

export function UserAvatar({
  src,
  name,
  showInitials = true,
  size = 'md',
  className = '',
}: {
  src?: string | null;
  name?: string | null;
  /** When false (e.g. default unset Guest Profile), renders a clean user icon instead of "GC" */
  showInitials?: boolean;
  size?: UserAvatarSize;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const metrics = SIZE_CLASSES[size];
  const validSrc = !imgError && isValidSafeAvatarSrc(src) ? src : null;
  const initials = showInitials ? getInitialsFromName(name) : '';

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden select-none bg-gradient-to-br from-[#092B67] via-[#0B6878] to-[#0D9488] text-white font-bold shadow-[0_6px_16px_-6px_rgba(9,43,103,0.35)] ring-1 ring-[#D99B2B]/40 ${metrics.container} ${className}`}
    >
      {validSrc ? (
        <img
          src={validSrc}
          alt={name ? `${name} profile picture` : 'Profile picture'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : initials ? (
        <span className={`font-display tracking-wide leading-none ${metrics.text}`}>
          {initials}
        </span>
      ) : (
        <User className={metrics.icon} aria-hidden="true" />
      )}
    </span>
  );
}
