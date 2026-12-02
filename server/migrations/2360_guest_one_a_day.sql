-- Guests now get 1 new puzzle a day (Bobby, 2 Dec 2026: "1 free game per day then
-- account required for more games per day"). The new default in src/settings.js is 1;
-- a value saved earlier in Grid Admin would hold on to the old number, so it is set to 1
-- too. Grid Admin can still change it afterwards.
UPDATE settings SET value = '1', updated_at = 1796169600000, updated_by = 'guest limit: 1 a day' WHERE key = 'guest_daily_limit';
-- Starter ads not yet posted say "one new puzzle a day" instead of "a few".
UPDATE campaign_ads SET body = REPLACE(REPLACE(REPLACE(body,
    'Guests can play a few new puzzles a day', 'Guests can play one new puzzle a day'),
    'Guests can play a few puzzles a day', 'Guests can play one new puzzle a day'),
    'Guests can try a few puzzles a day', 'Guests can try one new puzzle a day')
  WHERE created_by = 'starter plan' AND status <> 'posted'
    AND (body LIKE '%Guests can play a few new puzzles a day%' OR body LIKE '%Guests can play a few puzzles a day%' OR body LIKE '%Guests can try a few puzzles a day%');
