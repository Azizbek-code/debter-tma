const AVATAR_COLORS = [
  '#4A90E2',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#EF4444',
];

export interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'auto' | 'primary';
  className?: string;
}

const sizeClasses = {
  sm: 'w-8 h-8 text-[12px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-12 h-12 text-[15px]',
  xl: 'w-16 h-16 text-2xl',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.charAt(0).toUpperCase();
}

function Avatar({ name, size = 'md', tone = 'auto', className = '' }: AvatarProps) {
  const backgroundColor =
    tone === 'primary'
      ? 'var(--color-primary)'
      : AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 select-none ${sizeClasses[size]} ${className}`}
      style={{ backgroundColor }}
    >
      {getInitials(name)}
    </span>
  );
}

export default Avatar;
