import { Link } from "react-router-dom";

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#7C3AED" />
      <path d="M10 9h6a7 7 0 0 1 0 14h-6z" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="2.2" fill="#fff" />
    </svg>
  );
}

export default function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="DROPZONE home">
      <LogoMark />
      <span className="text-[15px] font-bold tracking-[0.12em]">DROPZONE</span>
    </Link>
  );
}
