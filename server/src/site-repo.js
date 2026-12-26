// Links to files that live on GitHub, once the source repository is private
// (docs/PRIVATE-REPO.md). With the Worker setting FLG_SITE_REPO (owner/name of
// the public repository), the Windows apps' downloads and the marketing
// pictures and videos are linked from there. Without it, text is unchanged.
// Copied there by .github/workflows/public-copies.yml; everything else (the
// Actions, settings and web-portal links) stays private and needs a sign-in.
const SOURCE = 'bltaylorjr/fantastical-logic-grid';
const DOWNLOADS = new RegExp(`github\\.com/${SOURCE}/releases/(latest|download/(?:admin-desktop|book-studio-desktop))(?=/)`, 'g');
const MEDIA = new RegExp(`github\\.com/${SOURCE}/raw/main/((?:media/(?:marketing|promo|sample-pack|sample-pack/oer)|seo/media)/[\\w-][\\w.-]*\\.(?:png|jpe?g|mp4|srt|pdf))\\b`, 'g');

export function siteRepo(env) {
  const repo = String(env.FLG_SITE_REPO || '').trim();
  return /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : '';
}

export function publicLinks(text, env) {
  const repo = siteRepo(env);
  if (!repo || !text) return text;
  return text.replace(DOWNLOADS, `github.com/${repo}/releases/$1`).replace(MEDIA, `github.com/${repo}/raw/media/$1`);
}
