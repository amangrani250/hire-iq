import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { NAV_GROUPS } from './nav-config';
import type { NavGroup } from './nav-config';

/** On-page anchors that only exist on the marketing home page. */
const ANCHORS: NavGroup[] = [{ label: 'About', to: '#about' }];

const linkClass =
  'rounded-lg px-3 py-2 text-[13px] font-medium text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white';

const mobileLinkClass =
  'flex items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white';

const mobileSubLinkClass =
  'flex items-center justify-between rounded-lg py-2 pl-6 pr-3 text-[13px] font-medium text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white';

export default function MarketingHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#060a16]/85 backdrop-blur-xl no-print">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-8">
          <Logo inverted />
          <nav ref={navRef} className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {NAV_GROUPS.map((group) => {
              if (group.to) {
                return (
                  <Link key={group.label} to={group.to} className={linkClass}>
                    {group.label}
                  </Link>
                );
              }

              const isOpen = openMenu === group.label;
              const panelId = `marketing-nav-${group.label.toLowerCase().replace(/\s+/g, '-')}`;

              return (
                <div
                  key={group.label}
                  className="relative"
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setOpenMenu(group.label);
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === 'mouse') {
                      setOpenMenu((current) => (current === group.label ? null : current));
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`${linkClass} inline-flex items-center gap-1.5`}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onPointerDown={(event) => {
                      lastPointerTypeRef.current = event.pointerType;
                    }}
                    onClick={() => {
                      if (lastPointerTypeRef.current === 'mouse') {
                        setOpenMenu(group.label);
                      } else {
                        setOpenMenu(isOpen ? null : group.label);
                      }
                    }}
                  >
                    {group.label}
                    <ChevronDown
                      size={12}
                      className={`text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 top-full z-50 pt-2">
                      <div
                        id={panelId}
                        role="menu"
                        aria-label={group.label}
                        className="menu w-56"
                      >
                        {group.items?.map((item) => (
                          <Link
                            key={item.to}
                            to={item.to}
                            role="menuitem"
                            className="menu-item"
                            onClick={() => setOpenMenu(null)}
                          >
                            {item.label}
                            <ArrowRight size={13} className="ml-auto" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {ANCHORS.map((anchor) => (
              <a key={anchor.label} href={anchor.to} className={linkClass}>
                {anchor.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle tone="invert" />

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
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/[0.07] bg-[#070b18] px-4 pb-5 pt-3 lg:hidden"
        >
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV_GROUPS.map((group) =>
              group.to ? (
                <Link
                  key={group.label}
                  to={group.to}
                  onClick={() => setMenuOpen(false)}
                  className={mobileLinkClass}
                >
                  {group.label}
                  <ArrowRight size={14} className="text-white/30" />
                </Link>
              ) : (
                <div key={group.label} className="py-1">
                  <p className="px-3 pb-1 font-mono text-[9px] uppercase tracking-[0.12em] text-white/30">
                    {group.label}
                  </p>
                  {group.items?.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className={mobileSubLinkClass}
                    >
                      {item.label}
                      <ArrowRight size={13} className="text-white/25" />
                    </Link>
                  ))}
                </div>
              )
            )}

            {ANCHORS.map((anchor) => (
              <a
                key={anchor.label}
                href={anchor.to}
                onClick={() => setMenuOpen(false)}
                className={mobileLinkClass}
              >
                {anchor.label}
                <ArrowRight size={14} className="text-white/30" />
              </a>
            ))}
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
        </div>
      )}
    </header>
  );
}
