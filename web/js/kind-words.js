// What a game says when a puzzle is finished must be kind and encouraging
// (Bobby, 2026-12-20; player reports PZ-5SDCRERH, PZ-WUA9H8AA). One list,
// used by the game (a line that fails is never said), by the admin
// dashboard's character line check (server/src/characters.js) and by the
// tests (scripts/test-kind-words.mjs), so a backhanded or gloomy line can't
// come back in any game.

// Words and phrases that make praise backhanded, sarcastic, boastful or
// discouraging.
const UNKIND = [
  /\babout time\b/i, /\bi suppose\b/i, /\bnot bad\b/i, /\balmost as\b/i, /\bi taught\b/i,
  /\bhmph\b/i, /\bfinally\b/i, /\bat last\b/i, /\bslow(?:er|ly|poke)?\b/i, /\btook (?:you|ages|forever|long)\b/i,
  /\beven (?:you|a child|my)\b/i, /\bfor once\b/i, /\bwhat took\b/i, /\blucky\b/i, /\bfluke\b/i,
  /\bbarely\b/i, /\bwell,? that was\b/i, /\bboring\b/i, /\bstupid\b/i, /\bdumb\b/i, /\bidiot\b/i,
  /\bfail(?:ed|ure)?\b/i, /\bloser\b/i, /\bpathetic\b/i, /\bterrible\b/i, /\bawful\b/i, /\bwhatever\b/i,
  /\bdoes not count\b/i, /\bdoesn't count\b/i, /\bgive up\b/i, /\bgave up\b/i, /\bbetter luck\b/i,
  /\bas good as me\b/i, /\bbetter than you\b/i, /\bi would have\b/i, /\bif you must\b/i, /\bleave me\b/i,
];

// The first unkind phrase in a line, or '' when the line is fine.
export function unkindPart(line) {
  const t = String(line || '');
  for (const re of UNKIND) { const m = t.match(re); if (m) return m[0]; }
  return '';
}

export const isKind = (line) => !unkindPart(line);
