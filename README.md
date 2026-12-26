![crowd-kitchen-doe](assets/banner.svg)

[![tests](https://github.com/lunganlungpg/crowd-kitchen-doe/actions/workflows/tests.yml/badge.svg)](https://github.com/lunganlungpg/crowd-kitchen-doe/actions/workflows/tests.yml)

One person can try three breads, not twenty. This tool divides twenty recipes among many people, three for each, so that all of them can be compared in the end. Everybody gets a personal link, tries three things, taps them in order and sends back a short code. The organiser pastes the codes and sees the ranking, with an honest statement of how sure it is. For bread, coffee, tomatoes or anything that can be ranked.

**[Start a test in the browser](https://lunganlungpg.github.io/crowd-kitchen-doe/)** · [Maths](docs/methods.md)

![Thirty people link twenty recipes; error and quality of the ranking](assets/crowd.svg)

## How it works without accounts and servers

1. The organiser enters the recipes and copies the links. The whole plan is inside the link.
2. A volunteer opens it on a phone, sees three recipes, ranks them, and gets a code such as `K-S-BCA-X`.
3. The organiser pastes all messages into one box. The page finds the codes, checks them and draws the ranking.

Nothing is sent to a server. The code contains a number and a ranking, no name.

## Quick start

No dependencies. Node 20 or later, or a browser.

```bash
git clone https://github.com/lunganlungpg/crowd-kitchen-doe
cd crowd-kitchen-doe
npm install && npm test
node examples/run.js      # rebuilds results/ and assets/, about a minute
```

```js
import * as crowd from "./src/index.js";

const sets = crowd.assign(20, 3, 200); // 20 recipes, 3 each, 200 people
console.log(sets[16], "error to expect:", crowd.promisedError(20, sets).toFixed(2));

const u = crowd.random(1);
const truth = Array.from({ length: 20 }, (_, i) => i / 10); // recipe 19 is the best
const answers = sets.map((s) => crowd.rankAtRandom(s, truth, u)); // or crowd.collect(text, sets).rankings
const board = crowd.plackettLuce(20, answers);
const chance = crowd.chanceToBeBest(board, u);
console.log("winner:", board.strength.indexOf(Math.max(...board.strength)), "chance:", Math.max(...chance));
```

In R: `source("r/leaderboard.R")` and `leaderboard(read.csv("r/rankings.csv"))`, base R only.

## What came out

Twenty recipes, three for each person.

| Answers | Winner is really the best | Chance that the page states | Best is in the top three |
| ---: | ---: | ---: | ---: |
| 30 | 34 % | 42 % | 66 % |
| 60 | 44 % | 51 % | 76 % |
| 120 | 60 % | 60 % | 90 % |
| 240 | 64 % | 67 % | 94 % |
| 480 | 75 % | 76 % | 96 % |

- **The top of a leaderboard is often not the best.** With 120 answers it is wrong in 4 of 10 tests. That is why every recipe gets a chance to be the best. With few answers this chance is a little too optimistic.
- **Dropouts are not the danger that one might expect.** If 40 % of 200 people leave, everything stays connected, and the error grows as if 120 people had been asked. To compare all 20 recipes at all, 33 answers were enough in 99 % of the cases.
- **A careful plan matters for small groups only.** With 30 to 45 people it makes the error 10 to 14 % smaller than random sets, and a quarter fewer answers are needed until all is connected. With 200 people the difference is 2 %.
- **Three or four for each person.** From two to three recipes the error falls by 20 % for the same number of tastings, from three to four by 10 %, then less and less.
- **If you have points, use them, but remove the person.** Points with the level of each person removed gave a slightly better ranking (correlation 0.79) than plain averages (0.75) or ranks (0.73). Ranks need no scale and no explanation.
- **One link for everybody** is easier than personal links. It costs 4 % in precision with 120 answers, because some numbers are drawn twice.

```mermaid
flowchart LR
  O[Organiser: recipes] --> P[Even plan] --> L[Personal links]
  L --> V[Volunteer: 3 recipes] --> C[Short code]
  C --> B[Codes pasted] --> M[Plackett-Luce model]
  M --> R[Ranking and chance to be best]
```

## Limits

- The numbers come from simulated people, not from a real tasting.
- The model assumes one common taste. If there are two camps, the ranking shows an average that nobody may share.
- Everybody can see all recipe names in the link. For a blind test hand out coded samples and tick the box for codes.
- The link gets long with many recipes: about 400 characters for 20 names.
- Up to 60 recipes and 1000 people.

## References

- Bradley, R. A. and Terry, M. E. (1952). Rank analysis of incomplete block designs. *Biometrika* 39, 324–345.
- Hunter, D. R. (2004). MM algorithms for generalized Bradley–Terry models. *Annals of Statistics* 32, 384–406.
- Plackett, R. L. (1975). The analysis of permutations. *Applied Statistics* 24, 193–202.
- van Etten, J. et al. (2019). First experiences with a novel farmer citizen science approach: crowdsourcing participatory variety selection through on-farm triadic comparisons of technologies (tricot). *Experimental Agriculture* 55, 275–296.

MIT licence. To cite, see [CITATION.cff](CITATION.cff).
