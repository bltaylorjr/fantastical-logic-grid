// Never shown inside another site's frame, the same as the game and the front
// page: a copycat site cannot pass these pages off as its own. This site may
// frame its own pages, and the dashboard's preview (?design-preview) still works.
{
  let own = window.top === window.self;
  try { own = own || window.top.location.origin === location.origin; } catch (err) { /* another site */ }
  if (!own && !new URLSearchParams(location.search).has('design-preview')) {
    document.documentElement.hidden = true;
    try { window.top.location = window.location.href; } catch (err) { /* blocked: stays hidden */ }
  }
}

// Back on the website's pages (scripts/seo.mjs). In the installed app there is
// no browser back button, so every page has its own: it goes to the previous
// page when that was on this site, and otherwise to the game.
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[data-back]');
  if (!a) return;
  let fromHere = false;
  try { fromHere = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) { fromHere = false; }
  if (fromHere && history.length > 1) {
    e.preventDefault();
    history.back();
  }
});

// Contact us (scripts/hub.mjs contactLink): the support address is only put
// together when the link is clicked, so it is never written in the page.
document.addEventListener('click', (e) => {
  if (!(e.target.closest && e.target.closest('a.contact-link'))) return;
  e.preventDefault();
  // The two halves, reversed, so the address never appears whole in a file.
  const [user, host] = ['troppus', 'moc.dirgcigoleht'].map((s) => [...s].reverse().join(''));
  window.location.href = `mailto:${user}@${host}`;
});
