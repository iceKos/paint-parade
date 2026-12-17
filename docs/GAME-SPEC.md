# Paint Parade · Naka Lite

| Field | Value |
|---|---|
| Name | Paint Parade — ขบวนป่วนสี |
| Slug | `paint-parade` |
| Category | Party, multiplayer match, placement |
| Players | 2–6 individuals, seated in platform roster order |
| Launch URL | Pending HTTPS host. Use the game root ending in a slash |
| Server | Same origin, WebSocket at `./ws/naka` |
| Runtime | Single persistent Node.js 22+ process. Install with `npm ci`, start with `npm start`, check `/healthz` |
| Owner | Confirm with project owner before UAT registration |

## Rules

Everyone paints by driving. Driving over another player's paint transfers ownership. Once the roster is complete, players have 12 seconds to vote for Town Square, Lava Lagoon or Candy Circuit. Each player has one editable vote. When all have voted the remaining window is capped at 2 seconds. The server randomly resolves ties between leaders, or picks any arena if nobody voted. The reveal and three-second countdown precede 120 seconds of play. If any seat is missing after 90 seconds of waiting, cancel without reporting a result.

The server counts painted subcells still owned at time up. Highest count wins. Equal scores tie with competition ranking such as 1, 2, 2, 4. A disconnected driver loses steering input, retains their existing paint until it is covered or washed off, and may reclaim the seat within 30 seconds. No substitute bots. Everyone on the roster is ranked by the same final count, including anyone who left.

## Result and rewards

- Send one result per session. Include all user IDs, integer rank and score, and connected play time in seconds. The start time excludes voting, the reveal and the countdown.
- Score ranges from 0 to 4,576. The values for ko, xp, revives and hunts are zero.
- Mode is `classic`. Map is `square`, `lava` or `candy`.
- Platform controls all rewards. Base coins and payout policy await platform approval. Suggested minimum duration is 30 seconds for a 120-second match.
- Store pending results on a persistent volume at `/data/naka-pending.json`. Active sessions live in memory. Drain active matches before restarting the process.

## UAT checklist

1. Configure the HTTPS launch address and game-specific server credentials as described in the README.
2. Confirm the iframe loads from the party lobby, including the ready message, input, sound, duplicate tab replacement and reload.
3. Finish a match with two real UAT players. Compare the game results with the platform result card. Confirm tied scores, payout settings and Leave.
4. Confirm the game key cannot access another game's session. Verify a revoked test key fails in an isolated test environment.
