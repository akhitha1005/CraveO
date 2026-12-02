interface CraveOLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

export function CraveOLogo({ variant = 'light', size = 'md' }: CraveOLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#17243A]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#F47738" />
        <path
          d="M32 13C34.2 17.5 36.8 19.8 36.8 23.2C36.8 25.9 34.7 28 32 28C29.3 28 27.2 25.9 27.2 23.2C27.2 19.8 29.8 17.5 32 13Z"
          fill="#FFF9F3"
        />
        <path
          d="M16 40C16 31.1634 23.1634 24 32 24C40.8366 24 48 31.1634 48 40H16Z"
          fill="#17243A"
        />
        <path
          d="M22.5 38.5C23.5 33.8 27.3 30.2 32 29.6"
          stroke="#FFE7D5"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x="12" y="42.5" width="40" height="5.5" rx="2.75" fill="#FFF9F3" />
      </svg>
      <span className={`${textSize} font-bold tracking-tight font-display ${textColor}`}>
        Crave<span className="text-[#F47738]">O</span>
      </span>
    </span>
  );
}
