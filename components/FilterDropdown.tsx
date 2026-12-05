"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface FilterDropdownOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  ariaLabel: string;
  value: string;
  options: FilterDropdownOption[];
  onChange: (value: string) => void;
  minWidthClassName?: string;
}

/**
 * Custom warm-themed dropdown control replacing native <select> popups.
 */
export default function FilterDropdown({
  ariaLabel,
  value,
  options,
  onChange,
  minWidthClassName = "min-w-[140px]",
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  return (
    <div ref={containerRef} className={`relative ${minWidthClassName}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full inline-flex items-center justify-between gap-2.5 rounded-lg border px-3.5 py-2 text-sm transition cursor-pointer ${
          open
            ? "border-brownie bg-white text-espresso ring-2 ring-caramel/30"
            : "border-stone-200 bg-[#FAF9F6] text-espresso hover:border-brownie/50 hover:bg-white"
        } focus:outline-none focus:border-brownie focus:bg-white focus:ring-2 focus:ring-caramel/30`}
      >
        <span className="truncate font-medium">
          {selectedOption?.label ?? ""}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-coffee shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 mt-1.5 w-full min-w-[160px] z-30 rounded-xl border border-stone-200 bg-white py-1 shadow-lg focus:outline-none"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-amber-50/90 font-semibold text-mahogany"
                      : "text-espresso hover:bg-stone-100 hover:text-mahogany"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check
                      className="w-3.5 h-3.5 text-brownie shrink-0"
                      strokeWidth={2.25}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
