-- Typed screen names now show straight away (Bobby, 4 Dec 2026: "Auto approve user
-- created screen names but alert for review to verify it meets terms and rules").
-- The new default in src/settings.js is off; a value saved earlier in Grid Admin would
-- keep holding names back, so it is cleared. Grid Admin can still turn it back on.
DELETE FROM settings WHERE key = 'names_need_approval';
