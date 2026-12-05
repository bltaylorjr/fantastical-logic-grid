# Sign up for the new editions (ebooks, print, packs, game sites, Reddit, Microsoft Store)

You picked six new editions on 4 December. The builds and the admin pages are
ready: open the admin app, and under **Editions** each one has its own page with
a Build button, the stores, a listing editor that checks the wording, and a
step-by-step checklist. These are the sign-ups only you can do. Every one is
free. Anything that could cost money is marked **(costs money: ask first)**.

## 1. Printable puzzle packs (Payhip)

1. Make a free account at https://payhip.com/signup (Free plan).
2. Connect PayPal or Stripe in Payhip's settings so you can be paid.
3. In the admin app, open **Editions > Printable packs**, pick a theme and press
   **Build now**. The PDFs arrive in the game inbox in about 10 minutes.
4. Add the pack as a digital product on Payhip, using the listing text from the
   email. Etsy is listed too, but it charges about $0.20 a listing
   **(costs money: ask first)**.

## 2. Game sites with adverts (CrazyGames, GameDistribution, Poki)

1. Make free developer accounts:
   - https://developer.crazygames.com
   - https://developer.gamedistribution.com
   - https://developers.poki.com (Poki reviews games before taking them).
2. In GameDistribution, add a new HTML5 game. Copy its **Game ID** (not a
   secret) and add it as a GitHub variable named `FLG_GD_GAME_ID`:
   https://github.com/bltaylorjr/fantastical-logic-grid/settings/variables/actions
3. In the admin app, open **Editions > Game sites** and press **Build now**.
   Each site gets its own zip file. Upload each zip to its own site.

## 3. Wide ebooks (Apple Books, Google Play Books, Kobo, Barnes & Noble)

These use different stories from the Kindle book, so Kindle exclusivity stays
safe.

1. Make free accounts:
   - https://authors.apple.com
   - https://play.google.com/books/publish
   - https://www.kobo.com/writinglife
   - https://press.barnesandnoble.com
2. Add your tax and bank details in each one.
3. In the admin app, open **Editions > Ebook stores** and press **Build now**.
   The book (EPUB, cover and a preview page) arrives in the game inbox in
   about 15 minutes. Upload the same files to all four stores, never to
   Amazon (the Kindle book is in KDP Select, which forbids that).

## 4. Wide print (IngramSpark, Barnes & Noble print)

1. Make a free account at https://www.ingramspark.com. If it offers a free
   ISBN, take it. Buying an ISBN costs money **(costs money: ask first)**.
2. Barnes & Noble Press (the same account as step 3) gives a free ISBN for
   print.
3. In the admin app, open **Editions > Wide print**, pick the book and printer,
   and press **Build now**. The print files arrive in the game inbox.

## 5. Reddit daily game

1. Make (or use) a Reddit account for the game and create a subreddit named
   **r/TheLogicGrid**.
2. Sign in at https://developers.reddit.com with that account.
3. On a computer with Node.js, run `npx devvit login`. It saves a sign-in file
   at `~/.devvit/token`. Put that file's contents into a GitHub secret named
   `DEVVIT_AUTH_TOKEN`:
   https://github.com/bltaylorjr/fantastical-logic-grid/settings/secrets/actions
   (Never paste it into an email or chat.)
4. Run **Actions > Reddit app > Run workflow**. It uploads the app.
5. Install the app on r/TheLogicGrid from https://developers.reddit.com/my/apps.
   It posts the Daily Case File every morning.

## 6. Microsoft Store

1. Make a free individual developer account at
   https://storedeveloper.microsoft.com.
2. Follow the checklist on **Editions > Microsoft Store** in the admin app. It
   uses the existing Windows app and `docs/MICROSOFT-STORE.md`.

After each store is live, mark it **Live** on its admin page so the earnings
tracking starts.
