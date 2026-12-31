"use client";
import { startTransition, useActionState, useState } from "react";
import { type StartState, startArgument } from "@/actions/arguments";
import type { Side } from "@/db/schema";
import { DURATIONS, LIMITS } from "@/lib/words";
import { Header } from "./header";
import { Stage } from "./stage";

export function Composer() {
  const [state, action, pending] = useActionState<StartState, FormData>(startArgument, {
    errors: {},
  });
  const [side, setSide] = useState<Side | null>(null);
  const [length, setLength] = useState(0);

  const error = (name: keyof StartState["errors"]) =>
    state.errors[name] && (
      <p id={`${name}-error`} className="mt-1 text-sm font-semibold text-bad">
        {state.errors[name][0]}
      </p>
    );
  const invalid = (name: keyof StartState["errors"]) =>
    state.errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};

  const sideField = (which: Side) => {
    const name = which === "a" ? "sideA" : "sideB";
    return (
      <div className={`flex min-w-0 flex-1 flex-col ${which === "b" ? "text-right" : ""}`}>
        <label htmlFor={name} className="font-semibold">
          {which === "a" ? "One side" : "The other"}
        </label>
        <input
          id={name}
          name={name}
          required
          maxLength={LIMITS.side}
          placeholder={which === "a" ? "Rude" : "Fine"}
          autoComplete="off"
          {...invalid(name)}
          className={`loud w-full border-b-4 border-ink bg-transparent py-2 text-[clamp(1.6rem,7vw,3rem)] outline-offset-4 placeholder:text-ink/35 ${
            which === "b" ? "text-right" : ""
          }`}
          style={{ fontStretch: side === which ? "115%" : "80%" }}
        />
        {error(name) && <div className="mt-2 rounded-xl bg-paper px-3 pb-1">{error(name)}</div>}
        <label
          className={`mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold ${
            which === "b" ? "flex-row-reverse self-end" : "self-start"
          }`}
        >
          <input
            type="radio"
            name="authorSide"
            value={which}
            required
            onChange={() => setSide(which)}
            className="size-5 accent-ink"
          />
          I’m on this side
        </label>
      </div>
    );
  };

  return (
    <Stage split={side === "a" ? 62 : side === "b" ? 38 : 50}>
      <Header />
      <form
        action={action}
        // Submitting by hand keeps the answers in place when the server sends back an error.
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          startTransition(() => action(form));
        }}
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-6 sm:gap-8 sm:px-8"
      >
        <div className="rounded-[2rem] bg-paper p-6 sm:p-9">
          <h1 className="font-semibold text-soft">
            <label htmlFor="question">What’s the argument?</label>
          </h1>
          <textarea
            id="question"
            name="question"
            required
            rows={3}
            maxLength={LIMITS.question}
            placeholder="Is it rude to recline your seat?"
            onChange={(e) => setLength(e.target.value.length)}
            {...invalid("question")}
            className="loud mt-2 w-full resize-none bg-transparent text-[clamp(1.8rem,7vw,3rem)] outline-offset-8 placeholder:text-ink/30"
            style={{ fontStretch: "92%" }}
          />
          <div className="flex justify-between gap-4 text-sm text-soft">
            <p>Things and habits, please. No names, numbers or links.</p>
            <p className="tabular-nums">{LIMITS.question - length}</p>
          </div>
          {error("question")}
        </div>

        <div className="flex gap-6 sm:gap-12">
          {sideField("a")}
          {sideField("b")}
        </div>
        {state.errors.authorSide && (
          <div className="rounded-xl bg-paper px-3 pb-1">{error("authorSide")}</div>
        )}

        <fieldset>
          <legend className="mb-2 font-semibold">Voting stays open for</legend>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map(({ hours, label }) => (
              <label
                key={hours}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 font-semibold ring-2 ring-ink ring-inset has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="hours"
                  value={hours}
                  defaultChecked={hours === 24}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending} className="btn text-lg">
            {pending ? "Posting…" : "Let strangers decide"}
          </button>
          <p role="status" className="max-w-sm text-sm font-semibold">
            {state.message ?? "It’s anonymous. Your own side stays secret until the ruling."}
          </p>
        </div>
      </form>
    </Stage>
  );
}
