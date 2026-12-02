# Health check, December 2: the game is healthy, 5 repairs made

You asked for a full check of the game, the website, the admin app and
everything that runs behind them, with repairs where needed. This email
arrives when the repairs are in the game. **Nothing here needs you**, except
the one optional step at the end.

## What is working well

- **The website and game are up.** The automatic health check (every 3 hours)
  and the nightly 2 am maintenance have passed every night this week.
- **Speed and search scores are excellent.** The home page scores 98 out of
  100 for speed, and every page scores 100 for search and accessibility.
- **Emails are going out.** The daily puzzle email, thank-you emails, puzzle
  emails, weekly summary and weekly backup all ran on time.
- **Players like the puzzles.** 29 ratings in the last 30 days, averaging 4.7
  out of 5 stars.
- **Bluesky posts are working.** Every game's daily puzzle reached Bluesky.

## What was repaired

1. **Mastodon daily posts.** Since about November 12, the daily puzzle never
   reached Mastodon, and the "Daily puzzle" run failed every night. A small
   mix-up in the posting code (two parts with the same name) caused it. It is
   fixed, so tomorrow's puzzle posts there again.
2. **The Bluesky icon at the bottom of every page.** It pointed to a
   Bluesky address that does not exist, so visitors saw "profile not found".
   The wrong address is removed. The marketing autopilot now looks up the
   game's real Bluesky page from its posting keys and adds it by itself on
   its next morning run.
3. **The automatic tests.** Two tests timed out on the slower build server,
   so the tests showed red since November 18. They are not game problems; the
   tests now wait long enough. This also unblocks the 12 waiting software
   updates (below).
4. **Security warnings in the build tools.** Six warnings (one critical) were
   in tools used only to build and test the game, never in what players
   download. They are updated to the fixed versions; the security scan now
   shows 0.
5. **Book Studio PDF import.** A safety setting is turned on, so a harmful PDF
   cannot run code when you import it into Book Studio.

## Software updates

12 routine updates from GitHub's update helper were waiting because the tests
were red. They are being re-tested now and merge themselves once they pass,
as usual.

## Left alone on purpose

- The "c.onName is not a function" error and the November 29 puzzle report
  are being fixed in their own thread.
- The open player ideas and problems in the admin app are for the weekly
  improvement task, which handles them each Monday.

## One optional step (2 minutes)

If the Bluesky icon has not come back at the bottom of the website within two
days, set it by hand:

1. Open the game's Bluesky profile at https://bsky.app and copy the address
   from the browser bar (it looks like `https://bsky.app/profile/your-handle`).
2. Open the admin dashboard: https://flg-api.btay74.workers.dev/admin/
3. Go to **Settings and switches** > **Social links** > **Bluesky page**,
   paste the address and save.
