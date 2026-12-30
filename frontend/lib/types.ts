// Shape of a report as stored in Cosmos DB and returned by the Logic Apps.
// Cosmos system fields (_rid, _etag, _ts, ...) are ignored on purpose.
import type { Category, CouncilArea, MediaType, Moderation, Severity, Status } from "./constants";

// Triage details added by a council officer (set through UTR).
export interface Triage {
  severity: Severity;
  triagedBy: string;
  notes: string;
  updatedAt: string;
}

// One label the AI image analysis found in the photo.
export interface AiTag {
  name: string;
  confidence: number; // 0 to 1
}

export interface Report {
  id: string;
  pk: CouncilArea; // council area (partition key)
  fileName: string;
  filePath: string;
  fileLocator: string; // private blob URL: never shown as a link
  mediaType: MediaType;
  contentType: string;
  sizeBytes: number;
  userID: string;
  userName: string;
  category: Category;
  originalCategory?: string; // the resident's own choice; missing if the API did not store it
  description: string;
  detectedLanguage?: string; // language code of the description, e.g. "pl"
  descriptionEn?: string; // English translation of the description
  lat: number | null;
  lng: number | null;
  status: Status;
  moderation: Moderation;
  suggestedCategory: Category | null;
  aiDecision?: "accepted" | "declined"; // officer's answer to the suggestion; missing = not reviewed
  aiTags?: AiTag[] | null; // missing on reports made before AI tagging was added
  createdAt: string;
  triage: Triage | null;
  // Only returned by ROR (get one report). Short-lived SAS link, about 15 minutes.
  mediaUrl?: string;
}
