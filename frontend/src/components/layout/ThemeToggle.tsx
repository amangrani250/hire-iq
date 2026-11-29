import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../lib/cn';
import type { ThemeMode } from '../../types';

const OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export default function ThemeToggle({
  className,
  tone = 'default',
}: {
  className?: string;
  tone?: 'default' | 'invert';
}) {
  const { mode, setMode, theme } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const ActiveIcon = theme === 'dark' ? Moon : Sun;
  const inverted = tone === 'invert';

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        type="button"
        className={cn(
          'btn btn-ghost btn-sm h-9 gap-1 rounded-md px-2.5',
          inverted && 'text-white/70 hover:bg-white/10 hover:text-white'
        )}
        aria-label={`Theme: ${theme}. Change theme`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ActiveIcon size={15} />
        <ChevronDown
          size={12}
          className={inverted ? 'text-white/40' : 'text-muted-foreground/70'}
        />
      </button>

      {open && (
        <div className="menu absolute right-0 top-full z-50 mt-2 w-40" role="menu" aria-label="Colour theme">
          {OPTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={mode === value}
              className={cn('menu-item', mode === value && 'menu-item-active')}
              onClick={() => {
                setMode(value);
                setOpen(false);
              }}
            >
              <Icon size={14} />
              <span className="flex-1">{label}</span>
              {mode === value && <Check size={13} className="text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
