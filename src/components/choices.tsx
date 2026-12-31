import type { Side } from "@/db/schema";
import type { Card } from "@/lib/debates";

type Props = {
  card: Card;
  disabled?: boolean;
  onChoose: (side: Side) => void;
  onSkip?: () => void;
};

/** The same choice as swiping, for a mouse, a keyboard or a screen reader. */
export function Choices({ card, disabled, onChoose, onSkip }: Props) {
  const side = (which: Side, label: string) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChoose(which)}
      className={`loud swell min-h-16 flex-1 px-1 py-3 text-[clamp(1.35rem,6vw,2.4rem)] break-words hover:scale-105 ${
        which === "a" ? "text-left" : "text-right"
      }`}
      style={{ fontStretch: `var(--wide-${which}, 90%)` }}
    >
      {label}
    </button>
  );
  return (
    <div className="flex w-full items-center gap-3">
      {side("a", card.sideA)}
      {onSkip && (
        <button type="button" disabled={disabled} onClick={onSkip} className="btn btn-quiet px-4">
          Skip
        </button>
      )}
      {side("b", card.sideB)}
    </div>
  );
}
