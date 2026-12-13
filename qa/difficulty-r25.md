# Campaign pacing, board revision 10

The previous mini boss could be cleared without using a single cushion. Any sequence that avoided an immediate overflow won on L10 and L13. Then L14–19 gave six very similar odds in a row, even though L15 was marked hard. The most direct carrier-first policy always lost on L15. L24 was harder than the marked challenge at L25.

## What changed

Four boards now have a specific sequence to discover.

- **L10** keeps the 15-cat head. Each blue ear and the blue nose guard a pink cat. Parking all three blues guarantees a triple hop. Two orange families test the pair rule from L9.
- **L13** gives the yarn lesson a second use. The right pair boards immediately. Either side of the left ball frees the orange behind it, but only one choice sets up the blue triple.
- **L16** gives players a short heart after the first hard puzzle. Two pink caps free the purple columns. The outer blue and green cats release the long curved tails.
- **L24** rewards looking across the whole board. The purple and green pairs face out at opposite corners. The last cat of each family waits behind a different rail.

Another 22 fixed generator deals space the harder boards apart. Each keeps its level type, cat count, cushion count, shape name, folds and pieces. The new selection runs no extra search during play. The L61 and L81 lessons now reward attending to the carrier queue. L96 needs three seats instead of one, with a gentler board on either side.

## Reproduce the measurements

Run `node scripts/check-campaign.mjs --report`. The script walks the whole reachable decision tree, reusing results for identical states. The table shows rounded win probabilities for uniform selection among legal taps that fit right now. It ignores undo, hints and boosters. A second policy selects the cheapest such tap using `Sim.cost`, breaking ties uniformly. Both are simulations. The second can see hidden colors. Neither estimates real player completion or retention.

| Level | Previous | Current | Fewest seats now |
|---:|---:|---:|---:|
| 10 | 100% | 78% | 3 |
| 13 | 100% | 82% | 3 |
| 14 | 52% | 78% | 2 |
| 15 | 53% | 49% | 3 |
| 16 | 53% | 83% | 2 |
| 19 | 47% | 61% | 3 |
| 21 | 47% | 64% | 2 |
| 22 | 61% | 68% | 2 |
| 24 | 23% | 65% | 3 |
| 29 | 33% | 48% | 3 |
| 33 | 49% | 65% | 3 |
| 42 | 20% | 37% | 2 |
| 46 | 16% | 45% | 2 |
| 56 | 40% | 43% | 3 |
| 61 | 58% | 68% | 3 |
| 62 | 20% | 56% | 3 |
| 66 | 25% | 68% | 3 |
| 69 | 14% | 42% | 3 |
| 71 | 22% | 36% | 2 |
| 73 | 21% | 64% | 3 |
| 81 | 47% | 64% | 2 |
| 92 | 25% | 55% | 3 |
| 95 | 35% | 60% | 3 |
| 96 | 58% | 37% | 3 |
| 97 | 54% | 65% | 3 |
| 99 | 22% | 60% | 2 |

Each of these 26 boards has at least three opening choices. Every opening leaves a winning line. Each stored solution also wins under the live rules with a cushion to spare. The carrier-first policy wins every changed board. A phone session should check if the forced triple on L10 is readable and if experienced players find the carrier-first route too predictable.

## Shared boards

`node scripts/check-dare.mjs` checks the SHA-256 digest of all 100 campaign boards reopened using the link prefixes emitted at commit `f54fbc4`. Changed boards use a two-digit revision, e.g. `10l13-5-c3`. Existing links keep their original board. Reply links, capitalized QR text and invalid revisions are tested. Players running an older build need the new build to understand the new prefix.
