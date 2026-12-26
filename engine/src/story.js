// Storyline builder: scene, cast, goal, and the ending revealed on solve.
import { factFor } from './story-facts.js';
import { cap, joinList } from './language.js';
import { isNeutral } from './neutral.js';
import { countWords, parseStoryId, PART_KINDS, partKey, checkStoryPart } from './story-parts.js';

// The story-part helpers moved to story-parts.js; they are still exported here.
export { countWords, parseStoryId, PART_KINDS, partKey, checkStoryPart };

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

// A storyline is one choice of each part kind (see storylines.js and
// topics.js). Its id starts with the story key (the theme, plus the topic for
// any topic with its own story parts) and records those choices, e.g.
// "mystery|t2|o1|i3|m0|lroom.1|e4" or "holiday/halloween|t0|o5|i2|m1|lcostume.0|e3".
const PART_WEIGHTS = { t: 1, o: 3, i: 3, m: 1, l: 1, e: 2 };

function makeId(key, c) {
  return `${key}|t${c.adj}|o${c.o}|i${c.i}|m${c.m}|l${c.leadCat}.${c.lead}|e${c.e}`;
}

// Story parts a player wrote (or approved from the AI story writer) join the
// built-in ones. A built-in part's key is its index; an added part's key is
// "x" plus a hash of its text, so story ids stay the same whatever order the
// added parts are stored in, and a story built from them is never repeated.
// Added parts are keyed by story key: the theme id for the theme's classic
// topic, or "theme/topic" for one topic only (e.g. "holiday/halloween").
// Parts added for a whole theme were written for its classic setting, so
// they join only the classic topic's stories; a topic uses parts added for it.
function scenarioParts(scenario, extra) {
  const S = scenario.story;
  const adds = extra && extra[scenario.key] ? [extra[scenario.key]] : [];
  const out = { adjs: S.adjs, leads: S.leads };
  for (const kind of Object.keys(PART_KINDS)) {
    const list = S[kind].map((value, i) => ({ key: String(i), value }));
    const seen = new Set();
    for (const add of adds) {
      for (const value of add[kind] || []) {
        if (!checkStoryPart(kind, value).ok) continue;
        const key = partKey(kind, value);
        if (!seen.has(key)) { seen.add(key); list.push({ key, value }); }
      }
    }
    out[kind] = list;
  }
  return out;
}

// Pick a storyline that has never been used, preferring ones that share the
// fewest parts with recently used storylines. prefs ({ o: { key: weight } },
// weights -1 to 1) leans toward parts the player liked and away from ones they
// did not; it never brings back a used storyline.
export function pickStoryline(rng, scenario, leadCat, usedStories = [], { extraParts, prefs } = {}) {
  const S = scenarioParts(scenario, extraParts);
  const key = scenario.key;
  // The mix-up part is no longer shown (Bobby, 2026-12-05: less "what got
  // mixed up"), so two ids that differ only in it read the same. Compare
  // stories without it, so a story a player has read is never shown again.
  const visible = (id) => String(id).replace(/\|m[^|]*/, '');
  const used = new Set(usedStories.map(visible));
  const firstMishap = S.mishaps[0].key;
  const recent = usedStories.slice(-300).map(parseStoryId).filter((u) => u.key === key);
  const random = () => ({
    adj: rng.int(S.adjs.length), o: rng.pick(S.openings).key,
    i: rng.pick(S.incidents).key, m: firstMishap, leadCat, lead: rng.int(S.leads[leadCat].length),
    e: rng.pick(S.endings).key,
  });
  const liking = prefs && Object.keys(prefs).length ? prefs : null;
  // Shuffle, never step (Bobby, 2026-12-08: back-to-back puzzles read like
  // one story told in steps). Each part kind stays out of the next few
  // stories after it is used: about half its list, so a part comes back only
  // after a good spread of others, and the rest are picked at random, so the
  // parts never settle into a fixed rotation. A part the player liked never
  // jumps this queue.
  const sizes = { t: S.adjs.length, o: S.openings.length, i: S.incidents.length, l: S.leads[leadCat].length, e: S.endings.length };
  const gap = (k) => Math.min(8, Math.max(1, Math.floor((sizes[k] - 1) / 2)));
  const overlap = (c) => {
    const parts = { t: String(c.adj), o: String(c.o), i: String(c.i), l: `${c.leadCat}.${c.lead}`, e: String(c.e) };
    let score = 0;
    recent.forEach((u, idx) => {
      const back = recent.length - idx; // 1 = the story just before this one
      for (const k in parts) {
        if (u[k] !== parts[k]) continue;
        const fresh = back <= gap(k) && sizes[k] > 1;
        score += PART_WEIGHTS[k] * (fresh ? (k === 'o' || k === 'i' ? 1000 : 100) : 1);
      }
    });
    if (liking) for (const k in parts) score -= 4 * PART_WEIGHTS[k] * Math.max(-1, Math.min(1, (liking[k] && liking[k][parts[k]]) || 0));
    return score;
  };
  let best = null, bestScore = Infinity;
  for (let n = 0; n < 400; n++) {
    const c = random();
    const id = makeId(key, c);
    if (used.has(visible(id))) continue;
    const sc = overlap(c);
    if (sc < bestScore) { best = { ...c, id }; bestScore = sc; }
    if (sc === 0 && !liking) break;
  }
  if (best) return finish(S, best);
  // Random picks all hit used storylines: try every combination, in a
  // shuffled order so the last few stories of a topic do not march through
  // the parts one after another.
  const order = (n) => rng.shuffle([...Array(n).keys()]);
  for (const e of order(S.endings.length).map((x) => S.endings[x]))
    for (const lead of order(S.leads[leadCat].length))
      for (const i of order(S.incidents.length).map((x) => S.incidents[x]))
        for (const o of order(S.openings.length).map((x) => S.openings[x]))
          for (const adj of order(S.adjs.length)) {
            const c = { adj, o: o.key, i: i.key, m: firstMishap, leadCat, lead, e: e.key };
            const id = makeId(key, c);
            if (!used.has(visible(id))) return finish(S, { ...c, id });
          }
  throw new Error(`Every ${scenario.theme.name} / ${scenario.topic.name} storyline for this goal has been used. Choose another topic.`);
}

function finish(S, c) {
  const get = (kind, key) => S[kind].find((p) => p.key === key).value;
  return { ...c, parts: { opening: get('openings', c.o), incident: get('incidents', c.i), mishap: get('mishaps', c.m), ending: get('endings', c.e) } };
}

// model: built puzzle model (see generator); goal: { cat, item }.
//
// A story reads in the order a person tells one (Bobby, 2026-12-05):
//   1. The setting and who is there: the opening, then the cast by name.
//   2. What happened, and the one fact that links it to the grid (the lead).
//   3. The column notes, if any (which way the numbers run).
//   4. The job: match everyone with this puzzle's own categories, then answer
//      the big question about the event.
// Every story is built from the puzzle in front of it (its cast, its
// categories and its goal item), then vetted (vetStory). A storyline that
// fails the vetting is set aside and another is tried, so a player only ever
// reads a story that checks out against their grid.
// neutral: a storyline that mentions alcohol, gambling or pork (neutral.js)
// counts as a problem, so another one is told.
export function buildStory({ rng, scenario, goal, model, L, customTitle, usedStories = [], extraParts, storyPrefs, facts = true, neutral = false }) {
  const skipped = [];
  let best = null;
  for (let tries = 0; tries < 12; tries++) {
    let story;
    try {
      story = writeStory({ rng, scenario, goal, model, L, customTitle, usedStories: [...usedStories, ...skipped], extraParts, storyPrefs, facts });
    } catch (err) {
      if (best) break;
      throw err;
    }
    const problems = vetStory(story, { scenario, model, goal });
    if (neutral && !isNeutral(storyWords(story, model))) problems.push('mentions alcohol, gambling or pork');
    if (!problems.length) return story;
    if (!best || problems.length < best.problems.length) best = { story, problems };
    skipped.push(story.id);
  }
  return best.story;
}

// The story's own words, without the cast's names (a character may be called
// Brandy or Sherry).
function storyWords(story, model) {
  let text = [story.title, story.text, story.goalQuestion, story.ending, story.prize].filter(Boolean).join(' ');
  for (const n of (model.cats && model.cats[0] && model.cats[0].labels) || []) text = text.split(n).join(' ');
  return text;
}

// Title words that fit any event, because they describe what happened rather
// than the thing itself: "The Curious Puppy", never "The Fresh Puppy" or "The
// Noisy Old Banner" (player reports PZ-B5QD62EQ, PZ-BEH98H98, Bobby
// 2026-12-20: only adjectives that fit the event). A topic word that does not
// fit is swapped for one of the topic's words that does, else a general one.
// The story id keeps its number, so a story read before is still never shown.
export const TITLE_WORDS = new Set(('Amazing Bewildering Big Bold Brave Brilliant Busy Charming Cheerful Clever '
  + 'Cryptic Cunning Curious Daring Dazzling Epic Fabulous Famous Fearless Festive Final First Friendly Glorious '
  + 'Grand Great Happy Heartfelt Heroic Hidden Historic Hopeful Impossible Incredible Jolly Joyful Last-Minute '
  + 'Last-Second Legendary Long-Awaited Lucky Magical Marvelous Merry Mighty Mischievous Mixed-Up Mysterious '
  + 'Neighborly Peculiar Perfect Playful Proud Puzzling Remarkable Secret Special Strange Super Surprising '
  + 'Thrilling Tricky Unforgettable Wacky Welcome Wonderful Wondrous Topsy-Turvy Spooky Eerie Creepy Haunted '
  + 'Phantom Cursed Bewitched Enchanted Frightful Midnight Late-Night Saturday Overnight Thankful Grateful '
  + 'Romantic Royal Noble Valiant Daring Heavenly Celestial Cosmic Galactic Unexpected').split(' '));
const GENERAL_TITLE_WORDS = ['Curious', 'Mysterious', 'Puzzling', 'Surprising', 'Remarkable', 'Peculiar', 'Clever', 'Secret', 'Unexpected', 'Great'];
export function titleAdj(adjs, i) {
  const own = adjs[i];
  if (TITLE_WORDS.has(own)) return own;
  const fit = adjs.filter((a) => TITLE_WORDS.has(a));
  const list = [...fit, ...GENERAL_TITLE_WORDS.filter((a) => !fit.includes(a))];
  // Swapped words start after the topic's own, so the same word is not picked
  // for every swapped slot.
  return list[(i + fit.length) % list.length];
}

function writeStory({ rng, scenario, goal, model, L, customTitle, usedStories, extraParts, storyPrefs, facts }) {
  const { N, cats } = model;
  const S = scenario.story;
  const cast = scenario.cast;
  const names = cats[0].labels;
  const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  // Capitalize the start of every sentence (a part may begin with {prize}).
  const capFirst = (t) => t.replace(/(^\W*|[.!?]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase());

  const pick = pickStoryline(rng, scenario, cats[goal.cat].id, usedStories, { extraParts, prefs: storyPrefs });
  const incident = pick.parts.incident;
  const goalItem = goal.cat * N + goal.item;
  const winnerEntity = model.sol[goal.cat].indexOf(goal.item);
  const winner = names[winnerEntity];
  const fact = `${winner} ${L.pos(goalItem)}`;
  const n = NUMBER_WORDS[N] || String(N);
  const vars = {
    n, N: cap(n), many: cast.many, one: cast.one,
    x: L.label(goalItem), prize: incident.prize, winner, Fact: cap(fact), fact,
  };
  const say = (t) => capFirst(fill(t, vars)).replace(/\s+/g, ' ').trim();

  // 1. Where we are and who is there.
  const setting = `${say(pick.parts.opening)} The ${cast.many} are ${joinList(names)}.`;
  // 2. What happened, then the fact that ties it to the grid. The old
  // "why the facts got mixed up" line is left out: the clues speak for
  // themselves.
  const lead = say(S.leads[pick.leadCat][pick.lead]);
  const event = say(incident.text);
  // 4. What to do, in this puzzle's own words, ending on one clear question.
  const catNames = cats.slice(1).map((c) => c.name.toLowerCase());
  const question = `Who ${L.pos(goalItem)}?`;
  // The goal question ties the grid fact back to the event, so a story about
  // a song request never ends on an unexplained "who ordered the Tacos?".
  const task = `Use the clues to match each ${cast.one} with their ${joinList(catNames)}. Then answer the big question about ${incident.prize}: who ${L.pos(goalItem)}?`;
  const ending = say(pick.parts.ending);
  // 3. Category notes explain what a column means and which way its numbers
  // run ("rank 1 is the lowest rank"). They are rules, not scene, so they
  // sit apart from the word count.
  // {low} and {high} are the smallest and biggest values this puzzle uses.
  const notes = cats.slice(1).filter((c) => c.note).map((c) => capFirst(fill(c.note, { ...vars, low: c.labels[0], high: c.labels.at(-1) })));

  // A true fact about the setting (story-facts.js), chosen to match this
  // puzzle's own categories and never naming anything in its grid. Picked from
  // a hash of the story id, so it uses none of the puzzle's random numbers.
  const setFact = facts && scenario.theme && scenario.topic
    ? factFor(`${scenario.theme.id}/${scenario.topic.id}`, { cats: cats.map((c) => c.id), labels: [...cats.flatMap((c) => c.labels), ...(scenario.names || [])], seed: pick.id })
    : null;
  const opening = setFact ? `${setting} ${setFact.text}` : setting;
  let paragraphs = [opening, `${event} ${lead}`, task];
  // Guideline: the story sets the scene in under 150 words. The task already
  // names the goal fact, so the fact and then the lead are the lines that can go.
  let usedFact = setFact;
  if (setFact && countWords(paragraphs.join(' ')) >= 150) { paragraphs = [setting, `${event} ${lead}`, task]; usedFact = null; }
  if (countWords(paragraphs.join(' ')) >= 150) paragraphs = [setting, event, task];
  const wordCount = countWords(paragraphs.join(' '));
  if (notes.length) paragraphs = [...paragraphs.slice(0, -1), notes.join(' '), paragraphs.at(-1)];

  return {
    id: pick.id,
    title: customTitle || `The ${titleAdj(S.adjs, pick.adj)} ${incident.name}`,
    paragraphs,
    text: paragraphs.join('\n\n'),
    goalQuestion: question,
    goalAnswer: { cat: 0, item: winnerEntity },
    ending,
    notes,
    wordCount,
    prize: incident.prize,
    ...(usedFact ? { fact: { text: usedFact.text, source: usedFact.source } } : {}),
    parts: { t: String(pick.adj), o: pick.o, i: pick.i, m: pick.m, l: `${pick.leadCat}.${pick.lead}`, e: pick.e },
  };
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, word) => new RegExp(`(^|[^\\w'-])${escRe(word)}(?=$|'s\\b|[^\\w'-])`, 'i').test(text);

// Checks a built story against the puzzle it belongs to. Returns a list of
// problems in plain words (empty when the story is good):
//   - every blank was filled in, and every sentence starts with a capital
//   - the head count, the cast word and every cast member's name are there
//   - the goal item is named, and the story ends on the goal question,
//     which names the event it is about
//   - each of this puzzle's categories is named in the task
//   - no grid item other than the goal is named (a reader would take it for
//     a clue), and no one outside this puzzle's cast is named
//   - the ending names the answer
//   - the story stays under 150 words
// A prize that is not a thing you can set something beside: a hug, an
// honor, a spot on a team, a job. Leads like "A plate of {x} was left right
// beside {prize}" only read right when the prize is an object (player report,
// Dec 2026: "how can something be right next to the thank-you hug?").
const NOT_A_THING = new Set(('hug hugs cheer cheers applause ovation dance kiss thanks thank-you praise honor honors '
  + 'spot place slot turn title chance solo shout-out job role rescue mystery record credit deal fame moment '
  + 'rights lead pick choice fix mentorship scholarship internship sponsorship membership naming visit tour ride '
  + 'trip sighting discovery surprise show premiere speech interview meeting reunion send-off pardon confession '
  + 'courage blessing dreams day year hour time afternoon summer tomorrow upgrade makeover launch release review '
  + 'feature dedication request reply warning curse prank look move jump throw toss sweep rub scene passage '
  + 'ending exit entry crossing claim order report plan project study sunrise sunlight parade hayride mix raffle '
  + 'jackpot grant loan secret fun nap break vote wish').split(' '));
export function prizeIsThing(prize) {
  const words = String(prize || '').toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(Boolean);
  const cut = words.findIndex((w, i) => i > 0 && /^(on|of|in|at|with|for|to|from|by|about)$/.test(w));
  const head = (cut > 0 ? words.slice(0, cut) : words).at(-1) || '';
  return !NOT_A_THING.has(head);
}
const PLACED = /\b(?:right next to|next to|near|beside|stuck to|caught on|by)\s*$/i;

export function vetStory(story, { scenario, model, goal }) {
  const { N, cats } = model;
  const cast = scenario.cast;
  const names = cats[0].labels;
  const problems = [];
  const all = [story.title, ...story.paragraphs, story.ending].join('\n');
  if (/\{|\}|undefined|null\b|\s{2,}[^\n]/.test(all.replace(/\n\n/g, '\n'))) problems.push('a blank was left unfilled');
  for (const p of [...story.paragraphs, story.ending]) {
    for (const sentence of p.split(/(?<=[.!?])\s+/)) if (/^[^A-Za-z]*[a-z]/.test(sentence)) problems.push(`a sentence starts in lower case: "${sentence.slice(0, 30)}"`);
  }
  const n = NUMBER_WORDS[N] || String(N);
  if (!new RegExp(`\\b${n}\\b`, 'i').test(story.text)) problems.push(`the head count is not ${n}`);
  if (!mentions(story.text, cast.many)) problems.push(`never calls the cast "${cast.many}"`);
  for (const name of names) if (!mentions(story.text, name)) problems.push(`never introduces ${name}`);
  const goalLabel = cats[goal.cat].labels[goal.item];
  if (!mentions(story.text, goalLabel)) problems.push(`the goal "${goalLabel}" is not in the story`);
  const last = story.paragraphs.at(-1);
  if (!last.endsWith('?') || !mentions(last, goalLabel)) problems.push('the story does not end on its goal question');
  if (story.prize && !last.includes(story.prize)) problems.push('the goal question does not name the event');
  if (story.prize && !prizeIsThing(story.prize)) {
    for (const p of [...story.paragraphs, story.ending]) {
      let at = p.indexOf(story.prize);
      while (at >= 0) {
        if (PLACED.test(p.slice(0, at))) { problems.push(`puts something beside ${story.prize}, which is not a thing`); break; }
        at = p.indexOf(story.prize, at + 1);
      }
    }
  }
  const task = story.paragraphs.find((x) => x.startsWith('Use the clues')) || '';
  for (const c of cats.slice(1)) if (!task.toLowerCase().includes(c.name.toLowerCase())) problems.push(`the task leaves out ${c.name}`);
  const winner = names[model.sol[goal.cat].indexOf(goal.item)];
  if (!mentions(story.ending, winner)) problems.push('the ending does not name the answer');
  for (const c of cats) {
    if (c.ordinal || c === cats[0]) continue;
    for (const w of c.labels) {
      if (w.length < 2 || w === goalLabel || mentions(goalLabel, w)) continue;
      if (mentions(story.text, w)) problems.push(`names the ${c.name} item "${w}", which is not the answer`);
    }
  }
  for (const other of scenario.names || []) if (!names.includes(other) && !names.some((nm) => mentions(nm, other)) && mentions(all, other)) problems.push(`names "${other}", who is not in the puzzle`);
  if (story.wordCount >= 150) problems.push(`the story is ${story.wordCount} words`);
  return problems;
}

// Answer questions: the story's goal question first, then a mix of
// "Who ...?" and "What is X's ...?" questions with one correct answer each.
export function buildQuestions({ rng, model, L, story, goal, count }) {
  const { N, K, cats, sol } = model;
  const qs = [{
    text: story.goalQuestion,
    askCat: 0,
    answer: { cat: 0, item: story.goalAnswer.item },
    about: { cat: goal.cat, item: goal.item },
  }];
  const used = new Set([`${goal.cat}:${goal.item}`]);
  for (let tries = 0; qs.length < count && tries < 100; tries++) {
    const c = 1 + rng.int(K - 1);
    const i = rng.int(N);
    const e = sol[c].indexOf(i);
    if (rng.next() < 0.5) {
      if (used.has(`${c}:${i}`)) continue;
      used.add(`${c}:${i}`);
      qs.push({ text: `Who ${L.pos(c * N + i)}?`, askCat: 0, answer: { cat: 0, item: e }, about: { cat: c, item: i } });
    } else {
      if (used.has(`0:${e}:${c}`)) continue;
      used.add(`0:${e}:${c}`);
      qs.push({ text: `What is ${cats[0].labels[e]}'s ${cats[c].noun || cats[c].name.toLowerCase()}?`, askCat: c, answer: { cat: c, item: i }, about: { cat: 0, item: e } });
    }
  }
  return qs;
}
