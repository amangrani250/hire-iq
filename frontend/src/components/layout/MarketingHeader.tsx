import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, LogIn, Menu, ShieldCheck, X } from 'lucide-react';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import Button from '../ui/Button';

const NAV_ITEMS: Array<{ label: string; href?: string; to?: string; badge?: string }> = [
  { label: 'Product', href: '#product' },
  { label: 'Features', href: '#features' },
  { label: 'Code Lab', href: '#code-lab' },
  { label: 'HERA', to: '/hera', badge: 'New' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#about' },
];

export default function MarketingHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const loginRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loginOpen) return undefined;

    const onPointerDown = (event: MouseEvent) => {
      if (!loginRef.current?.contains(event.target as Node)) setLoginOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLoginOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [loginOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#060a16]/85 backdrop-blur-xl no-print">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-8">
          <Logo inverted />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {item.label}
                  {item.badge && (
                    <span className="rounded-full border border-violet-400/25 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.08em] text-violet-200">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href || '#'}
                  className="rounded-lg px-3 py-2 text-[13px] font-medium text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {item.label}
                </a>
              )
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle tone="invert" />

          <div ref={loginRef} className="relative">
            <button
              type="button"
              className="btn btn-ghost btn-sm h-9 gap-1.5 rounded-md px-2 text-white/70 hover:bg-white/10 hover:text-white sm:px-3"
              aria-haspopup="menu"
              aria-expanded={loginOpen}
              aria-label="Log in"
              onClick={() => setLoginOpen((value) => !value)}
            >
              <LogIn size={15} className="sm:hidden" />
              <span className="hidden text-[13px] font-medium sm:inline">Log in</span>
              <ChevronDown
                size={12}
                className={`hidden text-white/40 transition-transform sm:block ${
                  loginOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {loginOpen && (
              <div
                className="menu absolute right-0 top-full z-50 mt-2 w-[290px] p-0"
                role="menu"
                aria-label="Sign in"
              >
                <div className="px-4 pb-3.5 pt-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ShieldCheck size={15} />
                  </span>
                  <p className="mt-2.5 text-[13px] font-semibold text-foreground">
                    HireIQ is account-free
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    Your sessions and saved resumes live in this browser. Pick up right where you
                    left off.
                  </p>
                </div>
                <div className="border-t border-border p-1.5">
                  <Link
                    to="/saved"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => setLoginOpen(false)}
                  >
                    View saved resumes
                    <ArrowRight size={13} className="ml-auto" />
                  </Link>
                  <Link
                    to="/upload"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => setLoginOpen(false)}
                  >
                    Start a new session
                    <ArrowRight size={13} className="ml-auto" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Button
            as={Link}
            to="/upload"
            size="sm"
            className="hidden sm:inline-flex"
          >
            Get Started
            <ArrowRight size={14} />
          </Button>

          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm text-white/75 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="marketing-mobile-nav"
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="marketing-mobile-nav"
          className="border-t border-white/[0.07] bg-[#070b18] px-4 pb-5 pt-3 lg:hidden"
        >
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV_ITEMS.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    {item.label}
                    {item.badge && (
                      <span className="rounded-full border border-violet-400/25 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.08em] text-violet-200">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <ArrowRight size={14} className="text-white/30" />
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href || '#'}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {item.label}
                  <ArrowRight size={14} className="text-white/30" />
                </a>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setLoginOpen(true);
              }}
              className="flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Log in
              <LogIn size={14} className="text-white/30" />
            </button>
          </nav>

          <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
            <p className="text-[12px] font-medium text-white">No passwords, no sign-up</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/45">
              Sessions and saved resumes stay in this browser.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                to="/saved"
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-center text-[11.5px] font-medium text-white/75"
              >
                Saved resumes
              </Link>
              <Link
                to="/upload"
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-center text-[11.5px] font-medium text-white/75"
              >
                Start a session
              </Link>
            </div>
          </div>

          <Link to="/upload" className="btn btn-primary mt-3 w-full">
            Get Started Free
            <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </header>
  );
}
