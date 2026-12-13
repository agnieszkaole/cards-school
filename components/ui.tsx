"use client";

import { useEffect, useEffectEvent, useId, type ReactNode } from "react";
import type { Action } from "@/lib/ranges";

export const ACTION_STYLE: Record<Action, string> = {
  raise: "bg-raise text-white",
  call: "bg-call text-white",
  allin: "bg-allin text-[#1c1503]",
  fold: "bg-fold text-muted",
};

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6 max-w-3xl">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </header>
  );
}

interface ChoiceProps<T extends string | number> {
  legend: string;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}

/** Grupa przycisków wyboru oparta na natywnych polach radio (strzałki działają od razu). */
export function Choice<T extends string | number>({ legend, options, value, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label key={option.value} className={option.disabled ? "cursor-not-allowed opacity-40" : ""}>
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            <span className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-line bg-panel-2 px-3 text-sm font-semibold transition-colors peer-checked:border-brass peer-checked:bg-brass peer-checked:text-[#1c1503] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brass">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Skróty klawiszowe. Klucze to małe litery lub "space".
 * Nie działają podczas pisania, a spacja na przycisku lub linku zachowuje się natywnie.
 */
export function useHotkeys(handlers: Record<string, (() => void) | undefined>) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const target = event.target as HTMLElement;
    if (target.matches("select, textarea, input:not([type=radio]):not([type=checkbox])")) return;
    const key = event.key === " " ? "space" : event.key.toLowerCase();
    if (key === "space" && target.closest("button, a, summary, input")) return;
    const handler = handlers[key];
    if (!handler) return;
    event.preventDefault();
    handler();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    addEventListener("keydown", listener);
    return () => removeEventListener("keydown", listener);
  }, []);
}

/** Pole liczbowe, które toleruje przecinek i puste wpisy. */
export const toNumber = (text: string): number => {
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : 0;
};

export function NumberField({
  label, value, onChange, suffix,
}: { label: string; value: string; onChange: (value: string) => void; suffix?: string }) {
  return (
    <label className="block text-sm font-semibold text-muted">
      {label}
      <span className="mt-1 flex items-center gap-2">
        <input
          inputMode="decimal"
          className="w-full min-w-0 text-base font-normal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix}
      </span>
    </label>
  );
}
