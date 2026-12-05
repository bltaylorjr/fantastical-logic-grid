# Make a new Facebook key so Facebook and Instagram can post again

**Why:** Facebook and Instagram are switched back on, at a safe pace: one daily puzzle and at most one ad a day on each, over an hour apart. But this morning's post did not go out. Facebook said the saved key no longer works: "The session has been invalidated because the user changed their password or Facebook has changed the session for security reasons." That happens after a password change, or when Facebook checks an account for security. Nothing is locked; the key just has to be made again. It takes about 10 minutes and is free.

## Steps

1. Sign in to Facebook with the account that manages the game's Page. If Facebook asks you to confirm it's you, do that first.
2. Open <https://developers.facebook.com/tools/explorer> and choose the app **Logic Grid autopilot**.
3. Set **User or Page** to **Get User Access Token**. Make sure these permissions are listed: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`.
4. Click **Generate Access Token** and allow it for the game's Page **and** the Instagram account (tick both in the pop-up).
5. Click the **i** next to the token > **Open in Access Token Tool** > **Extend Access Token**, then copy the long-lived token.
6. Back in the Explorer, paste the long-lived token in the token box and run `me/accounts`. Copy the game Page's `access_token`. This Page key does not expire.
7. Open <https://github.com/bltaylorjr/fantastical-logic-grid/settings/secrets/actions>, click the pencil next to `META_PAGE_TOKEN`, paste the Page `access_token`, and click **Update secret**.
8. Test it: open <https://github.com/bltaylorjr/fantastical-logic-grid/actions/workflows/marketing-post.yml>, click **Run workflow**, choose mode `check`, and run. Facebook Page and Instagram should both say connected.

After that, the next morning's daily case goes to Facebook and Instagram by itself (8:41 am Eastern), and the approved December ads start on 7 Dec.

## Tips to keep the Page safe

- Don't press **Boost post** or open **Ads Manager**: they cost money and nothing here needs them.
- If you post by hand as well, keep it to one or two a day, and don't post the same words twice.
- Turn on two-factor sign-in for the Facebook account (Settings > Accounts Center > Password and security). It protects the Page, and the key keeps working.
