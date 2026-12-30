// All calls to the Azure Logic Apps live in this file.
// Each Logic App is a REST endpoint (trigger URL). The URLs come from .env.local,
// which Next.js puts into the browser build as NEXT_PUBLIC_* values.
//
// Note: process.env.NEXT_PUBLIC_X must be written out in full like this.
// Next.js only swaps in the value when it sees the literal name in the code.
import type { Category, CouncilArea, MediaType, Severity, Status } from "./constants";
import type { Report } from "./types";

// Data the Report form sends to RUPS.
export interface NewReportInput {
  file: File;
  fileName: string;
  mediaType: MediaType;
  pk: CouncilArea;
  userID: string;
  userName: string; // optional on the form, but the key is always sent (empty string if blank)
  category: Category;
  description: string;
  lat: number | null; // null = no location given: sent as an empty string
  lng: number | null;
}

// Data sent to UTR (JSON body) by the Triage form and the AI suggestion buttons.
export interface TriageUpdate {
  status: Status;
  triage: {
    severity: Severity;
    triagedBy: string;
    notes: string;
  } | null; // null = not triaged yet (answering a suggestion does not need a triage decision)
  category?: Category; // only sent when the category should change
  aiDecision?: "accepted" | "declined"; // only sent when answering the AI suggestion
}

// Stop early with a clear message if a URL is missing from .env.local.
function requireUrl(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing ${name} in .env.local. Copy .env.example and add the Logic App URL.`);
  }
  return value;
}

// ROR, UTR and DLR URLs contain the id placeholder in the path. It may be written as:
//   {id}           - the form in frontend_prompt.md
//   {{id}}         - Postman's variable syntax, which some copied URLs still have
//   %7Bid%7D       - URL-encoded {id}
// This replaces any of them with the real report id and sets the council area as pk=.
// The Logic Apps read the id from the path and pk from the query string.
//
// Any pk already in the template (e.g. a test value copied from Postman) is removed first.
// A duplicate pk makes the Logic App reject the request with a 400 error.
export function buildItemUrl(template: string, id: string, pk: string): string {
  // Order matters: {{id}} is tried before {id}, so the outer braces are removed too.
  const placeholder = /\{\{id\}\}|\{id\}|%7B(?:%7B)?id(?:%7D)?%7D/gi;
  const withId = template.replace(placeholder, encodeURIComponent(id));

  // Split the URL into the part before "?" and the query parameters.
  // The query is kept as text, not re-encoded, so the sig value stays exactly as Azure issued it.
  const queryStart = withId.indexOf("?");
  const base = queryStart === -1 ? withId : withId.slice(0, queryStart);
  const query = queryStart === -1 ? "" : withId.slice(queryStart + 1);

  const params = query
    .split("&")
    .filter((param) => param !== "" && !/^pk=/i.test(param));
  params.push(`pk=${encodeURIComponent(pk)}`);

  return `${base}?${params.join("&")}`;
}

// If the Logic App returns an error, throw with the status code and its message
// so the page can show something useful to the user.
async function checkResponse(response: Response, operation: string): Promise<void> {
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${operation} failed with status ${response.status}: ${text || response.statusText}`);
  }
}

// The report form sends lat and lng as multipart text, so they are stored as strings
// ("" when no location was given). Turn them back into numbers or null, as Report expects.
function toCoordinate(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normaliseReport(report: Report): Report {
  return { ...report, lat: toCoordinate(report.lat), lng: toCoordinate(report.lng) };
}

// RUPS - Create (POST, multipart/form-data). Returns 201 + created report.
// Do not set Content-Type ourselves: the browser adds the multipart boundary.
export async function createReport(input: NewReportInput): Promise<Report> {
  const url = requireUrl(process.env.NEXT_PUBLIC_RUPS_URL, "NEXT_PUBLIC_RUPS_URL");

  // Field names must match the Logic App exactly.
  // status and moderation are NOT sent: the server sets them.
  const form = new FormData();
  form.append("File", input.file);
  form.append("fileName", input.fileName);
  form.append("mediaType", input.mediaType);
  form.append("pk", input.pk);
  form.append("userID", input.userID);
  form.append("userName", input.userName);
  form.append("category", input.category);
  form.append("description", input.description);
  // The Logic App expects these keys to exist, so send "" when there is no location.
  form.append("lat", input.lat === null ? "" : String(input.lat));
  form.append("lng", input.lng === null ? "" : String(input.lng));

  const response = await fetch(url, { method: "POST", body: form });
  await checkResponse(response, "Create report");
  return normaliseReport((await response.json()) as Report);
}

// RAR - Retrieve all (GET). Returns 200 + the Cosmos DB query result, which holds the
// reports in "Documents". A plain array is accepted too.
export async function getAllReports(): Promise<Report[]> {
  const url = requireUrl(process.env.NEXT_PUBLIC_RAR_URL, "NEXT_PUBLIC_RAR_URL");

  const response = await fetch(url, { method: "GET" });
  await checkResponse(response, "Get all reports");
  const body = (await response.json()) as Report[] | { Documents?: Report[] };
  const reports = Array.isArray(body) ? body : body.Documents;
  if (!Array.isArray(reports)) {
    throw new Error("Get all reports returned an unexpected response: no list of reports.");
  }
  return reports.map(normaliseReport);
}

// ROR - Retrieve one (GET, id in path + pk query). Returns 200 + report with mediaUrl.
export async function getReport(id: string, pk: CouncilArea): Promise<Report> {
  const template = requireUrl(process.env.NEXT_PUBLIC_ROR_URL, "NEXT_PUBLIC_ROR_URL");

  const response = await fetch(buildItemUrl(template, id, pk), { method: "GET" });
  await checkResponse(response, "Get report");
  return normaliseReport((await response.json()) as Report);
}

// UTR - Update/triage (PUT, id in path + pk query, JSON body). Returns 200 + updated report.
export async function updateReport(id: string, pk: CouncilArea, update: TriageUpdate): Promise<Report> {
  const template = requireUrl(process.env.NEXT_PUBLIC_UTR_URL, "NEXT_PUBLIC_UTR_URL");

  const response = await fetch(buildItemUrl(template, id, pk), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });
  await checkResponse(response, "Update report");
  return normaliseReport((await response.json()) as Report);
}

// DLR - Delete (DELETE, id in path + pk query). Returns 204 (no body), 404 if not found.
export async function deleteReport(id: string, pk: CouncilArea): Promise<void> {
  const template = requireUrl(process.env.NEXT_PUBLIC_DLR_URL, "NEXT_PUBLIC_DLR_URL");

  const response = await fetch(buildItemUrl(template, id, pk), { method: "DELETE" });
  await checkResponse(response, "Delete report");
}
