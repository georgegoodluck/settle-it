# Settle It

[![CI](https://github.com/georgegoodluck/settle-it/actions/workflows/ci.yml/badge.svg)](https://github.com/georgegoodluck/settle-it/actions/workflows/ci.yml)

**Post a petty argument. Strangers swipe. You get a ruling.** The whole screen is the score: two
colours, and a line that moves as votes come in.

**[Try it live](https://letssettleit.vercel.app)**. No sign-up.

Built with Next.js 16, React 19, TypeScript, Postgres, Drizzle and Tailwind CSS 4. The swiping,
springs and live scores are written by hand, with no animation or gesture library.

![On a phone: a card, dragging it to a side, the score, and the final ruling](docs/phone.png)

## What it does

- Swipe, tap or use the arrow keys to pick a side, and see the score only after you vote
- Undo a slip of the thumb, skip a card, or report one
- Start an argument that runs for an hour, a day, three days or a week, with no account
- Watch the score move live, then share the ruling as a link or a picture
- Find out whether whoever asked was right. Their side stays secret until voting ends

![A ruling on a wide screen](docs/ruling.png)

## Run it

You need Node 24, pnpm and Docker.

```sh
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:migrate
pnpm dev
```

Open <http://localhost:3000>. The migration adds 24 arguments, so there is something to swipe.

## How it works

```mermaid
flowchart LR
  V[Voter] -->|swipe| N[Next.js]
  N -->|vote + count,<br/>one statement| P[(Postgres)]
  W[Everyone watching] -->|every 2 s| C[CDN,<br/>kept for 1 s]
  C -->|at most about<br/>one a second| N
```

| Where                              | What                                            |
| ---------------------------------- | ----------------------------------------------- |
| `src/components/swipe-card.tsx`    | Drag, flick and let go                          |
| `src/components/deck.tsx`          | The pile: dealing, voting, revealing, undoing   |
| `src/components/use-live-tally.ts` | Live scores                                     |
| `src/lib/debates.ts`               | Every query: deal, vote, undo, report, moderate |
| `src/lib/ruling.ts`                | Turns a tally into a verdict. Pure, no database |
| `src/lib/words.ts`                 | What people may write                           |
| `src/app/a/[slug]/card`            | Draws the share picture                         |

## Design decisions

**Dragging never re-renders React.** The card and the line between the colours follow the finger
through CSS variables set directly on two elements. React only hears about it when a side is chosen.
`--split` is a registered property, so the browser can animate the line itself, and the springs are
CSS `linear()` curves.

**Letters show the score too.** The display face, Anybody, has a width axis. A side with 72% of the
vote gets wide letters and the other side gets squashed ones.

**Vote and count are one statement.** The insert and the counter update share one SQL statement, and
the primary key allows one vote each. Sixty people voting at once count as exactly sixty, and one
person tapping twenty times counts once.

**Live without sockets.** Serverless functions are a poor home for thousands of open connections.
Pages poll every two seconds, and the CDN keeps each answer for one second, so the database does the
same work for one viewer or a thousand. Each tally carries the database's time, so a stale cached
answer can never move the score backwards. A forgotten tab stops asking after ten minutes.

**Votes wait their turn.** A quick swiper can vote faster than the network. The browser sends changes
one at a time, so an undo never overtakes its vote, and retries a dropped connection. A repeated vote
is harmless.

**Closing needs no job.** An argument is closed when its time is past. Every query and every page
works that out from the clock.

**New arguments get a fair hearing.** The deck is a weighted shuffle that favours new and
little-voted arguments, but gives every open one a chance.

## Keeping strangers in line

- Links, handles, phone numbers and slurs are refused, including common disguises
- Reports from three separate networks hide an argument until a moderator decides at `/moderate`
- Posting, voting and reporting are limited per network
- Network addresses are never stored, only a scrambled form whose key changes daily
- Visits are counted with Vercel Web Analytics, which sets no cookies
- Search engines are asked to skip what strangers write

## Limits

- One vote per browser, not per person. Clearing cookies gets you another, up to the network limit.
- The word filter knows English best.
- Share pictures carry Latin letters. Other scripts and emoji are fetched when the picture is drawn.

## Tests

```sh
docker compose exec postgres createdb -U postgres settle_test
pnpm test                          # races, the deck, rulings, the word filter
pnpm build && pnpm test:e2e        # real browsers against a production build
```

## Hosting

See [docs/deploy.md](docs/deploy.md).

## License

[Apache 2.0](LICENSE). The fonts are under the [SIL Open Font License](assets/fonts).
