import type { Db } from "./client";
import { debates } from "./schema";

/** Arguments that ship with the app and never close. They start with no votes, like any other. */
const HOUSE: [slug: string, question: string, sideA: string, sideB: string][] = [
  ["recline", "Is it rude to recline your seat on a short flight?", "Rude", "Fine"],
  ["loo-roll", "Which way does the toilet roll hang?", "Over", "Under"],
  ["last-slice", "Can you take the last slice without asking?", "Take it", "Ask first"],
  ["ok-text", "Is replying with just “K” an act of war?", "War", "Just a reply"],
  ["cereal", "What goes in the bowl first?", "Cereal", "Milk"],
  ["early", "You arrive 15 minutes early to a party. Is that polite?", "Polite", "Criminal"],
  ["aircon", "Who decides the office temperature?", "The cold ones", "The hot ones"],
  ["spoiler", "How long before spoilers are fair game?", "A week", "Never"],
  ["voice-note", "Is a four minute voice note acceptable?", "It’s a podcast", "Unacceptable"],
  ["shoes", "Shoes in someone else’s house?", "Off", "On"],
  ["hot-dog", "Is a hot dog a sandwich?", "Sandwich", "Obviously not"],
  ["jollof", "Is party jollof better than home jollof?", "Party", "Home"],
  ["speaker", "Taking a call on speaker on the bus?", "Jail", "Let them"],
  ["birthday", "Do adults get a birthday week?", "A whole week", "One day"],
  ["leftovers", "Unlabelled leftovers in a shared fridge. Fair game?", "Fair game", "Theft"],
  ["pineapple", "Does pineapple belong on pizza?", "Belongs", "Banned"],
  ["seen", "They read it and didn’t reply. How long until you may be upset?", "An hour", "A day"],
  ["laundry", "Can you move a stranger’s finished laundry out of the machine?", "Move it", "Wait"],
  ["alarm", "Seven alarms, five minutes apart. Normal?", "Normal", "Get help"],
  ["split", "You had a salad. They had steak. Split the bill evenly?", "Evenly", "Pay your own"],
  ["window", "Who controls the window blind on a plane?", "Window seat", "It’s a vote"],
  ["dishes", "Whoever cooks doesn’t wash up. Is that the law?", "The law", "Do both"],
  ["biscuit", "Is it still a biscuit if it’s soft?", "Still a biscuit", "It’s cake"],
  [
    "wave",
    "Someone waved, and it wasn’t at you. You already waved back.",
    "Own it",
    "Fake a stretch",
  ],
];

export async function addHouseArguments(db: Db) {
  await db
    .insert(debates)
    .values(HOUSE.map(([slug, question, sideA, sideB]) => ({ slug, question, sideA, sideB })))
    .onConflictDoNothing({ target: debates.slug });
}
