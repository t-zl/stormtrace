// Allowed values used by the forms, filters and badges.
// These must match the values the Logic Apps and Cosmos DB already use.
// Each list is { value, label }: value is sent to the API, label is shown on screen.

export const CATEGORIES = [
  { value: "fallen-tree", label: "Fallen tree" },
  { value: "power-line", label: "Power line" },
  { value: "flooding", label: "Flooding" },
  { value: "road-blocked", label: "Road blocked" },
  { value: "structural", label: "Structural damage" },
  { value: "other", label: "Other" },
] as const;

export const STATUSES = [
  { value: "new", label: "New" },
  { value: "in-review", label: "In review" },
  { value: "assigned", label: "Assigned" },
  { value: "resolved", label: "Resolved" },
  { value: "rejected", label: "Rejected" },
] as const;

export const SEVERITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "danger-to-life", label: "Danger to life" },
] as const;

// Moderation is set by the server. The front end only displays it.
export const MODERATIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "flagged", label: "Flagged" },
  { value: "manual-review", label: "Manual review" },
] as const;

// Media type chosen by the front end from the uploaded file.
export const MEDIA_TYPES = [
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
] as const;

// Council areas. The value is the Cosmos partition key (pk) for each report.
export const COUNCIL_AREAS = [
  { value: "belfast", label: "Belfast" },
  { value: "lisburn-castlereagh", label: "Lisburn & Castlereagh" },
  { value: "ards-north-down", label: "Ards & North Down" },
  { value: "antrim-newtownabbey", label: "Antrim & Newtownabbey" },
  { value: "armagh-banbridge-craigavon", label: "Armagh, Banbridge & Craigavon" },
  { value: "causeway-coast-glens", label: "Causeway Coast & Glens" },
  { value: "derry-strabane", label: "Derry & Strabane" },
  { value: "fermanagh-omagh", label: "Fermanagh & Omagh" },
  { value: "mid-ulster", label: "Mid Ulster" },
  { value: "mid-east-antrim", label: "Mid & East Antrim" },
  { value: "newry-mourne-down", label: "Newry, Mourne & Down" },
] as const;

// Names for the language codes the translation step can detect. Other codes are shown as they are.
export const LANGUAGE_NAMES: Record<string, string> = {
  ga: "Irish",
  pl: "Polish",
  lt: "Lithuanian",
  ro: "Romanian",
  pt: "Portuguese",
  fr: "French",
  de: "German",
  es: "Spanish",
};

// Union types derived from the lists above, so the type and the list can never drift apart.
export type Category = (typeof CATEGORIES)[number]["value"];
export type Status = (typeof STATUSES)[number]["value"];
export type Severity = (typeof SEVERITIES)[number]["value"];
export type Moderation = (typeof MODERATIONS)[number]["value"];
export type MediaType = (typeof MEDIA_TYPES)[number]["value"];
export type CouncilArea = (typeof COUNCIL_AREAS)[number]["value"];

// Turn a stored value (e.g. "belfast") into its label (e.g. "Belfast") for display.
// The list is typed loosely so it works for any of the lists above.
export function labelFor(list: readonly { value: string; label: string }[], value: string): string {
  return list.find((item) => item.value === value)?.label ?? value;
}
