import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export type BrandSelectOption = {
  value: string;
  label: string;
  triggerLabel?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

const MENU_ATTR = 'data-brand-select-menu';

function isBrandSelectMenu(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(`[${MENU_ATTR}]`));
}

export function BrandSelect({
  value,
  onChange,
  options,
  placeholder = 'Выберите',
  name,
  id,
  required,
  disabled,
  compact = false,
  className = '',
  testId,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly BrandSelectOption[];
  placeholder?: string;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  testId?: string;
  ariaLabel?: string;
}) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const listId = `${triggerId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [box, setBox] = useState({ top: 0, left: 0, width: 160, maxHeight: 240, up: false });

  const selected = options.find((item) => item.value === value && !item.disabled);
  const enabledIndexes = options.map((item, index) => (item.disabled ? -1 : index)).filter((index) => index >= 0);

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const up = spaceBelow < 168 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(280, Math.max(120, up ? spaceAbove : spaceBelow));
    const width = Math.max(rect.width, compact ? 228 : rect.width);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    setBox({
      top: up ? rect.top - gap : rect.bottom + gap,
      left,
      width,
      maxHeight,
      up,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const selectedIndex = options.findIndex((item) => item.value === value && !item.disabled);
    setActive(selectedIndex >= 0 ? selectedIndex : (enabledIndexes[0] ?? 0));
  }, [open, value, options]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onReposition = () => place();
    const menu = menuRef.current;
    const onWheel = (event: WheelEvent) => {
      if (!menu) return;
      event.stopPropagation();
      if (menu.scrollHeight <= menu.clientHeight) return;
      menu.scrollTop += event.deltaY;
      event.preventDefault();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    menu?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
      menu?.removeEventListener('wheel', onWheel);
    };
  }, [open]);

  const moveActive = (dir: 1 | -1) => {
    if (!enabledIndexes.length) return;
    const pos = enabledIndexes.indexOf(active);
    const next = enabledIndexes[(pos + dir + enabledIndexes.length) % enabledIndexes.length] ?? enabledIndexes[0]!;
    setActive(next);
  };

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (event.key === 'ArrowDown') moveActive(1);
      if (event.key === 'ArrowUp') moveActive(-1);
      if (event.key === 'Enter' || event.key === ' ') {
        const item = options[active];
        if (item && !item.disabled) choose(item.value);
      }
    }
  };

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (enabledIndexes[0] !== undefined) setActive(enabledIndexes[0]);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = enabledIndexes.at(-1);
      if (last !== undefined) setActive(last);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const item = options[active];
      if (item && !item.disabled) choose(item.value);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className={`brand-select${compact ? ' brand-select--compact' : ''}${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        type="button"
        id={triggerId}
        className="brand-select__trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        data-testid={testId}
        onClick={() => !disabled && setOpen((current) => !current)}
        onKeyDown={onTriggerKey}
      >
        <span className={`brand-select__value${selected ? '' : ' is-placeholder'}`}>
          {selected?.icon ? <span className="brand-select__icon">{selected.icon}</span> : null}
          {selected ? (selected.triggerLabel ?? selected.label) : placeholder}
        </span>
        <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={listId}
              className={`brand-select__menu${box.up ? ' is-up' : ''}`}
              role="listbox"
              tabIndex={-1}
              data-brand-select-menu=""
              aria-labelledby={triggerId}
              style={{
                top: box.up ? undefined : box.top,
                bottom: box.up ? window.innerHeight - box.top : undefined,
                left: box.left,
                width: box.width,
                maxHeight: box.maxHeight,
              }}
              onKeyDown={onMenuKey}
              onWheel={(event) => event.stopPropagation()}
              onTouchMove={(event) => event.stopPropagation()}
            >
              {options.map((item, index) => (
                <button
                  key={`${item.value}-${index}`}
                  type="button"
                  role="option"
                  id={`${listId}-${index}`}
                  className={`brand-select__option${item.value === value ? ' is-selected' : ''}${index === active ? ' is-active' : ''}`}
                  aria-selected={item.value === value}
                  disabled={item.disabled}
                  onMouseEnter={() => !item.disabled && setActive(index)}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (!item.disabled) choose(item.value);
                  }}
                >
                  <span className="brand-select__option-label">
                    {item.icon ? <span className="brand-select__icon">{item.icon}</span> : null}
                    {item.label}
                  </span>
                  {item.value === value ? <Check size={14} strokeWidth={2.4} aria-hidden="true" /> : null}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export { isBrandSelectMenu };
