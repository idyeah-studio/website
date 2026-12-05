# Hai hukku, hai hukku.. with Shikha-Ajay

An audio Jeopardy game for Shikha and Ajay’s 25th anniversary. The share URL is `https://www.idyeah.studio/games/sa-ks-jy`. This is a static page with local audio, images and fonts; no API keys or build step are required.

## Hosting a game

Open the link on the host’s computer and connect it to the room’s display and speakers. Use **Check sound** before starting and **Full screen** for the board. Browsers may require one click on **Play Hai Hukku** before allowing the intro music.

Choose two, three or four teams and enter their names. Pick a dollar tile, let teams answer, then reveal the song. The **Hey… Hey** category plays a short audio clue before its longer reveal. Select every team that answered correctly and award the clue value, or choose **No correct teams**. Played tiles remain available for corrections, and **Undo last award** reverses the most recent award.

Scores and progress are saved in that browser. **Resume celebration** continues an awarded game after a reload. Each browser runs its own game; team phones do not synchronize with the host. Press Space to play or pause audio when focus is outside a control, or Escape to return from a clue to the board.

## Content and maintenance

`deck.json` contains the imported six-category board. `config.json` applies the selected clue changes, team defaults and optional Final Jeopardy settings. The final round is disabled. `media/source-manifest.json` records the original Keynote trims and replacement clip sources. Font licenses are included in `fonts/`.

`games/sa-ks-jy.html` is the clean share entry point and must stay identical to `games/audio-jeopardy/index.html`. Its base URL loads the existing game assets and preserves saved games on the same domain.

Preview from the repository root with `python3 scripts/preview.py --port 8772`, then open `/games/sa-ks-jy`. Validate with `node --test games/audio-jeopardy/intro-audio.test.mjs games/audio-jeopardy/engine.test.mjs scripts/magazine.test.cjs`, `cmp games/sa-ks-jy.html games/audio-jeopardy/index.html`, and `git diff --check`. Release through feature → develop → main pull requests; Vercel deploys main.
