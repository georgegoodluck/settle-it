import type { CSSProperties, ReactNode, Ref } from "react";

type Props = {
  /** How much of the screen side A holds, from 0 to 100. */
  split: number;
  children: ReactNode;
  className?: string;
  ref?: Ref<HTMLElement>;
};

/** The whole screen is the score: two colours, and a line that moves. */
export function Stage({ split, children, className = "", ref }: Props) {
  return (
    <main
      ref={ref}
      className={`split flex min-h-dvh flex-col overflow-hidden ${className}`}
      style={{ "--split": `${split}%` } as CSSProperties}
    >
      {children}
    </main>
  );
}
