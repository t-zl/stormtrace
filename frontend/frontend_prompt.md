# Claude Code prompt – StormTrace front end

Copy everything below the line into Claude Code (VS Code), opened in the `frontend/` folder of the `stormtrace` repo.

---

You are helping me (a university student, intermediate level) build the front end for **StormTrace**, my COM682 Cloud Native Development coursework. The marking focuses on the Azure backend, so the front end must be **simple, readable and working**, not fancy. Write code that an intermediate student can explain line by line in a video. Add short comments explaining *why*, especially where the front end calls each Azure Logic App.

## What StormTrace is
A cloud-native platform where residents report storm damage with a photo or short video, and local council staff triage the reports. The backend is already built and tested in Postman:
- 5 Azure Logic Apps (Consumption) providing a REST API with full CRUD
- Azure Blob Storage (private container `stormtrace-media`) for media
- Azure Cosmos DB for NoSQL (database `stormtrace`, container `reports`, partition key `/pk` = council area)

## Tech rules
- **Next.js (App Router) + TypeScript + plain CSS** (one `globals.css` with CSS variables). No Tailwind, no UI libraries, no state libraries, no axios – use `fetch`.
- **Static export only**: `next.config` must use `output: 'export'`, `trailingSlash: true` and `images: { unoptimized: true }`. The site is hosted on Azure Storage static website hosting (`$web`), so there is no server: no API routes, no server actions, no dynamic routes (`[id]`). Pass IDs in component state or query strings instead.
- Node 20 LTS. `npm run build` must produce an `out/` folder (this will be built by an Azure DevOps pipeline later).
- Keep it to two pages and a few small components.

## Configuration (environment variables)
The Logic App trigger URLs go in `.env.local` (git-ignored) and an `.env.example` with placeholders is committed:

```
NEXT_PUBLIC_RUPS_URL=   # POST  – create report (multipart)
NEXT_PUBLIC_RAR_URL=    # GET   – retrieve all reports
NEXT_PUBLIC_ROR_URL=    # GET   – retrieve one report  (URL contains {id} in the path)
NEXT_PUBLIC_UTR_URL=    # PUT   – update/triage report (URL contains {id} in the path)
NEXT_PUBLIC_DLR_URL=    # DELETE – delete report        (URL contains {id} in the path)
```

ROR, UTR and DLR URLs are copied from the Logic App trigger and look like:
`https://prod-xx.uksouth.logic.azure.com/workflows/.../triggers/manual/paths/invoke/reports/{id}?api-version=2016-10-01&sp=...&sv=1.0&sig=...`
The `{id}` may appear URL-encoded as `%7Bid%7D`. Write one helper that replaces either form with the real id and appends `&pk=<councilArea>`.

## API contract (already working – match it exactly)

| Logic App | Method | Request | Success response |
|---|---|---|---|
| **RUPS** (Create) | POST | `multipart/form-data` (see fields below) | `201` + created report JSON |
| **RAR** (Retrieve all) | GET | none | `200` + JSON array of reports |
| **ROR** (Retrieve one) | GET | `{id}` in path, `pk` query param | `200` + report JSON with extra `mediaUrl` (short-lived SAS link, ~15 min) |
| **UTR** (Update/Triage) | PUT | `{id}` in path, `pk` query param, JSON body `{ "status": "...", "triage": { "severity": "...", "triagedBy": "...", "notes": "..." } }` | `200` + updated report JSON |
| **DLR** (Delete) | DELETE | `{id}` in path, `pk` query param | `204` (no body). `404` if not found |

**RUPS form-data fields (exact names, all must be sent):**
`File` (the file), `fileName`, `mediaType` (`image` or `video`), `pk`, `userID`, `userName`, `category`, `description`, `lat`, `lng`.
- Always send `lat` and `lng`, even as empty strings when no location is given (the Logic App expects the keys to exist).
- Do **not** send `status` or `moderation` – the server sets them.
- `userID`: generate a simple anonymous id like `anon-` + a short random string, stored in `localStorage` (wrap in try/catch).

**Report document shape (from Cosmos DB):**
```json
{
  "id": "guid", "pk": "belfast",
  "fileName": "fallen-tree.jpg", "filePath": "/stormtrace-media/...", "fileLocator": "https://...",
  "mediaType": "image", "contentType": "image/jpeg", "sizeBytes": 123456,
  "userID": "anon-001", "userName": "Test Resident",
  "category": "fallen-tree", "description": "Tree blocking Lisburn Rd",
  "lat": 54.573, "lng": -5.948,
  "status": "new", "moderation": "pending", "suggestedCategory": null,
  "createdAt": "2026-12-28T15:00:00Z",
  "triage": null | { "severity": "high", "triagedBy": "TL", "notes": "...", "updatedAt": "..." }
}
```
Ignore Cosmos system fields (`_rid`, `_etag`, `_ts`, etc.). Use `id` as the identifier. Do not display `fileLocator` as a link (the container is private); show media only via `mediaUrl` from ROR.

**Allowed values:**
- `category`: fallen-tree, power-line, flooding, road-blocked, structural, other
- `status`: new, in-review, assigned, resolved, rejected
- `severity`: low, medium, high, danger-to-life
- `moderation` (display only): pending, approved, flagged, manual-review
- Council areas (`pk` value → label): belfast → Belfast, lisburn-castlereagh → Lisburn & Castlereagh, ards-north-down → Ards & North Down, antrim-newtownabbey → Antrim & Newtownabbey, armagh-banbridge-craigavon → Armagh, Banbridge & Craigavon, causeway-coast-glens → Causeway Coast & Glens, derry-strabane → Derry & Strabane, fermanagh-omagh → Fermanagh & Omagh, mid-ulster → Mid Ulster, mid-east-antrim → Mid & East Antrim, newry-mourne-down → Newry, Mourne & Down

Put these lists in one `lib/constants.ts`.

## Pages (match my CW1 wireframe)
Shared **navbar**: "StormTrace" logo text on the left, links "Report" (`/`) and "Triage" (`/triage/`) on the right.

### 1. Resident – Report page (`/`)
Form fields: Category (select), Describe the damage (textarea), Location (council area select + a "Use my location" button that fills lat/lng using `navigator.geolocation` and shows the coordinates), Your name (optional), Upload photo/video (file input with a preview).
- **Photo resize in the browser** before upload: if the file is an image, draw it to a `<canvas>` with max width/height 2048 px and export as JPEG (quality ~0.85). Keep this in a small, well-commented helper – it reduces upload size (this links to my scalability design). Videos are sent unchanged; show a friendly error if a video is over 50 MB.
- Submit → POST to **RUPS** with `FormData`. Disable the button and show "Uploading…" while sending.
- On `201`, show a success message with the report id and reset the form. On error, show the error message.
- Validation: category, council area and a file are required.

### 2. Council – Triage page (`/triage/`)
- On load, GET **RAR** and show a list of report cards (category, council area, description snippet, created date, a **status** badge and a **moderation** badge). Newest first.
- Filters above the list: Area, Status, Category (filter client-side). A "Refresh" button re-calls RAR.
- Clicking a card calls **ROR** with the report's `id` and `pk` and shows a **Report detail** panel: the media (`<img>` for images, `<video controls>` for videos, using `mediaUrl`), all key fields, and current triage info.
- Triage form in the detail panel: Status (select), Severity (select), Triaged by (text, e.g. initials), Notes (textarea), and an **Update** button → PUT to **UTR**. On success, update the panel and the list.
- **Delete** button → `confirm()` dialog → DELETE to **DLR** → on `204` remove the report from the list and close the panel.
- Show loading and error states for every request.

## Code structure (keep it small)
```
app/layout.tsx        – html shell + Navbar
app/page.tsx          – Report page
app/triage/page.tsx   – Triage page ("use client")
app/globals.css       – theme + layout
components/Navbar.tsx
components/ReportCard.tsx
components/ReportDetail.tsx
lib/api.ts            – one function per Logic App: createReport, getAllReports, getReport, updateReport, deleteReport
lib/constants.ts      – categories, statuses, severities, council areas
lib/image.ts          – resizeImage helper
lib/types.ts          – Report type
```
In `lib/api.ts`, put a comment above each function naming the Logic App and CRUD operation (e.g. `// RUPS – Create (POST, multipart) – Lab 6 IUPS pattern`). Check `response.ok` and throw a clear `Error` with the status code and response text.

## Theme (from my CW1 slides)
Simple navy and orange:
```css
--navy: #0F2841;        /* page background / navbar */
--navy-light: #17375A;  /* panels, cards on navy */
--orange: #E3742F;      /* buttons, links, highlights, focus outlines */
--white: #FFFFFF;
--grey: #D9DDE3;        /* borders, muted text */
```
White text on navy, orange primary buttons with dark text or white text (check contrast), rounded corners (8px), clear spacing, system font stack. Two-column layout on desktop (form + upload preview on the Report page; list + detail on the Triage page), single column on mobile. Badges: small rounded pills, different colours per status (keep it readable).

## How to work
Work **step by step** and stop after each step so I can test it before continuing. After each step tell me what you changed, what to run, and what I should see.

1. Scaffold the Next.js TypeScript app in this folder (App Router, no Tailwind, no `src/` dir), set `next.config` for static export, add `.env.example`, make sure `.env.local` is git-ignored. Confirm `npm run dev` and `npm run build` (produces `out/`) work.
2. Add `globals.css` theme, `layout.tsx`, `Navbar` and empty Report and Triage pages.
3. Add `lib/types.ts`, `lib/constants.ts` and `lib/api.ts` (all five functions + the `{id}`/`pk` URL helper).
4. Build the Report page, including the image resize helper. I will test a real upload to RUPS.
5. Build the Triage page list + filters using RAR.
6. Add the detail panel using ROR (media via `mediaUrl`).
7. Add Update (UTR) and Delete (DLR).
8. Polish: loading/error states, empty-list message, responsive layout. Write a short `README.md` (what it is, how to set `.env.local`, `npm run dev`, `npm run build` → `out/`).

Rules while working:
- Do not invent extra features, backend changes or libraries.
- If something in the API contract seems wrong or a request fails, stop and ask me rather than guessing – I can check the Logic App run history.
- Never print or commit real trigger URLs; they contain secret `sig` keys.