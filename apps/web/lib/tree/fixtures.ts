/** The demo catalog as the API sends it, for tests. */
import type { ApiCatalogSkill } from "@/lib/api/types";

const c = (id: string, title: string) => ({ id, title, summary: `${title}.` });

export const DEMO_CATALOG: ApiCatalogSkill[] = [
  {
    id: "read-sheet-music",
    title: "Read sheet music",
    summary: "Name notes on the staff, read rhythms and key signatures.",
    concepts: 12,
    planted: false,
    domain: "Music",
    areas: [
      { id: "staff", title: "The staff", summary: "Where notes sit.", concepts: ["lines-spaces", "treble-notes", "bass-notes", "ledger-lines"] },
      { id: "pitch", title: "Sharps and keys", summary: "Signs that bend a note.", concepts: ["accidentals", "intervals", "key-signatures"] },
      { id: "rhythm", title: "Rhythm", summary: "How long notes last.", concepts: ["note-values", "rests", "dotted-notes", "time-signatures", "ties"] },
    ],
    outline: [
      c("lines-spaces", "Lines and spaces"),
      c("treble-notes", "Treble clef notes"),
      c("bass-notes", "Bass clef notes"),
      c("note-values", "Note values"),
      c("ledger-lines", "Ledger lines"),
      c("accidentals", "Sharps, flats, naturals"),
      c("intervals", "Intervals"),
      c("rests", "Rests"),
      c("dotted-notes", "Dotted notes"),
      c("key-signatures", "Key signatures"),
      c("time-signatures", "Time signatures"),
      c("ties", "Ties"),
    ],
  },
  {
    id: "mental-addition",
    title: "Mental addition",
    summary: "Add two-digit numbers by grouping tens and ones.",
    concepts: 1,
    planted: false,
    domain: "Math",
    areas: [],
    outline: [c("add-two-digit-numbers", "Two-digit addition")],
  },
];
