import { Link } from 'react-router-dom';

export function Brand({ className, onClick }: { className: string; onClick?: () => void }) {
  return (
    <Link to="/projects" className={className} onClick={onClick}>
      <span className="tf-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4 7 2 2 4-4m3 3h7M4 16l2 2 4-4m3 3h7" />
        </svg>
      </span>
      <span className="tf-brand-title">TaskFlow</span>
    </Link>
  );
}
