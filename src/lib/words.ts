import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
import { z } from "zod";

export const LIMITS = { question: 120, side: 18 };

export const DURATIONS = [
  { hours: 1, label: "1 hour" },
  { hours: 24, label: "1 day" },
  { hours: 72, label: "3 days" },
  { hours: 168, label: "1 week" },
] as const;

const slurs = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|me|app|ng|ly|gg|xyz|info|link)\b/i;
const HANDLE = /(^|\s)@\w{2,}|\S+@\S+\.\S+/;
const PHONE = /(\d[\s().-]*){8,}/;

/** Drops characters that hide text or flip its direction, then tidies the spaces. */
export function tidy(value: string) {
  return value
    .normalize("NFC")
    .replace(/\p{Cc}/gu, " ")
    .replace(/[\p{Cf}\p{Co}\p{Cn}]/gu, (c) => (c === "\u200d" ? c : ""))
    .replace(/\p{M}{3,}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Why a text can't go in front of strangers, or null when it can. */
export function objection(text: string): string | null {
  if (LINK.test(text)) return "Leave out links.";
  if (HANDLE.test(text) || PHONE.test(text)) return "Leave out names, numbers and handles.";
  if (slurs.hasMatch(text)) return "Keep it clean enough for a family dinner.";
  return null;
}

const words = (max: number, empty: string) =>
  z
    .string()
    .transform(tidy)
    .pipe(
      z
        .string()
        .min(1, empty)
        // Postgres counts characters, not UTF-16 units, so count the same way here.
        .refine((v) => [...v].length <= max, `Keep it under ${max + 1} characters.`)
        .superRefine((v, ctx) => {
          const message = objection(v);
          if (message) ctx.addIssue({ code: "custom", message });
        }),
    );

export const newArgument = z
  .object({
    question: words(LIMITS.question, "What’s the argument?"),
    sideA: words(LIMITS.side, "Name this side."),
    sideB: words(LIMITS.side, "Name this side."),
    authorSide: z.enum(["a", "b"], "Pick the side you’re on."),
    hours: z.coerce
      .number()
      .refine((h) => DURATIONS.some((d) => d.hours === h), "Pick how long it runs."),
  })
  .refine((v) => v.sideA.toLowerCase() !== v.sideB.toLowerCase(), {
    path: ["sideB"],
    message: "The two sides can’t be the same.",
  });

export type NewArgument = z.infer<typeof newArgument>;
