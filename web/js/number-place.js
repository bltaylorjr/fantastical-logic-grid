// The NINETIMESNINE screen: a separate numbers game with The Fantastical Logic
// Grid's look. The module (modules/number-place, copied to web/modules by the
// build) and its stylesheet load the first time the player opens it, so the
// Logic Grid's own start-up stays as fast as before. NINETIMESNINE keeps its own
// saves, settings and stats; the only thing it shares is anonymous play data
// for the learning service (np-share.js).
import * as guestLimit from './guest-limit.js';
import * as npShare from './np-share.js';
import { numberPlace as npConfig } from './remote-config.js';
import { npEngine } from './np-engine.js';
import { bonusList } from './holiday-bonus.js';

let mod = null;
let loading = null;

function loadCss() {
  if (document.getElementById('np-css')) return;
  const link = document.createElement('link');
  link.id = 'np-css';
  link.rel = 'stylesheet';
  link.href = new URL('../modules/number-place/ui.css', import.meta.url).href;
  document.head.append(link);
}

// The dashboard's choices for the module (admin console, NINETIMESNINE section).
function config() {
  const c = npConfig();
  return {
    stories: c.stories, coachTips: c.coachTips, daily: c.daily, variants: c.variants, maxLevel: c.maxLevel,
    adaptStrength: c.adaptStrength, practiceChance: c.practiceChance, sharedWeight: c.sharedWeight,
  };
}

// Whether the menu offers NINETIMESNINE (the dashboard can switch it off).
export const enabled = () => npConfig().enabled !== false;

export async function open(host = {}) {
  loadCss();
  host.setWorld?.('random');
  if (!mod) {
    loading ||= (async () => {
      const [ui, story] = await Promise.all([import('../modules/number-place/ui.js'), import('../engine/number-place-story.js')]);
      const themes = story.NP_STORY_THEMES.map((t) => ({ id: t.id, name: t.name }));
      ui.mount(document.getElementById('np-root'), {
        engine: await npEngine(themes),
        storagePrefix: 'flg.np',
        shared: npShare.shared(),
        onPlay: (rec) => npShare.record(rec),
        celebrate: host.celebrate,
        setWorld: host.setWorld,
        config,
        // Guests get one new puzzle a day, all games together (guest-limit.js).
        allowNew: guestLimit.allowNew, started: guestLimit.started, guestNote: guestLimit.note,
        bonus: bonusList,
      });
      mod = ui;
      // Races against other players (only when accounts are on).
      import('./game-race.js').then((r) => r.attach('np', ui, document.getElementById('np-root'))).catch(() => { /* races are optional */ });
      npShare.refresh().then((s) => { if (s) ui.setShared(s); });
      npShare.flush();
    })();
    try { await loading; } catch (e) {
      loading = null;
      document.getElementById('np-root').innerHTML = '<p class="muted">NINETIMESNINE could not load. Check your connection and try again.</p>';
      return;
    }
  } else mod.reopen();
  // A game card's link to one of the games (Rival Grid, Tidewater...) picks it on the setup screen.
  if (host.style) mod.pickStyle(host.style);
  // A daily puzzle post's link (?play=daily) opens today's puzzle.
  if (host.daily) await mod.playDaily();
  document.getElementById('screen-np').focus();
}

// Leaving the screen: stop the clock and save.
export function leave() { mod?.suspend(); }
