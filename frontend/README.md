# StormTrace front end

The web front end for **StormTrace**, a cloud-native platform where residents report storm damage with a photo or short video, and council staff triage the reports.

The front end is a static Next.js site (TypeScript, plain CSS). It talks to the backend only through the Azure Logic App endpoints (REST API), so there is no server code here.

## Pages

- **Report** (`/`): residents describe the damage, pick a council area, optionally add their location and name, and upload a photo or video.
- **Triage** (`/triage/`): council staff see all reports, filter them by area, status and category, open a report to see its media and details, update its triage, or delete it.

## Setup

Requirements: Node.js 20 LTS (or newer).

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` by copying the template:

   ```bash
   cp .env.example .env.local
   ```

   Then paste the trigger URL of each Logic App into it:

   | Variable | Logic App | Method |
   |---|---|---|
   | `NEXT_PUBLIC_RUPS_URL` | Create report | POST |
   | `NEXT_PUBLIC_RAR_URL` | Retrieve all reports | GET |
   | `NEXT_PUBLIC_ROR_URL` | Retrieve one report (`{id}` in path) | GET |
   | `NEXT_PUBLIC_UTR_URL` | Update / triage report (`{id}` in path) | PUT |
   | `NEXT_PUBLIC_DLR_URL` | Delete report (`{id}` in path) | DELETE |

   The ROR, UTR and DLR URLs keep the `{id}` placeholder; the app fills it in. Do not add a `pk` parameter to the URL, because the app adds it.

   `.env.local` is git-ignored. Never commit real trigger URLs: they contain secret `sig` keys.

## Running

- Development server: `npm run dev`, then open http://localhost:3000
- Lint: `npm run lint`
- Production build: `npm run build`. This writes a static site to the `out/` folder.

## Deployment

The site is built with `output: 'export'`, so `out/` contains plain HTML, CSS and JavaScript. It can be uploaded to Azure Storage static website hosting (the `$web` container). The Azure DevOps pipeline will run `npm run build` and publish `out/`.

## Project structure

```
app/layout.tsx          HTML shell and navbar
app/page.tsx            Report page (form, photo resize, upload)
app/triage/page.tsx     Triage page (list, filters, detail panel)
app/globals.css         Theme (navy and orange) and layout
components/             Navbar, ReportCard, ReportDetail, TriageForm
lib/api.ts              One function per Logic App (create, list, get, update, delete)
lib/constants.ts        Categories, statuses, severities, council areas
lib/image.ts            Browser-side photo resize (max 2048 px, JPEG)
lib/types.ts            Report type
lib/user.ts             Anonymous user id kept in localStorage
```

## Notes

- Residents are anonymous: each browser gets a random `anon-…` id, stored in `localStorage`.
- Photos are resized in the browser before upload. Videos are sent unchanged and must be 50 MB or smaller.
- Media is shown through a temporary link (`mediaUrl`, about 15 minutes). The storage container is private.
- `NEXT_PUBLIC_*` values are included in the browser build. That is expected for this coursework, but it means the URLs are not secret from anyone who opens the site.
