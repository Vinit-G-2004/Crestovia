# Crestovia website + admin panel

Single-scroll 3D website (Three.js + GSAP), synthesised sound design, YouTube Shorts gallery, WhatsApp integration, lead capture, and an admin panel at `/admin`.

## What's inside

| Path | What it is |
|---|---|
| `site.html`, `assets/` | The website (one scrolling page: Home, Services, Industries & clients, Our work, Videos, About, Blogs, FAQ, Contact) |
| `blog.html` | Template for each blog post page (`/blog/your-slug`), rendered on the server for Google |
| `admin/` | Admin panel |
| `api/index.js`, `lib/` | Server code: content, uploads, login, leads, sitemap, SEO tags |
| `data/seed.json` | Starting content, taken from the current crestovia.in |
| `vercel.json` | Routes, plus redirects from old URLs (`/our-work`, `/blogs/...`, `/meta-ads`, …) so existing Google rankings carry over |

## Deploy on Hostinger (Node.js Web App)

Needs a Hostinger **Business** web hosting plan or any **Cloud** plan (these include Node.js Web Apps).

1. hPanel → **Websites → Add Website → Node.js App** → **Import Git repository** → connect GitHub and pick the **Crestovia** repo, branch `main`.
2. Build settings: Framework preset **Express** (or Other), Node.js version **22**, Build command **`npm install`** (or leave empty), Entry file **`server.js`**, Output directory empty.
3. Environment variables: add **`ADMIN_PASSWORD`** (a strong password). Optional: `ADMIN_SECRET` (any long random text).
4. Deploy. Open `https://yourdomain/admin`, sign in, press **Publish changes** once.
5. Connect `crestovia.in` to the web app in hPanel (Domains). Every `git push` redeploys automatically.

Your content, uploads and leads are saved in `~/crestovia-data` on the server — outside the app folder, so redeploys never erase them. Download that folder from File Manager now and then as a backup.

## Deploy on Vercel (alternative)

1. **Put the code on GitHub.** Create a new private repository and upload this folder (everything except `node_modules` and `.data`).
2. **Import into Vercel.** vercel.com → Add New → Project → pick the repository. Framework preset: **Other**. Leave build settings empty. Deploy.
3. **Add storage.** In the project: Storage → Create → **Blob** → choose **Public** access → Connect to the project. This adds `BLOB_READ_WRITE_TOKEN` automatically.
4. **Set your admin password.** Settings → Environment Variables → add `ADMIN_PASSWORD` (a strong password). Optional: `ADMIN_SECRET` (any long random text) to sign login sessions.
5. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables take effect.
6. Open `https://<your-project>.vercel.app/admin`, sign in, and press **Publish changes** once. That saves your first live version.
7. **Copy images from the old site** — on the admin Dashboard press **Copy images now**, then **Publish changes**. Do this *before* step 8, because the logos and project photos currently load from the old crestovia.in.
8. **Connect your domain.** Settings → Domains → add `crestovia.in` and `www.crestovia.in`, then update the DNS records Vercel shows you at your domain registrar.
9. In Google Search Console, submit `https://crestovia.in/sitemap.xml`.

## Using the admin panel

- Every edit is a **draft** until you press **Publish changes**. The live site updates within about a minute.
- **Videos:** paste Instagram Reel or YouTube Shorts links (one at a time, or many at once with *Paste many links*). Instagram does not provide thumbnails, so add a cover image (a screenshot of the reel) with Edit — YouTube thumbnails appear automatically. Reels must be from a public account to play on the site. Add a category to get filter buttons on the site. The video section stays hidden until at least one video is added.
- **Clients:** each client belongs to an industry and shows in that industry's tab.
- **Case studies:** *Results* rows become the big numbers on each card. Tick *Featured* to show it first.
- **Blog posts:** written in Markdown, with live preview. Each post gets its own SEO page at `/blog/slug`.
- **Leads:** every contact-form enquiry lands here. Change status, WhatsApp the person in one click, or download CSV. To push leads into a CRM, Google Sheet or Zapier, paste a webhook URL in Settings → Leads.
- **Settings:** hero text, contact details, WhatsApp number/message/floating button, social links, SEO title and description, Google Analytics 4 and Meta Pixel IDs, brand colours, 3D and sound on/off, and which sections show.
- **Version history:** every publish is kept (last 30). Restore any version as a draft.
- **Images** you upload are compressed automatically (max 4 MB per file).

## Run it on your computer (optional)

```
npm install
npm run dev
```
Open http://localhost:3000 — admin at http://localhost:3000/admin, password `admin`. Local changes are saved in a `.data` folder.

## Notes

- Sound is synthesised in the browser (no audio files). Browsers only allow sound after a visitor clicks, so the site offers a "Turn on" prompt; you can make it default-on in Settings.
- Visitors with "reduce motion" switched on get a calm version without the 3D animation.
