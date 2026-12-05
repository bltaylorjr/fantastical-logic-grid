// Daily case reminders (server/src/reminders.js): an opt-in push once a day,
// at the hour the player picks, saying today's case is ready. Free, no
// account needed, and off again in one tap. The browser's push service
// delivers it; sw.js shows it and opens today's case when tapped.
//
// It needs the website or the installed web app: on iPhone and iPad only once
// the game is added to the Home Screen (iOS 16.4 and later). Not in the
// desktop or phone store apps, game portals or a preview.
import { CLOUD_URL } from './cloud-config.js';
import * as remote from './remote-config.js';

const KEY = 'flg.reminder';
export const DEFAULT_HOUR = 9;

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => !!(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
const inApp = () => !!(window.__TAURI_INTERNALS__ || window.__TAURI__ || window.FLGNative || document.querySelector('meta[name="flg-mode"][content="portal"], meta[name="flg-mode"][content="preview"]'));
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';

// 'ok' when reminders can be turned on here, 'install' on an iPhone or iPad
// that must add the game to the Home Screen first, or '' when not offered.
export function status() {
  if (!CLOUD_URL || !remote.feature('reminders') || inApp()) return '';
  if (isIOS() && !standalone()) return 'install';
  return canPush() ? 'ok' : '';
}

export function saved() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
}
const remember = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } };
export const isOn = () => !!(saved() && saved().on);
// The player said "No thanks" on the solved panel: not offered there again.
export const declined = () => !!(saved() && saved().declined);
export const decline = () => remember({ ...(saved() || {}), declined: true });

const b64ToBytes = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function post(path, body) {
  const r = await fetch(`${CLOUD_URL}/v1/reminders${path}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'full' ? 'Reminders are full for now. Please try again another day.' : 'The reminder could not be set up. Please try again later.');
  return j;
}

// Turn the reminder on (or change its hour). Asks the browser's permission.
export async function turnOn(hour = DEFAULT_HOUR) {
  if (status() !== 'ok') throw new Error('Reminders are not available here.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in your browser settings, then try again.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const r = await fetch(`${CLOUD_URL}/v1/reminders/key`);
    const { publicKey } = await r.json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  await post('', { endpoint: sub.endpoint, p256dh: b64u(sub.getKey('p256dh')), auth: b64u(sub.getKey('auth')), hour, tz });
  remember({ on: true, hour });
}

export async function turnOff() {
  const was = saved();
  remember({ ...(was || {}), on: false });
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { await post('/stop', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  } catch (e) { /* already gone */ }
}

// "9 am", "1 pm" for the hour picker.
export const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
export const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 6 am to 9 pm
