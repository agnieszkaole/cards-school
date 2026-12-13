import { num } from "@/lib/format";
import type { SeatView } from "@/lib/preflopTrainer";

const STATUS_TEXT: Record<SeatView["status"], string> = {
  hero: "Ty", raised: "podbija", called: "sprawdza", folded: "fold", waiting: "czeka",
};

/** Stół z lotu ptaka: my na dole, kolejni gracze zgodnie z ruchem wskazówek zegara. */
export function PokerTable({ seats, pot, shove }: { seats: SeatView[]; pot: number; shove: boolean }) {
  const heroIndex = seats.findIndex((seat) => seat.status === "hero");
  const dealer = seats.some((seat) => seat.position === "BTN") ? "BTN" : "SB";

  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-2xl sm:aspect-[2/1]">
      <div className="felt absolute inset-x-[7%] inset-y-[11%] rounded-[50%]" />
      <p className="absolute top-1/2 left-1/2 -translate-1/2 text-center text-sm text-ink/80">
        Pula
        <strong className="block font-display text-xl text-ink tabular-nums">{num(pot)} BB</strong>
      </p>
      <ul aria-label="Gracze przy stole">
        {seats.map((seat, index) => {
          const angle = Math.PI / 2 + ((index - heroIndex) / seats.length) * 2 * Math.PI;
          const at = (radiusX: number, radiusY: number) => ({
            left: `${(50 + radiusX * Math.cos(angle)).toFixed(2)}%`,
            top: `${(50 + radiusY * Math.sin(angle)).toFixed(2)}%`,
          });
          const active = seat.status === "raised" || seat.status === "called";
          const text = seat.status === "raised" && shove ? "all-in" : STATUS_TEXT[seat.status];
          return (
            <li key={seat.position}>
              <span
                style={at(42, 41)}
                className={`absolute flex w-15 -translate-1/2 flex-col items-center rounded-lg border px-1 py-1 text-center text-xs leading-tight sm:w-20 sm:text-sm ${
                  seat.status === "hero"
                    ? "border-brass bg-brass text-[#1c1503]"
                    : active
                      ? "border-raise bg-panel-2"
                      : "border-line bg-panel-2"
                } ${seat.status === "folded" ? "text-muted" : ""}`}
              >
                <strong className="whitespace-nowrap">
                  {seat.position}
                  {seat.position === dealer && (
                    <span
                      title="Button (rozdający)"
                      className="ml-1 inline-grid size-4 place-items-center rounded-full bg-card text-[10px] text-card-black"
                    >
                      D
                    </span>
                  )}
                </strong>
                <span className="tabular-nums">{num(seat.stack)} BB</span>
                <span className="text-[11px]">{text}</span>
              </span>
              {seat.bet > 0 && (
                <span
                  style={at(25, 20)}
                  className="absolute flex -translate-1/2 items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-xs font-semibold tabular-nums"
                >
                  <span aria-hidden className={`size-2.5 rounded-full border border-white/70 ${active ? "bg-raise" : "bg-call"}`} />
                  <span className="sr-only">wpłacone </span>
                  {num(seat.bet)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
