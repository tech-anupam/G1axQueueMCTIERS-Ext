'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

interface SelectDropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (next: T) => void;
  ariaLabel: string;
  variant?: 'default' | 'lavender';
}

export function SelectDropdown<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'default',
}: SelectDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const active = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="dropdown-root" ref={rootRef}>
      <button
        type="button"
        className={`dropdown-trigger ${variant === 'lavender' ? 'lavender' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="dropdown-trigger-left">
          {active?.icon && <span className="dropdown-trigger-icon">{active.icon}</span>}
          <span className="dropdown-trigger-text">
            <span className="dropdown-trigger-label">{active?.label}</span>
            {active?.description && (
              <span className="dropdown-trigger-desc">{active.description}</span>
            )}
          </span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2.1}
          className={`dropdown-chevron ${open ? 'open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="dropdown-popover" role="listbox" id={listId} aria-label={ariaLabel}>
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`popover-option ${selected ? 'active' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span className="popover-option-left">
                  {opt.icon && <span className="dropdown-opt-icon">{opt.icon}</span>}
                  <span className="popover-option-text">
                    <span className="popover-option-title">{opt.label}</span>
                    {opt.description && (
                      <span className="popover-option-sub">{opt.description}</span>
                    )}
                  </span>
                </span>
                {selected && (
                  <span className="check-circle" aria-hidden="true">
                    <Check size={12} strokeWidth={2.8} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
