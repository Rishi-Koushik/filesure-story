# Company story

Turns a company's filings into a one-minute story. Page 1 is a short animal fable of 150 words or fewer. Below it are the plain facts: a sales and profit chart, every year in order, and the problems found in the filings.

A take-home project for FileSure, not an official FileSure page. The example companies and every figure in them are made up.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run build                          # builds the page into dist/
npm run story -- data/filings.json     # prints a story as plain text
npm test                               # converter tests
npm run check                          # type check
```

## How it works

| Step | File | What it does |
|---|---|---|
| Read | `src/read.ts`, `src/adapt.ts` | Reads the JSON, in the simple layout or the MCA one (`AOC-4`, `CHG-1` and so on) |
| Clean | `src/clean.ts` | Checks and repairs, one step per kind of problem, and records every change |
| Pick topics | `src/topics.ts` | Decides which facts are worth telling |
| Fable | `src/fable.ts`, `src/story-bank.ts` | Settles the facts for page 1, then picks a random line for each |
| Plain facts | `src/story.ts`, `src/templates.ts` | Every year in order, with real names |
| Page | `ui/` | Shows it all, with each sentence linked to its filings |

The converter in `src/` has no dependencies and does not know about the page.

## Rules it follows

- Every fact links to the filing it came from.
- A likely correction is marked as a guess, and the original figure is shown.
- Missing or conflicting years stay blank. They are never estimated.
- The story never gives a reason that the filings do not state.
- Each telling has new words but the same facts.

## Pictures

Pictures are optional. Put them in `images/`, named as in `image-list.md`, and rebuild.
