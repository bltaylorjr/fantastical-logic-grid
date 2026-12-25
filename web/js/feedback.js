// The "Share an idea" box (problems now go through Report a Problem,
// puzzle-report.js, at the bottom of every page): ideas for a storyline, a
// new theme or topic, a game feature, or something else. They go to the game's Worker
// (server/src/feedback.js) and show up in the admin dashboard. Anonymous:
// only the text, the topic, the app version and the platform are sent. A
// signed-in player can also tick "Email me an update": a thank-you email
// quoting what they wrote, and another with the team's note once it is
// addressed. Then the sign-in token goes along so the server can find the
// account's confirmed address (server/src/replies.js), which is never stored
// with the message. Ticking
// "Let the team reply to me" links this one message to the account, so the
// team can answer it in Menu > Messages (server/src/messages.js).
// "A storyline idea" also shows a "Which theme is it for?" list of the themes
// players can pick (admin-switched-off ones are left out); the chosen theme
// id goes along and shows in the admin inbox.
// game: which game the box was opened from ('logic-grid', 'number-place', 'cage-math', ...),
// sent along so each game's ideas are kept apart in the admin dashboard. The
// theme list is the Logic Grid's, so it is hidden for other games.
import { CLOUD, CLOUD_URL } from './cloud-config.js';
import * as account from './account.js';
import { feature, disabledThemes } from './remote-config.js';
import { platform } from './errors.js';

const $ = (s, el = document) => el.querySelector(s);
let game = 'logic-grid';
// The same list as the Worker's (server/src/feedback.js GAMES).
const GAME_NAMES = {
  'logic-grid': 'The Fantastical Logic Grid', 'number-place': 'NINETIMESNINE', 'cage-math': 'Cage Math', 'sum-cross': 'Sum Cross',
  'picture-grid': 'Picture Grid', 'more-or-less': 'More or Less', skyline: 'Skyline', 'star-field': 'Star Field', 'loop-line': 'Loop Line',
  'island-bridges': 'Island Bridges', crossword: 'Crossword',
};

const REPLY_WORDS = {
  queued: 'We\'ll email you a thank-you note soon.',
  story: 'We\'ll email you once the team has read your storyline. If we use it, the email brings the first puzzle made from it.',
  unverified: 'To get email updates, confirm your email address first (Account).',
  limit: 'You already got a thank-you email today, so we won\'t send another.',
};
const UPDATE_WORDS = 'We\'ll email you again when the team acts on it.';
const TALK_WORDS = {
  linked: 'The team can reply to you in Menu > Messages.',
  limit: 'You have many messages waiting for the team already, so this one can\'t get a reply in Messages.',
};

export const available = () => !!CLOUD_URL && feature('feedback');

async function send(form) {
  const kind = form.dataset.kind;
  const text = $('textarea', form).value.trim();
  const topic = $('input[name=idea-topic]:checked', form).value;
  const theme = kind === 'idea' && topic === 'story' && game === 'logic-grid' ? $('#idea-theme').value || undefined : undefined;
  const err = $('.error-box', form);
  const done = $('.acct-done', form);
  const btn = $('button[type=submit]', form);
  err.hidden = true;
  done.textContent = '';
  if (text.length < 5) { err.textContent = 'Write a little more first.'; err.hidden = false; $('textarea', form).focus(); return; }
  btn.disabled = true;
  try {
    const box = $('.fb-reply', form);
    const reply = !box.hidden && $('[data-reply]', box).checked && !!account.current();
    const talkBox = $('.fb-talk', form);
    const talk = !talkBox.hidden && $('[data-talk]', talkBox).checked && !!account.current();
    let token = null;
    if (reply || talk) { try { token = await account.getIdToken(); } catch (e) { /* sent without a note */ } }
    const res = await fetch(`${CLOUD_URL}/v1/feedback`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ kind, topic, text, platform: platform(), version: CLOUD.appVersion || 'dev', reply: !!token && reply, talk: !!token && talk, theme, game }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'It could not be sent right now. Please try again later.');
    $('textarea', form).value = '';
    done.textContent = (kind === 'idea' ? 'Thank you! Your idea was sent.' : 'Thank you! Your report was sent.') + (REPLY_WORDS[data.reply] ? ` ${REPLY_WORDS[data.reply]}` : '') + (data.update && data.reply !== 'story' ? ` ${UPDATE_WORDS}` : '') + (TALK_WORDS[data.talk] ? ` ${TALK_WORDS[data.talk]}` : '');
  } catch (e) {
    err.textContent = navigator.onLine === false ? 'You seem to be offline. Connect to the internet and try again.' : e.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
  }
}

// The theme list only shows while "A storyline idea" is picked.
const showThemes = () => { $('#idea-theme-field').hidden = game !== 'logic-grid' || $('input[name=idea-topic]:checked').value !== 'story'; };

let wired = false;
// kind: 'idea' or 'problem' picks the box that gets focus. themes: the
// engine's theme list ({ id, name }), for the storyline idea's theme picker.
// from: the game it was opened from.
export function open(openDialog, { kind = 'idea', themes = [], from = 'logic-grid' } = {}) {
  game = GAME_NAMES[from] ? from : 'logic-grid';
  const dlg = $('#dlg-feedback');
  $('#feedback-game').hidden = game === 'logic-grid';
  $('#feedback-game b').textContent = GAME_NAMES[game];
  if (!wired) {
    wired = true;
    for (const form of dlg.querySelectorAll('form')) form.addEventListener('submit', (e) => { e.preventDefault(); send(form); });
    $('#idea-form fieldset').addEventListener('change', showThemes);
    $('[data-close]', dlg).onclick = () => dlg.close();
  }
  const me = account.current();
  for (const form of dlg.querySelectorAll('form')) {
    $('.error-box', form).hidden = true;
    $('.acct-done', form).textContent = '';
    $('.fb-reply', form).hidden = !me || !feature('feedbackReplies');
    $('.fb-reply-to', form).textContent = me?.email ? ` at ${me.email}` : '';
    $('.fb-talk', form).hidden = !me || !feature('messages');
  }
  const off = disabledThemes();
  const pick = $('#idea-theme');
  const was = pick.value;
  pick.innerHTML = '<option value="">Any theme / not sure</option>' + themes.filter((t) => !off.has(t.id))
    .map((t) => `<option value="${t.id}">${t.name.replace(/[<>&"]/g, '')}</option>`).join('');
  pick.value = [...pick.options].some((o) => o.value === was) ? was : '';
  if (kind === 'idea') $('input[name=idea-topic][value=story]').checked = true;
  showThemes();
  openDialog(dlg, $('#idea-text'));
}
