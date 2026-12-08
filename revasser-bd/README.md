# REVASSER BD — Multi-Category Ecommerce Platform

**Tagline:** Everything You Love, All in One Place.
**Domain:** https://revasserbd.shop

## Quick Setup
1. Install dependencies: `npm install`
2. For orders, set `ORDERS_SCRIPT_URL` and `ORDERS_SECRET` in `.env.local` (see `order-sheet/README.md`).
3. Run locally: `npm run dev`
4. Push this folder to GitHub and deploy to Vercel, then connect `revasserbd.shop`.

## Admin area (`/admin`)

A separate dashboard for the shop owner, being built in stages. Sign in is with Google, and only
the emails listed in the `ADMIN_EMAILS` setting in Vercel (comma separated) can enter. Never write
those emails in this repository. A sign-in lasts 8 hours. Removing an email from the list locks it
out on the next click (after the new setting is deployed). Admin sessions are signed with
`ADMIN_SESSION_SECRET` and shopper sign-ins with `SESSION_SECRET` (two different random values,
32+ characters, set in Vercel). Without them, sign-in stays off. Changing one signs everyone out.

A changed setting only takes effect after the next deployment.

Reviews added in `/admin` are saved to `content/reviews.json` (home page) or the product file, with the same key.
Settings saved in `/admin` go to `content/checkout.json` and `content/footer.json`, with the same key.
SEO text saved in `/admin` goes to `content/seo.json`, with the same key.
Home page words and photos saved in `/admin` go to the matching files in `content/` and `public/uploads/`, with the same key.
Policy pages saved in `/admin` go to `content/pages/`, with the same key.

Adding products and photos in `/admin` needs `GITHUB_TOKEN` in Vercel: a fine-grained GitHub key for
this repository only, with Contents read and write. The live site saves to `main`; a test copy saves
only to its own branch.

Changes made in the admin appear after the rebuild finishes.
