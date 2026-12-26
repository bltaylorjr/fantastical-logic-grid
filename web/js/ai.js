// AI-generated pictures and natural voices.
//
// Both come from the game's own server (server/src/pictures.js and learn.js),
// on free allowances, as chosen in the admin dashboard: pictures from
// Cloudflare Workers AI and voices from Google Gemini, with the free Kokoro
// voices on this device and then the device's own voices as fallbacks. No
// keys are kept in the game. Each result is saved on this device by story id,
// so a story's pictures are made once. Offline, the game keeps its built-in
// art.
import * as store from './store.js';
import { CLOUD_URL } from './cloud-config.js';
import { genderOf } from './gender.js';
import { profileOf } from './castbook.js';
import { feature } from './remote-config.js';
import * as i18n from './i18n.js';
import { characterOf, narratorOf } from './cast.js';
import { whisperBlob } from './whisper.js';

const pending = new Map();
const THEME_SETTING = {
  mystery: 'a stormy old English manor house at night, candlelight, a classic detective mystery',
  action: 'a sleek spy thriller city at dusk, neon reflections',
  adventure: 'a jungle expedition camp near ancient ruins, golden hour',
  holiday: 'a cozy snowy village during the winter holidays, warm windows',
  occasion: 'a festive party with balloons, bunting and a cake',
  fantasy: 'a magical castle under a starry sky, glowing runes',
  scifi: 'a space station orbiting a ringed planet',
  sports: 'a floodlit stadium on championship night',
  cooking: 'a bustling restaurant kitchen with copper pots and steam',
  pets: 'a sunny park with a pet show tent',
  town: 'a cheerful small-town main street with shops, a church and a park',
  parks: 'a grand national park with snowy peaks, pine forest and a lake',
  travel: 'a sunny tropical vacation spot with palm trees, a beach and a plane overhead',
  wonders: 'famous world landmarks at golden hour, towers, domes and bridges',
  music: 'an outdoor concert stage at dusk with bright lights, instruments and a cheering crowd',
  nautical: 'sailboats racing on a sparkling bay with a lighthouse, colorful flags and gulls',
  farm: 'a sunny family farm with a red barn, a silo, green fields and animals in the pasture',
  science: 'a bright science lab with bubbling beakers, a microscope and colorful experiments',
  math: 'a chalkboard classroom covered in equations, shapes and number puzzles, warm lamplight',
  biology: 'a lush nature field station by a pond with butterflies, frogs, microscopes and field notebooks',
  chemistry: 'a gleaming chemistry lab with colorful flasks, flame tests and a periodic table on the wall',
  astronomy: 'a dark hilltop at night with telescopes, a glowing Milky Way, planets and a crescent moon',
  paradox: 'a surreal dreamscape of impossible staircases, floating doors and melting clocks under morphing gradient skies',
  seasons: 'a mountain valley shown through the four seasons, autumn leaves, winter snow, spring blossoms and a sunny summer lake',
};

// The server adds the picture style; this says what to paint.
export const picturesReady = (settings) => !!CLOUD_URL && feature('pictures') && settings.aiPictures !== 'none';

// A clip spoken by a stand-in voice (blob.standIn) is not kept, so the
// character's own voice is used once it has downloaded.
async function cached(key, make) {
  const hit = await store.getMedia(key).catch(() => null);
  if (hit) return hit;
  if (pending.has(key)) return pending.get(key);
  const p = make().then(async (blob) => { if (!blob.standIn) await store.putMedia(key, blob).catch(() => {}); pending.delete(key); return blob; }, (e) => { pending.delete(key); throw e; });
  pending.set(key, p);
  return p;
}

let picturesOffUntil = 0;
async function serverPicture(prompt, kind) {
  if (Date.now() < picturesOffUntil) throw new Error('AI pictures are resting for now.');
  const res = await fetch(`${CLOUD_URL}/v1/picture`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, kind }) });
  if (!res.ok) {
    // Used up for today, switched off or not set up: try again in a few hours.
    picturesOffUntil = Date.now() + (res.status === 429 || res.status === 503 ? 3 * 3600_000 : 600_000);
    let msg = `${res.status}`;
    try { msg = (await res.json()).error || msg; } catch (e) { /* keep status */ }
    throw new Error(msg);
  }
  return res.blob();
}

// The topic's own setting and mood when the engine gives one (a Halloween
// party, a locked-room mystery); older saved puzzles use the theme's.
const settingOf = (puzzle) => (puzzle.art && puzzle.art.setting
  ? `${puzzle.art.setting}${puzzle.art.mood ? `, with a ${puzzle.art.mood} mood` : ''}`
  : THEME_SETTING[puzzle.theme.id] || puzzle.theme.name);
const storyKey = (puzzle) => (puzzle.story && puzzle.story.id) || puzzle.id;

// The picture model paints any name, acronym, number or quote it is given as
// made-up lettering (a fake title, "(AD III", gibberish captions). So it only
// hears the story's plain description: sentences with names, initials,
// numbers, brackets, quotes, lists or questions are left out. The real title
// is laid over the picture as page text (app.js), so it is always spelled
// right and never cut off.
export function paintable(text) {
  const sentences = String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [];
  return sentences.map((x) => x.trim()).filter((x) => x
    && !/[?()[\]{}"“”:;0-9]/.test(x)
    && !/\b[A-Z]{2,}\b/.test(x)
    && !/\b(clue|clues|teams are|team is|use the|work out|match each)\b/i.test(x)
    && !/\s[A-Z][a-z'’]+/.test(x.replace(/^\W*\w+/, ''))
    && !/(,[^,]+){3,}/.test(x))
    .map((x) => x.replace(/-/g, ' ').replace(/\s+/g, ' ').toLowerCase())
    .join(' ').slice(0, 600);
}

export function sceneImage(settings, puzzle) {
  const setting = settingOf(puzzle);
  const about = paintable(puzzle.story.paragraphs.slice(0, -1).join(' '));
  const prompt = `Wide establishing shot of ${setting}.${about ? ` What is happening: ${about}` : ''} Show the place and mood, with any people as small whole figures in the middle distance, each drawn complete from head to feet, nobody cut off by the edge of the picture, and a clear open sky across the top.`;
  // v3: "no faces in close-up" made the model paint people without heads, so
  // pictures from v2 are painted again with the new words.
  // v4: crowds came out with broken faces (PZ-GF9FZXH4); v5: place names were
  // painted as misspelled signs (PZ-9RCRCYYH). The server now asks
  // for a few whole people, so scenes are painted again.
  return cached(`${storyKey(puzzle)}|scene-v5`, () => serverPicture(prompt, 'scene'));
}

export function portraitImage(settings, puzzle, name) {
  const setting = settingOf(puzzle);
  const role = (puzzle.cast && puzzle.cast.one) || 'character';
  const g = genderOf(name);
  // The face shows their personality: a grumpy chef frowns, a cheerful one beams.
  const who = profileOf(name);
  const prompt = `Head-and-shoulders portrait of a ${who.label.toLowerCase()} ${g === 'f' ? 'woman' : 'man'} who ${who.about}, a ${role}, in ${setting}, looking at the viewer, an expression that shows their personality, plain softly lit background, centered, one person only.`;
  return cached(`${puzzle.theme.id}|${(puzzle.topic && puzzle.topic.id) || ''}|${role}|${name}|${g}|${who.personality}|portrait-v2`, () => serverPicture(prompt, 'portrait'));
}

// An AI portrait painted for one of the game's own characters in the admin
// dashboard (cast.js). It comes from the game's server and is kept on this
// device; c.portrait is a path on the server that changes when it is repainted.
export function characterImage(c) {
  if (!CLOUD_URL || !c || !/^\/v1\/characters\/[\w-]+\/portrait\?v=[\w-]+$/.test(c.portrait || '')) return Promise.reject(new Error('No AI portrait.'));
  return cached(`character|${c.portrait}`, async () => {
    const res = await fetch(`${CLOUD_URL}${c.portrait}`);
    if (!res.ok) throw new Error(`${res.status}`);
    return res.blob();
  });
}

// ---------------------------------------------------------------------------
// Voice
// ---------------------------------------------------------------------------
let current = null;

function hashOf(text) { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

// Each character has their own voice, chosen to suit their personality and
// matching their portrait: a woman's voice for Clara, a man's for Hugo (see
// castbook.js and gender.js).

// Pick the most natural American English voice the computer has. Windows 11
// and Edge include "Natural" voices such as Aria, Jenny, Guy and Ava.
function deviceVoice(seed, narrator, who = '') {
  const voices = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  if (!i18n.isEnglish()) {
    // The player's language: any voice for it, natural ones first.
    const base = i18n.speechTag().split('-')[0].toLowerCase();
    const mine = voices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-').split('-')[0] === base);
    const nat = mine.filter((v) => /natural|neural|online|premium|enhanced/i.test(v.name));
    const pick = nat.length ? nat : mine;
    return pick.length ? pick[seed % pick.length] : null;
  }
  const us = voices.filter((v) => /^en[-_]US/i.test(v.lang || ''));
  let pool = us.length ? us : voices.filter((v) => /^en/i.test(v.lang || ''));
  const natural = pool.filter((v) => /natural|neural|online|premium|enhanced/i.test(v.name));
  if (natural.length) pool = natural;
  if (narrator) {
    // American male storytellers (Windows Natural voices, then macOS).
    const storyteller = pool.find((v) => /\b(guy|andrew|brian|christopher|eric|davis|roger|steffan|tony|jason|alex|aaron|fred)\b/i.test(v.name));
    if (storyteller) return storyteller;
  }
  const female = /\b(aria|jenny|ava|emma|michelle|ana|samantha|zira|susan|allison|nancy|sara|jane|libby|sonia|victoria|joanna|salli|kendra|kimberly|ivy|amber|ashley|monica|elizabeth|cora|jessa|ellie|serena|ruth|danielle|google us english)\b/i;
  const sub = narrator ? [] : genderOf(who) === 'f' ? pool.filter((v) => female.test(v.name)) : pool.filter((v) => !female.test(v.name));
  if (sub.length) pool = sub;
  return pool.length ? pool[seed % pool.length] : null;
}

// Free natural voices that run on this computer (Kokoro, Apache-2.0). The
// model downloads once from Hugging Face (about 90 MB) and then works offline.
// Each character's Kokoro voice and pace come from castbook.js.
const KOKORO_NARRATOR = 'am_michael'; // American male
let kWorker = null;
let kSeq = 0;
const kCalls = new Map();
let kProgress = null;
function kokoro(msg, transfer) {
  if (!kWorker) {
    kWorker = new Worker(new URL('../kokoro-worker.js', import.meta.url), { type: 'module' });
    kWorker.onmessage = ({ data }) => {
      if (data.type === 'progress') { if (kProgress) kProgress(data); return; }
      const call = kCalls.get(data.id);
      if (!call) return;
      kCalls.delete(data.id);
      if (data.ok) call.resolve(data); else call.reject(new Error(data.error || 'Voice failed'));
    };
    kWorker.onerror = (e) => { for (const c of kCalls.values()) c.reject(new Error(e.message || 'Voice worker failed')); kCalls.clear(); kWorker = null; };
  }
  const id = ++kSeq;
  return new Promise((resolve, reject) => { kCalls.set(id, { resolve, reject }); kWorker.postMessage({ ...msg, id }, transfer || []); });
}
export const kokoroReady = (settings) => !!settings.kokoroReady;
// Download (first time) and load the model, once, however many callers ask.
// onProgress gets 0..1. While it runs, speech waits for it rather than
// falling back to the computer's robotic voices.
let kLoad = null;
let kShare = 0;
const kListeners = new Set();
export const kokoroLoading = () => !!kLoad;
export const kokoroProgress = () => kShare;
export function kokoroDownload(onProgress) {
  if (onProgress) kListeners.add(onProgress);
  if (!kLoad) {
    const files = new Map();
    kProgress = (p) => {
      if (p.file && p.total) files.set(p.file, [p.loaded || 0, p.total]);
      let done = 0, all = 0;
      for (const [l, t] of files.values()) { done += l; all += t; }
      if (all) { kShare = Math.min(1, done / all); for (const f of kListeners) f(kShare); }
    };
    kLoad = kokoro({ type: 'load' }).then(() => true).finally(() => { kProgress = null; kLoad = null; kListeners.clear(); });
  }
  return kLoad;
}
// Voices that don't ship with the game download once; until then (or
// offline) the stand-in voice speaks.
async function kokoroTts(text, voice, speed = 1, standIn = voice) {
  const { wav, voice: used } = await kokoro({ type: 'speak', text, voice, speed, standIn });
  const blob = new Blob([wav], { type: 'audio/wav' });
  if (used && used !== voice) blob.standIn = true;
  return blob;
}

// What gets spoken: plain sentences only. Stage directions, bracketed notes,
// markdown and emoji are removed so no voice reads them out.
export function cleanSpeech(text) {
  return String(text || '')
    .replace(/\[[^\]]*\]|\{[^}]*\}|<[^>]*>/g, ' ')
    .replace(/\((?:clue|note|aside|pause|whisper|sigh|laughs?|beat)[^)]*\)/gi, ' ')
    .replace(/^\s*(?:note|narrator|stage direction)s?\s*:\s*/gim, '')
    .replace(/[*_#`~|>]+/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}
// Clock times as English words: '9:45 PM' -> 'nine forty-five PM', '10:00 PM'
// -> 'ten PM'. Some voices (Kokoro among them) read '10:00' as 'ten zero zero'.
// Other languages keep the digits, minus a ':00', since the words are English.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { 2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty' };
export function clockWords(h, m, ap) {
  h = Number(h); m = Number(m);
  let w = h < 20 ? ONES[h] : `twenty${h > 20 ? `-${ONES[h - 20]}` : ''}`;
  if (m === 0) w += ap ? '' : h > 12 ? ' hundred' : " o'clock";
  else if (m < 10) w += ` oh ${ONES[m]}`;
  else if (m < 20) w += ` ${ONES[m]}`;
  else w += ` ${TENS[Math.floor(m / 10)]}${m % 10 ? `-${ONES[m % 10]}` : ''}`;
  return ap ? `${w} ${ap.toUpperCase()}M` : w;
}
const CLOCK = /\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*([AaPp])(?:\.[Mm](?:\.(?!\s+[A-Z]|\s*$))?|[Mm]\b))?/g;
function sayTimes(t) {
  if (i18n.isEnglish()) return t.replace(CLOCK, (_, h, m, ap) => clockWords(h, m, ap));
  return t.replace(/\b(\d{1,2}):00\s*([AP])\.?M\.?\b/g, '$1 $2M');
}

// Spoken forms for things voices tend to stumble on: times, ranges, symbols,
// abbreviations and all-caps words. Punctuation is kept so voices pause there.
const SPOKEN = [
  [/\b([AP])\.M\.(?=\s+[A-Z]|\s*$)/g, '$1M.'],
  [/\b([AP])\.M\./g, '$1M'],
  [/(\d)\s*[-–]\s*(\d)/g, '$1 to $2'],
  [/\s*[—–]\s*|\s+-\s+/g, ', '],
  [/\.{3}|…/g, '. '],
  [/\s*&\s*/g, ' and '],
  [/(\d)\s*%/g, '$1 percent'],
  [/(\d)\s*[x×]\s*(\d)/g, '$1 by $2'],
  [/#\s?(\d)/g, 'number $1'],
  [/\bMr\.\s/g, 'Mister '],
  [/\bMrs\.\s/g, 'Missus '],
  [/\bMs\.\s/g, 'Miz '],
  [/\bDr\.\s(?=[A-Z])/g, 'Doctor '],
  [/\bSt\.\s(?=[A-Z])/g, 'Saint '],
  [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'],
  [/\betc\./gi, 'and so on.'],
  [/\bvs\.?\s/gi, 'versus '],
  [/\b(\w+)\/(\w+)\b/g, '$1 or $2'],
  [/\b(?!(?:AM|PM|TV|DJ|OK|UK|USA|UFO|DNA|VIP|CEO|SOS|FBI|CIA)\b)([A-Z])([A-Z]{2,})\b/g, (m, a, b) => a + b.toLowerCase()],
  // A plural possessive ("the judges' table") loses its apostrophe: voices
  // read the trailing mark as a closing quote and stop as if the sentence
  // ended (player report: "judges'... table"). It sounds the same without it.
  [/(?<!['‘]\w*)(\ws)['’](?=\s+\w)/g, '$1'],
  // A scale, sign or clock that "read" a value is the past tense ("The
  // shelter scale read 12 pounds."): said "red", not "reed" (player report
  // PZ-4W26P5V8). "Read the clues" stays as it is.
  [/\b(scales?|station|meters?|gauges?|clocks?|signs?|thermometers?|displays?|boards?|tags?|labels?|dials?|counters?|odometers?|speedometers?|timers?|screens?|readouts?|receipts?|notes?|cards?)\s+read\b/gi, '$1 red'],
  // Words voices spell out or say wrong, written the way they sound: "Hmph"
  // is a grunt, not the letters H-M-P-H, and the name Rollie sounds like the
  // city Raleigh (player reports PZ-7D4RJ2GF, PZ-FAXSH5QD). "Hmmf" was still
  // spelled out letter by letter, so the grunt is said "Hmm" (PZ-C9TJ9GWP).
  [/\bHmph\b/g, 'Hmm'],
  [/\bhmph\b/g, 'hmm'],
  [/\bRollie\b/g, 'Rawlee'],
  // "Seat" right before a number ("Seat 2") came out as "see-at 2", though the
  // word alone was fine; spelled "Seet" it is always one sound (PZ-EBUPXW4S).
  [/\b([Ss])eat(s?) (?=\d)/g, '$1eet$2 '],
  // "Hooray" read with the stress on "hoo"; "Hurray" puts it on "ray"
  // (player report PZ-QMMMF2S3).
  // The name Basil is said "BAZ-il", the herb "BAY-zil" (player report
  // PZ-U6CKDC7M). The herb comes after words like "the" or "added"; the name
  // stands alone ("Basil sat by the window", "Ada, Basil and Clara").
  [/(?<!\b(?:the|The|a|added|planted|fresh|some|with|of|Saint|St\.) )\bBasil\b/g, 'Bazzle'],
  // The name Bea is said "Bee", not "Bay-uh" (player report PZ-94C347EF).
  [/\bBea\b/g, 'Bee'],
  // The name Levon is said "LEE-vohn" (player report PZ-QJ9EWZAF).
  [/\bLevon\b/g, 'Lee-vohn'],
  [/\bHooray\b/g, 'Hurray'],
  [/\bhooray\b/g, 'hurray'],
  [/\(([^)]*)\)/g, ', $1,'],
  [/,\s*([.,!?;:])/g, '$1'],
  [/\s{2,}/g, ' '],
];
export function speechText(text) {
  let t = sayTimes(cleanSpeech(text));
  for (const [re, to] of SPOKEN) t = t.replace(re, to);
  return t.trim();
}

// Short first piece so speech starts fast, then larger pieces.
export function speechChunks(text) {
  const sentences = text.split(/(?<=[.!?]["”’)]?)\s+/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  let buf = '';
  for (const s of sentences) {
    const limit = out.length ? 260 : 30;
    if (buf && buf.length >= limit) { out.push(buf); buf = s; } else if (buf && buf.length + s.length > 260) { out.push(buf); buf = s; } else buf = buf ? `${buf} ${s}` : s;
  }
  if (buf) out.push(buf);
  return out;
}

// Captions: every spoken line is also shown as words on screen (app.js
// listens for 'flg-caption'; detail null clears it).
function caption(who, text) {
  try { window.dispatchEvent(new CustomEvent('flg-caption', { detail: who ? { who, text } : null })); } catch (e) { /* no window */ }
}

export function stopSpeaking() {
  speakToken++;
  caption(null);
  if (current) { try { current.pause(); } catch (e) { /* ignore */ } current = null; }
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
}
let speakToken = 0;

// The service that will speak, with its voice and a clip maker. Falls back
// from the chosen service to the others that are set up, then the device.
// Free natural voices from the game's own service (server/src/learn.js), for
// players without a Google key. When the day's free clips run out, speech
// moves to the Kokoro voices on this device until tomorrow.
let cloudOffUntil = 0;
const cloudVoicesReady = () => !!CLOUD_URL && feature('voices') && Date.now() > cloudOffUntil;
async function cloudTts(text, voice, style = '') {
  const res = await fetch(`${CLOUD_URL}/v1/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice, lang: i18n.speechTag(), ...(style ? { style } : {}) }) });
  if (!res.ok) {
    // Used up for today (or not set up): rest until the next day, or an hour on other errors.
    cloudOffUntil = Date.now() + (res.status === 429 || res.status === 503 ? 3600 * 1000 * 6 : 3600 * 1000);
    let msg = `${res.status}`;
    try { msg = (await res.json()).error || msg; } catch (e) { /* keep status */ }
    const err = new Error(msg);
    err.fallback = 'kokoro';
    throw err;
  }
  return res.blob();
}

// The admin dashboard picks where voices come from (settings.voiceProvider):
// 'server' tries the server's voices (Gemini, then Google Cloud Chirp 3 HD),
// then Kokoro, then the device;
// 'kokoro' starts with Kokoro; 'device' uses only the device's own voices.
function voicePlan(settings, puzzle, who) {
  // The game's own characters (cast.js) keep the voices chosen for them, in
  // every theme, and one of them may tell the story instead of the narrator.
  const own = who === 'narrator' ? narratorOf(puzzle) : characterOf(puzzle, who);
  if (own) return ownVoicePlan(settings, own);
  const seed = hashOf(`${puzzle.theme.id}:${who}`);
  const narr = who === 'narrator';
  const source = settings.voiceProvider || 'server';
  if (source === 'device') return { seed, kind: 'device' };
  // In another language: Gemini's voices speak it; Kokoro's are English only,
  // so the device's own voice for that language reads instead.
  const other = !i18n.isEnglish();
  if (source === 'server' && !settings.noServerVoices && cloudVoicesReady()) {
    const voice = narr ? 'Charon' : profileOf(who).voice.gemini; // Charon: male, steady
    return { seed, kind: 'cloud', gap: 80, key: `g2|${voice}`, make: (t, st) => cloudTts(t, voice, st) };
  }
  if (!other && (kokoroReady(settings) || kokoroLoading())) {
    const v = narr ? { kokoro: KOKORO_NARRATOR, pace: 0.94, standIn: KOKORO_NARRATOR } : profileOf(who).voice;
    return { seed, kind: 'kokoro', gap: 220, key: `k3|${v.kokoro}|${v.pace}`, make: (t, st) => kokoroTts(t, v.kokoro, v.pace * pace(st), v.standIn) };
  }
  return { seed, kind: 'device' };
}
// The server voices a character made in the admin dashboard can have
// (server/src/characters.js VOICES.gemini).
const GEMINI_F = ['Kore', 'Aoede', 'Leda', 'Zephyr', 'Callirrhoe'];
const GEMINI_M = ['Puck', 'Charon', 'Fenrir', 'Orus', 'Enceladus', 'Iapetus', 'Umbriel'];
function ownVoicePlan(settings, c) {
  const seed = hashOf(`character:${c.id}`);
  const v = c.voice || {};
  const source = settings.voiceProvider || 'server';
  const device = { seed, kind: 'device', speaker: c.name };
  if (source === 'device') return device;
  if (source === 'server' && !settings.noServerVoices && cloudVoicesReady() && GEMINI_F.concat(GEMINI_M, ['Charon']).includes(v.gemini)) {
    return { seed, kind: 'cloud', gap: 80, speaker: c.name, key: `g2|${v.gemini}`, make: (t, st) => cloudTts(t, v.gemini, st) };
  }
  if (i18n.isEnglish() && (kokoroReady(settings) || kokoroLoading()) && /^a[fm]_[a-z]+$/.test(v.kokoro || '')) {
    const speed = Math.min(1.2, Math.max(0.8, Number(v.speed) || 1));
    return { seed, kind: 'kokoro', gap: 220, speaker: c.name, key: `k2|${v.kokoro}|${speed}`, make: (t, st) => kokoroTts(t, v.kokoro, speed * pace(st)) };
  }
  return device;
}
// Which voice would speak right now: 'cloud', 'kokoro' or 'device'.
export const voiceKind = (settings, puzzle, who = 'narrator') => voicePlan(settings, puzzle, who).kind;
// Hushed delivery for story moments (beats.js WHISPERS): 'soft' is a quiet,
// slower reading, 'whisper' a slow whisper. Server and Kokoro clips for a
// whisper are turned into real whispers on this device (whisper.js).
const PACE = { soft: 0.95, whisper: 0.82 };
const pace = (style) => PACE[style] || 1;
const clip = (plan, text, style = '') => cached(`voice|${plan.key}${style ? `|${style}` : ''}|${hashOf(text)}|${text.length}`, async () => {
  const blob = await plan.make(text, style);
  if (style !== 'whisper') return blob;
  const out = await whisperBlob(blob);
  if (blob.standIn) out.standIn = true;
  return out;
});

// Start making the first clip early (for example when a puzzle opens), so
// pressing Read aloud plays at once.
export function warmVoice(settings, puzzle, who, text) {
  const plan = voicePlan(settings, puzzle, who);
  if (plan.kind === 'device' || !i18n.isEnglish()) return;
  const first = speechChunks(speechText(text))[0];
  if (first) clip(plan, first).catch(() => {});
}

function playBlob(blob, volume, token) {
  return new Promise((resolve, reject) => {
    if (token !== speakToken) { resolve(false); return; }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.volume = volume;
    current = audio;
    const done = (ok) => { URL.revokeObjectURL(url); if (current === audio) current = null; resolve(ok); };
    audio.onended = () => done(true);
    // Browsers fire 'pause' just before 'ended' when a clip finishes, so only
    // a pause before the end means the player stopped it.
    audio.onpause = () => { if (!audio.ended) done(false); };
    audio.play().catch((e) => { URL.revokeObjectURL(url); reject(e); });
  });
}
function speakDevice(text, seed, who, volume, token, style = '') {
  if (!window.speechSynthesis || token !== speakToken) return Promise.resolve(false);
  const v = deviceVoice(seed, who === 'narrator', who);
  // One utterance per sentence gives a natural pause between sentences.
  const parts = text.split(/(?<=[.!?]["”’)]?)\s+/).filter(Boolean);
  return new Promise((resolve) => {
    // Some browsers never report the end of speech; don't wait forever.
    const timer = setTimeout(() => resolve(token === speakToken), 4000 + text.length * 120);
    const end = () => { clearTimeout(timer); resolve(token === speakToken); };
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      if (v) u.voice = v;
      u.lang = (v && v.lang) || i18n.speechTag();
      const own = who === 'narrator' ? null : profileOf(who).voice;
      u.rate = (own ? own.rate : 0.92) * pace(style);
      u.pitch = (own ? own.pitch : 1) * (style === 'whisper' ? 0.85 : 1);
      u.volume = volume;
      if (i === parts.length - 1) u.onend = u.onerror = end;
      speechSynthesis.speak(u);
    });
    if (!parts.length) end();
  });
}

// who: a character's name, or 'narrator'. Resolves when speech ends.
// whisper: the words at the end of `text` to whisper (beats.js whisperPart).
// The words before them are read softly, then a pause, then the whisper.
export async function speak(settings, puzzle, who, text, { volume = 1, whisper = '' } = {}) {
  stopSpeaking();
  const token = speakToken;
  const at = whisper ? String(text).lastIndexOf(whisper) : -1;
  if (at < 0) { await say(settings, puzzle, who, text, volume, token); if (token === speakToken) caption(null); return; }
  const lead = text.slice(0, at).trim();
  if (lead) {
    if (!(await say(settings, puzzle, who, lead, volume * 0.85, token, 'soft'))) return;
    await new Promise((r) => setTimeout(r, 700));
  }
  if (token === speakToken) await say(settings, puzzle, who, whisper, volume * 0.75, token, 'whisper');
  if (token === speakToken) caption(null);
}

// Several speakers in turn, for example every clue told by its witness.
// lines: [{ who, text }]. onLine(i) is called as each line starts, and with
// -1 at the end. Resolves true when every line was spoken, false if stopped.
export async function speakLines(settings, puzzle, lines, { volume = 1, onLine } = {}) {
  stopSpeaking();
  const token = speakToken;
  for (let i = 0; i < lines.length; i++) {
    if (token !== speakToken) return false;
    if (onLine) onLine(i);
    if (!(await say(settings, puzzle, lines[i].who, lines[i].text, volume, token, '', lines[i].translated))) break;
  }
  const finished = token === speakToken;
  if (finished) caption(null);
  if (onLine) onLine(-1);
  return finished;
}

// Speaks one text with one voice. If a natural voice fails partway, the rest
// is read by the next voice that works, so no words are skipped.
// Resolves true when the whole text was spoken, false if stopped.
// translated: the text is already in the player's language (the checked
// clues, clue-lang.js), so it is not translated again.
async function say(settings, puzzle, who, text, volume, token, style = '', translated = false) {
  caption(who, text);
  let clean = speechText(text);
  if (!i18n.isEnglish() && !translated) {
    clean = speechText(await i18n.t(clean));
    if (token !== speakToken) return false;
  }
  const plan = voicePlan(settings, puzzle, who);
  const speaker = plan.speaker || who;
  if (plan.kind === 'device') return speakDevice(clean, plan.seed, speaker, volume, token, style);
  if (plan.kind === 'kokoro' && kokoroLoading()) {
    try { await kokoroDownload(); } catch (e) { return speakDevice(clean, plan.seed, speaker, volume, token, style); }
    if (token !== speakToken) return false;
  }
  const parts = speechChunks(clean);
  // Make the next piece while the current one plays.
  const jobs = parts.map(() => null);
  const job = (i) => { if (i < parts.length && !jobs[i]) { jobs[i] = clip(plan, parts[i], style); jobs[i].catch(() => {}); } return jobs[i]; };
  const rest = (i) => parts.slice(i).join(' ');
  for (let i = 0; i < parts.length; i++) {
    if (token !== speakToken) return false;
    let blob;
    try {
      blob = await job(i);
      job(i + 1);
    } catch (e) {
      if (token !== speakToken) return false;
      if (plan.kind === 'cloud') return say({ ...settings, noServerVoices: true }, puzzle, who, rest(i), volume, token, style);
      console.warn('Natural voice unavailable, using device voice:', e.message);
      return speakDevice(rest(i), plan.seed, speaker, volume, token, style);
    }
    try {
      if (!(await playBlob(blob, volume, token))) return false;
      // A short breath between sentences, as a reader would take.
      if (plan.gap && i < parts.length - 1) await new Promise((r) => setTimeout(r, plan.gap));
    } catch (e) {
      if (token !== speakToken || (e && e.name === 'NotAllowedError')) return false;
      console.warn('Voice clip did not play, using device voice:', e && e.message);
      return speakDevice(rest(i), plan.seed, speaker, volume, token, style);
    }
  }
  return token === speakToken;
}
