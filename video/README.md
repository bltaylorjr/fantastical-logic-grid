# How-to-play video

The narrated how-to-play video in `web/media/intro.mp4` is made from the real
game, so it can be rebuilt whenever the game changes. That happens on its own:
`.github/workflows/video.yml` re-records it after each change to the game lands
on `main` and opens a pull request with the new video, captions and transcript.

## What is in here

| File | Job |
| --- | --- |
| `capture.cjs` | Drives the game in Playwright and saves a picture per scene, with the narration for each one, in `out/scenes.json`. The walkthrough narration comes from the game's own hints, so it always matches the puzzle on screen. Accounts, races and the scoreboard run against the real Worker in Miniflare (same set-up as `scripts/e2e-compete.cjs`). |
| `build.py` | Voices the narration with Kokoro (voice `am_michael`, the game's narrator), times the captions (WebVTT and SRT), and makes `out/intro.mp4` plus `out/intro-captioned.mp4` with ffmpeg. `--install` copies the video and captions into `web/media` and refreshes the transcript and running time in `web/index.html`. |
| `card.html` | The title cards between parts. |

## Run it yourself

```
npm ci && npm --prefix server ci && npm run build
npx playwright install chromium
pip install -r video/requirements.txt     # plus ffmpeg on your PATH
node video/capture.cjs
python3 video/build.py --install
```

The Kokoro model (about 350 MB, Apache-2.0) downloads into `video/.kokoro` the
first time. Everything is free and runs on your own computer or on GitHub's
free runners.

## Changing the video

- New feature? Add a scene in `capture.cjs`: move the game to the right place,
  then call `scene('name', ['First sentence.', 'Second sentence.'])`. Keep each
  sentence short; each one becomes a caption.
- A word the voice says oddly: add it to `SAY` in `speech.py` (shared by
  every video, the promo and tips included) with the way a person would say it (for example `thelogicgrid.com` is said "the logic grid
  dot com"). `speech.py` also rewrites the voice's sounds the way Kokoro learned
  them (`MISAKI`), which keeps vowels and "er" sounds clear.
- Words spelled alike but said differently are chosen from the words around
  them in `SAY`: "read" is said "reed" (players read, read-only) except after
  is, was, been, being, has or had ("the clue being read" is "red"), and
  "lead to" is "leed to". Colons, semicolons and dashes get a short breath,
  "×" is said "by", and NINETIMESNINE is "Nine Times Nine". Captions keep the
  real words.
- `SPEED` (default 0.9), `VOICE` (default `am_michael`), `SENTENCE_PAUSE`
  (0.42 s) and `CLAUSE_PAUSE` (0.2 s, at commas) are environment variables for
  `build.py`.

## The Educators page video

A second video shows teachers how to ask for a puzzle package, from the form
and the school email code to the admin approval and the emailed PDFs. It plays
on https://thelogicgrid.com/educators/.

```
npm run build && npm --prefix server ci
node video/educators.cjs                       # records into video/out-educators
VIDEO=educators python3 video/build.py --install   # writes seo/media/educators.*
```

`video.yml` rebuilds it with the how-to-play video whenever the game, the
Educators page or its admin screen changes.

## The See the games videos

Every game on the front page has two videos in `web/media/games`: a
one-minute look (`<game>.mp4`) and an in-depth how-to-play
(`<game>-how-to-play.mp4`, on the game's rules page). `games.cjs` records them
from the real website for NINETIMESNINE and every grid-kit game, narrated from
the game's own card text, levels, rules, first-time tips and hints, so they
stay right when a game changes. The Fantastical Logic Grid's one-minute look is
made from the Introduction's pictures by `capture.cjs`.

```
npm run build
node video/games.cjs                      # or GAMES=cm,sk for some games
VIDEO=game-cage-math python3 video/build.py --install
VIDEO=game-cage-math-how python3 video/build.py --install
VIDEO=game-fantastical-logic-grid python3 video/build.py --install   # after capture.cjs
```

`video.yml` rebuilds them with the other videos.

## Checking the narration

`say-check.py` voices every line the way the videos do, hears it back with a
speech recogniser (Whisper small.en through sherpa-onnx: free, offline, from
GitHub) and lists the lines where what was heard differs from what was
written, and lines said too fast or too slow. Run it after changing words in
`speech.py` or a script:

```
pip install sherpa-onnx
python3 video/say-check.py --promo web/media/games/*.vtt web/media/intro.en.vtt
python3 video/say-check.py --scenes video/out-game-cage-math-how/scenes.json
```

Words that sound alike (sum and some, too and two, right and write) are
fine; a word the recogniser hears as something else entirely is worth a
listen.
