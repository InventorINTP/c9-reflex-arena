# Devpost submission text (copy/paste, then edit the TODOs)

**Category:** Category 3 — Event Mini Game
**Bonus (optional):** Best AI-Powered Workflow Story (needs a link to a short case study or video about your AI workflow)

## Tagline
60 seconds of last-hits, dodges and macro calls — then your AI coach hands you a Cloud9-style playstyle card.

## Inspiration
Waiting for a match to start is dead time. Cloud9 fans already think like players: they judge last-hits, read macro and shout "reset!" at the screen. We wanted something a fan can pick up in one tap, replay immediately, and share — something that also fits a Cloud9 booth where people queue behind you.

## What it does
C9 Draft & Reflex Arena is a 60-second browser minigame:
- **Draft** one of three random perks.
- **Last-hit** minions inside the execute window, **dodge** telegraphed danger zones, and make four timed **macro calls** (take the objective / trade / reset).
- Neon-blue juice: hit-stop, screen shake, combo flashes and procedural music that intensifies as time runs out.
- At the end, an **on-device AI coach** scores five axes (Mechanics, Awareness, Macro, Tempo, Composure), assigns a rank and one of seven original playstyle archetypes, and writes coaching notes from the player's own numbers. The result is a **shareable PNG card** and a **challenge link** (same seed = same draft and calls).
- **Booth mode** (`?booth=1`) auto-resets for the next visitor.

## How we built it (methodology)
- Plain HTML/CSS/JavaScript with a canvas renderer — no server, no build step, deployable on GitHub Pages.
- Game logic lives in a pure module (`js/core.js`) with unit tests; the rendering engine, effects, audio and UI are separate files.
- All sound is synthesized with WebAudio (no assets); the result card is drawn with canvas.
- Seeded RNG makes runs reproducible, which powers challenge links and repeatable demo recordings.
- Scoring model: Mechanics = last-hit precision, Awareness = share of targeted zones avoided, Macro = quality of calls vs. a documented rule table, Tempo = reaction and decision speed, Composure = best streak.
- **JetBrains tools used:** TODO — name the IDE/agent and exactly what you used it for (editing, debugging, refactoring, test running…).
- **AI workflow:** Claude drafted the design and first implementation; the author reviewed, tested and iterated. (Be specific here for the bonus prize.)

## Challenges
- Making the three skills (precision, positioning, decision) coexist in one 60-second loop without feeling chaotic.
- Keeping everything original: no official logos, no game assets, no real-player likenesses; archetypes map to generic roles.
- Being honest about "AI": the coach is deterministic and runs fully on-device, which also keeps the game instant and private.

## Accomplishments
- Zero-dependency, instantly playable on desktop and phone.
- Reproducible challenge runs and a booth-ready kiosk mode.
- Unit-tested scoring and macro rules.

## What's next
- Optional data-driven scenarios (GRID/other esports data) for the macro calls.
- Team leaderboards for events; more archetypes and seasonal perk pools.
- Optional LLM-written coach notes behind an opt-in API key.

## Built with
HTML5 Canvas, CSS3, JavaScript (ES2018), WebAudio API, GitHub Pages.

## Links to fill in
- Live demo: https://myyoon4-hue.github.io/c9-reflex-arena/
- Public repo: https://github.com/myyoon4-hue/c9-reflex-arena
- YouTube demo (≤ 3 min, public): TODO
