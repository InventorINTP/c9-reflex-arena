# C9 Draft & Reflex Arena

A 60-second browser minigame for Cloud9 fans: **draft a perk, last-hit minions, dodge danger zones, and make macro calls** — then an on-device "AI coach" reads your run and issues a shareable **playstyle card**.

Built for the **Cloud9 × JetBrains "Sky's the Limit" Hackathon** — **Category 3: Event Mini Game** (something fans can play while waiting for a match, or at a Cloud9 booth).

> Unofficial fan project. Not affiliated with or endorsed by Cloud9, JetBrains or Riot Games. All names, artwork and sounds are original (no official logos, no game assets, no real player names or likenesses).

## Play

- **Live demo:** https://myyoon4-hue.github.io/c9-reflex-arena/
- **Locally:** open `index.html` in a modern browser. Developed and smoke-tested in Chromium (desktop and mobile emulation); Firefox/Safari are untested. No build step, no server, no dependencies.

### Controls

| Action | Desktop | Mobile |
|---|---|---|
| Move your champion | Mouse | Drag finger |
| Attack a minion | Click | Tap |
| Make a call | `1` `2` `3` or click | Tap the button |
| Pause / mute | `Esc` / `M` | — |

### The three skills (60 seconds)

1. **Last-hit.** Minions lose HP over time. Click one when its bar is *below the white notch* and inside your range ring. Gold flash = **PERFECT**. Click too early = combo break.
2. **Dodge.** Red zones (circles and beams) explode after a short warning. Be outside when they flash. Close calls score extra.
3. **Call.** Four times per run a team-fight scenario appears. Pick **TAKE OBJECTIVE / TRADE ELSEWHERE / RESET** within ~4.5 s.
   Rule of thumb: ahead → TAKE · even → TAKE with ults up, otherwise TRADE · one behind → TRADE with ults up, otherwise RESET · two or more behind → RESET.

Before each run you **draft 1 of 3 random perks** (range, speed, longer warnings, wider last-hit window, a shield, score boost, more decision time).

### Result card & AI coach

After the run the app scores five axes (Mechanics, Awareness, Macro, Tempo, Composure), assigns a rank (S–D) and one of seven **original playstyle archetypes** (e.g. *The Lane Sniper*, *The Shotcaller*), and writes coaching notes (strength / leak / drill / draft tip) using the actual numbers from your run. You can save the card as a PNG, share it, or copy a **challenge link** (same seed = same draft options and same calls for your friend).

How honest is "AI"? The coach is a **deterministic, on-device heuristic engine** (`js/core.js`) — no server, no network calls, no LLM at runtime. It is unit-tested. Archetypes are *not* real players; they map to generic esports roles.

## Booth / event mode

Add URL parameters:

| Parameter | Effect |
|---|---|
| `?booth=1` | Auto-returns to the title screen 30 s after each result and clears the nickname, so the next visitor can walk up and play. |
| `?seed=ABC123` | Fixed run code: identical draft options and macro calls every run (challenge mode, reproducible demos). |
| `?duration=20` | Dev/demo helper: shorter run (10–120 s). Official runs are 60 s. |

Example: `index.html?booth=1`

## Deploy to GitHub Pages

1. Push this folder to a **public** GitHub repository (the hackathon requires a public repo with an open-source license).
2. Repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root**.
3. After a minute the game is live at `https://<user>.github.io/<repo>/`.

## Project structure

```
index.html            UI shell (title, draft, HUD, result)
css/style.css         Neon blue (#00AEEF) Cloud9-style theme
js/core.js            Pure logic: seeded RNG, perks, scenarios, scoring, archetypes, coach text (Node-testable)
js/game.js            Canvas engine: movement, last-hits, danger zones, decisions, rendering
js/fx.js              Juice: particles, rings, floating text, screen shake, hit-stop, flashes
js/audio.js           Procedural WebAudio SFX + adaptive music (no audio files)
js/card.js            1080×1350 shareable result card drawn on canvas
js/main.js            Screen flow, leaderboard (localStorage), share/save, booth mode
tests/core.test.js    Unit tests (node, no dependencies)
docs/                 Devpost text + demo-video script
LICENSE               MIT
```

## Tests

```bash
node tests/core.test.js     # or: npm test
```

Covers seeded determinism, scenario validity, the macro-call rule table, axis bounds, ranking and archetype selection.

## AI usage disclosure

- **Claude (Anthropic)** was used to draft the game design, the code in this repository, the unit tests and the documentation. The author reviewed, ran and adjusted the result.
- No generative AI runs inside the shipped game. The "AI coach" is rule-based code (see above); all sound is synthesized with WebAudio and all visuals are drawn with canvas/CSS.
- **JetBrains tools used:** <!-- PENDING (author): open the project in your JetBrains IDE, run/test/debug it once, and commit the `.idea` folder, then fill in the tool name(s) and what you used them for here. Judges score JetBrains tool usage. -->

## Credits & licenses

- Code: MIT (see `LICENSE`).
- Font: [Orbitron](https://fonts.google.com/specimen/Orbitron) (SIL Open Font License) loaded from Google Fonts; the game falls back to system fonts if offline.
- Everything else (art, sounds, names) is original and generated at runtime.
