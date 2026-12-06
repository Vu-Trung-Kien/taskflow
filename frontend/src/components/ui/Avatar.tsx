interface AvatarProps {
  name?: string | null;
  email?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function Avatar({ name, email, size = 'md', className = '' }: AvatarProps) {
  const label = name || email || 'User';
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const initial = words.length > 1
    ? `${words[0][0]}${words.at(-1)?.[0] ?? ''}`.toUpperCase()
    : label.trim().slice(0, 2).toUpperCase();

  return (
    <div
      className={`tf-avatar tf-avatar-${size} ${className}`}
      title={label}
      aria-label={label}
    >
      <span className="tf-avatar-initial">{initial}</span>
    </div>
  );
}
