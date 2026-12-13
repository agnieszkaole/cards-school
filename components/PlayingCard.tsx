import { RANKS, SUIT_SYMBOLS, cardLabel, isRed, rankOf, suitOf, type Card } from "@/lib/cards";

const SIZES = {
  sm: "w-9 h-13 rounded-md text-base",
  md: "w-12 h-17 rounded-lg text-xl sm:w-14 sm:h-20 sm:text-2xl",
  lg: "w-18 h-26 rounded-xl text-3xl sm:w-22 sm:h-31 sm:text-4xl",
} as const;

interface PlayingCardProps {
  card: Card;
  size?: keyof typeof SIZES;
  /** Animacja rozdania z opóźnieniem dla kolejnych kart. */
  dealIndex?: number;
  className?: string;
}

/** Karta z rangą i kolorem. Kiery i kara są czerwone. */
export function PlayingCard({ card, size = "md", dealIndex, className = "" }: PlayingCardProps) {
  const rank = RANKS[rankOf(card)].replace("T", "10");
  return (
    <span
      role="img"
      aria-label={cardLabel(card)}
      className={`inline-flex shrink-0 flex-col items-center justify-center bg-card font-display leading-none font-bold shadow-md shadow-black/40 select-none ${
        isRed(card) ? "text-card-red" : "text-card-black"
      } ${SIZES[size]} ${dealIndex === undefined ? "" : "animate-deal"} ${className}`}
      style={dealIndex === undefined ? undefined : { animationDelay: `${dealIndex * 80}ms` }}
    >
      <span aria-hidden className="tracking-tighter">{rank}</span>
      <span aria-hidden className="text-[1.15em]">{SUIT_SYMBOLS[suitOf(card)]}</span>
    </span>
  );
}
