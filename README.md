# Kaboom Pass

Hide your bombs, step carefully. A pass-the-phone bomb duel on a 6×4 grid, for 2 players or vs the machine. English / Spanish.

- Each player hides 3 bombs in secret and has 3 lives.
- Every round both pick a cell in secret (a curtain screen hides the phone between players), then both picks are revealed together.
- Safe cell +1 point · opponent's bomb = KABOOM, −1 life · same cell = clash, nobody scores · you can't step on your own bombs.
- Ends when someone runs out of lives or only bombs are left. Tiebreak: points, lives, then whoever blew up later.

```
npm install
npm run dev     # play locally
npm run sim     # bot-vs-bot balance check (npm run sim -- 50000)
npm run build
```

URL params: `?lang=es|en`, `?seed=N`.
