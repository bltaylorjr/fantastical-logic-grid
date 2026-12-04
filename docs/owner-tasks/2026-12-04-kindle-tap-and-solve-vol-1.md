# Publish the interactive Kindle book: Tap-and-Solve Mysteries, Volume 1

The Kindle edition of The Fantastical Logic Grid is built: 100 brand-new mystery puzzles where readers
tap to check their answer, tap for step-by-step hints and tap for the solution. It works on every
Kindle e-reader, Fire tablet and the Kindle apps. Only you can publish it, because it goes on your
KDP account. Nothing has been sent to Amazon.

## What I recommend, and why

- **Format:** a normal (reflowable) Kindle ebook with tap links. Kindle books cannot run games, so
  no Kindle format can have a tap-to-mark grid; tap links are the interactive part that works on
  every Kindle. Kindle Vella closed in February 2025, so it is not an option.
- **How to sell:** volumes of 100 puzzles at **$2.99** each, enrolled in **KDP Select**. Amazon does
  not let authors run their own subscription; Kindle Unlimited is the subscription, and KDP Select
  puts the book in it. You earn 70% of each sale (about $2.09 at $2.99) plus a share of the Kindle
  Unlimited fund for every page read (about half a cent a page, so roughly $2 to $3 when a
  subscriber works through the whole book).
- **Then:** a new volume every month or two from admin > Kindle editions, and a 3-volume box set at
  $6.99 once there are three.
- **Cost:** $0. KDP is free to use; Amazon takes its share from each sale.

## Steps

1. Find the email **"Kindle book: volume 1 is ready"** (or the files in
   `C:\Users\btay7\Downloads\projects\Kindle Tap-and-Solve Mysteries Vol 1`). You need the `.epub`
   file and `cover.jpg`.
2. Optional but worth it: open `preview.html` in your browser and tap a few links to see how it
   plays. You can also install the free **Kindle Previewer** (https://kdp.amazon.com/en_US/help/topic/G202131170),
   open the .epub in it and try it as a Paperwhite and as a phone.
3. Sign in at https://kdp.amazon.com/en_US/bookshelf and choose **+ Create > Kindle eBook**.
4. **Details tab:** copy each box from the listing sheet (`media/kindle/LISTING-vol-1.md` in the
   repository, also in the files folder): title, subtitle, series, description, keywords and
   categories. For "AI-generated content", answer **Yes** for text (written with Claude), **No** for
   images and translations.
5. **Content tab:** DRM **Yes**. Upload the `.epub` as the manuscript and `cover.jpg` as the cover.
   Click **Launch Previewer** and tap a few "Check my answer" and "Give me a hint" links.
6. **Pricing tab:** tick **Enroll in KDP Select**, choose **All territories**, the **70%** royalty and
   **$2.99** on Amazon.com. Then **Publish Your Kindle eBook**. Review takes up to 72 hours.
7. When it is live, reply with the ASIN (the B0... code on the Amazon page) so I can add the Amazon
   link to the website and to admin > Amazon KDP.

## Good to know

- While the book is in KDP Select (90 days at a time), its ebook must not be sold or given away
  anywhere else, including the website. The paperbacks and the free daily game are fine.
- The new **admin > Kindle editions** page lists every volume, estimates earnings and builds the
  next volume (Build, or Run on GitHub). For the Build button to work from the admin app, add the
  optional `GITHUB_DISPATCH_TOKEN` Worker secret (Connections and setup has the steps); until then
  use **Run on GitHub**.
