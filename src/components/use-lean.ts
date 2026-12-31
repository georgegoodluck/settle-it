import { useRef } from "react";

/** Lets the line between the sides, and the side names, follow a card while it is dragged. */
export function useLean() {
  const stage = useRef<HTMLElement>(null);
  const rest = useRef<string | null>(null);
  const lean = (amount: number | null) => {
    const element = stage.current;
    if (!element) return;
    const { style, dataset } = element;
    if (amount === null) {
      delete dataset.dragging;
      if (rest.current !== null) style.setProperty("--split", rest.current);
      rest.current = null;
      style.removeProperty("--wide-a");
      style.removeProperty("--wide-b");
      return;
    }
    rest.current ??= style.getPropertyValue("--split");
    dataset.dragging = "";
    style.setProperty("--split", `${50 - amount * 14}%`);
    style.setProperty("--wide-a", `${90 - amount * 40}%`);
    style.setProperty("--wide-b", `${90 + amount * 40}%`);
  };
  return { stage, lean };
}
