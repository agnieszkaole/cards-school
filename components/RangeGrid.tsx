"use client";

import { memo, type FocusEvent, type KeyboardEvent, type MouseEvent } from "react";
import { HAND_GRID } from "@/lib/cards";
import { num } from "@/lib/format";
import type { Action, RangeResult } from "@/lib/ranges";
import { ACTION_STYLE } from "./ui";

const DEFAULT_NAMES: Record<Action, string> = { raise: "Raise", call: "Call", allin: "All-in", fold: "Fold" };

interface CellProps {
  hand: string;
  action: Action;
  label?: string;
  selected: boolean;
  compact: boolean;
}

const Cell = memo(function Cell({ hand, action, label, selected, compact }: CellProps) {
  const className = `flex aspect-square items-center justify-center rounded-[3px] leading-none font-semibold ${ACTION_STYLE[action]} ${
    compact ? "text-[7px] sm:text-[9px]" : "text-[9px] sm:text-xs lg:text-sm"
  } ${selected ? "z-10 ring-2 ring-white" : ""}`;
  if (!label) return <span className={className}>{hand}</span>;
  return (
    <button type="button" data-hand={hand} tabIndex={selected ? 0 : -1} aria-pressed={selected} aria-label={label} className={className}>
      {hand}
    </button>
  );
});

interface RangeGridProps {
  range: RangeResult;
  names?: Record<Action, string>;
  selected?: string | null;
  /** Gdy podane, komórki stają się przyciskami (strzałki przesuwają wybór). */
  onSelect?: (hand: string) => void;
  compact?: boolean;
  label: string;
}

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

export const RangeGrid = memo(function RangeGrid({
  range, names = DEFAULT_NAMES, selected = null, onSelect, compact = false, label,
}: RangeGridProps) {
  const handOf = (event: MouseEvent | FocusEvent | KeyboardEvent) =>
    (event.target as HTMLElement).closest<HTMLElement>("[data-hand]")?.dataset.hand;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = MOVES[event.key];
    const hand = handOf(event);
    if (!move || !hand) return;
    event.preventDefault();
    const row = HAND_GRID.findIndex((hands) => hands.includes(hand));
    const col = HAND_GRID[row].indexOf(hand);
    const next = HAND_GRID[row + move[0]]?.[col + move[1]];
    if (next) event.currentTarget.querySelector<HTMLElement>(`[data-hand="${next}"]`)?.focus();
  };
  const select = (event: MouseEvent | FocusEvent) => {
    const hand = handOf(event);
    if (hand && hand !== selected) onSelect?.(hand);
  };

  return (
    <div
      role={onSelect ? "group" : "img"}
      aria-label={label}
      className="relative grid grid-cols-13 gap-0.5"
      {...(onSelect && { onClick: select, onFocus: select, onKeyDown })}
    >
      {HAND_GRID.flat().map((hand) => (
        <Cell
          key={hand}
          hand={hand}
          action={range.actions[hand]}
          label={onSelect && `${hand}: ${names[range.actions[hand]]}`}
          selected={hand === selected}
          compact={compact}
        />
      ))}
    </div>
  );
});

export function RangeLegend({ range, names = DEFAULT_NAMES }: Pick<RangeGridProps, "range" | "names">) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
      {[...range.available].reverse().map((action) => (
        <li key={action} className="flex items-center gap-2">
          <span aria-hidden className={`size-4 rounded-[3px] border border-line ${ACTION_STYLE[action]}`} />
          {names[action]} <strong className="tabular-nums">{num(range.percent[action])}%</strong>
        </li>
      ))}
    </ul>
  );
}
