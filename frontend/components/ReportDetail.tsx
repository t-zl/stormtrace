"use client";

// Detail panel for one report. Calls ROR (get one) for the selected report and shows the
// media plus all its fields. The parent gives this component a `key` per report, so each
// selection starts with a fresh loading state.
// Step 7 adds the triage form (UTR) and the delete button (DLR).
import { useEffect, useState } from "react";
import TriageForm from "@/components/TriageForm";
import { deleteReport, getReport, updateReport } from "@/lib/api";
import { CATEGORIES, COUNCIL_AREAS, LANGUAGE_NAMES, MODERATIONS, SEVERITIES, STATUSES, labelFor, type CouncilArea } from "@/lib/constants";
import type { Report } from "@/lib/types";

interface ReportDetailProps {
  id: string;
  pk: CouncilArea;
  onClose: () => void;
  onUpdated: (report: Report) => void; // tells the list about a saved triage change
  onDeleted: (id: string) => void; // tells the list the report is gone
}

// Show file sizes as KB or MB so they are easy to read.
function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export default function ReportDetail({ id, pk, onClose, onUpdated, onDeleted }: ReportDetailProps) {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<"accepted" | "declined" | null>(null); // the answer being saved
  const [decisionError, setDecisionError] = useState<string | null>(null);

  // ROR needs both the id (in the URL path) and the council area (pk query param).
  // Set state only in the promise callbacks, not synchronously in the effect.
  useEffect(() => {
    getReport(id, pk)
      .then((loaded) => setReport(loaded))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load this report."))
      .finally(() => setLoading(false));
  }, [id, pk]);

  // After a triage save: show the new values here and update the list.
  function handleSaved(updated: Report) {
    setReport(updated);
    onUpdated(updated);
  }

  // UTR - Update. Saves the officer's answer to the AI suggestion and keeps the saved status and triage.
  // Only accepting changes the category.
  async function handleDecision(decision: "accepted" | "declined") {
    if (!report?.suggestedCategory) return;
    const { status, triage, suggestedCategory } = report;

    setDeciding(decision);
    setDecisionError(null);
    try {
      await updateReport(report.id, report.pk, {
        status,
        // Send only the fields UTR accepts (updatedAt is set by the server).
        triage: triage && { severity: triage.severity, triagedBy: triage.triagedBy, notes: triage.notes },
        aiDecision: decision,
        ...(decision === "accepted" && { category: suggestedCategory }),
      });
      // Load the report again (ROR), which also gives a new media link.
      const refreshed = await getReport(report.id, report.pk);
      handleSaved(refreshed);
      if (decision === "accepted" && refreshed.category !== suggestedCategory) {
        setDecisionError("The update was sent, but the category did not change.");
      } else if (decision === "declined" && refreshed.aiDecision !== "declined") {
        setDecisionError("The update was sent, but the decision was not saved.");
      }
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : "Could not save the decision.");
    } finally {
      setDeciding(null);
    }
  }

  // DLR - Delete. Asks for confirmation first, because the delete cannot be undone.
  function handleDelete() {
    if (!report) return;
    if (!window.confirm("Delete this report? This cannot be undone.")) return;

    setDeleting(true);
    setDeleteError(null);
    deleteReport(report.id, report.pk)
      .then(() => onDeleted(report.id)) // on success the parent removes this panel
      .catch((err: unknown) => {
        setDeleteError(err instanceof Error ? err.message : "Could not delete this report.");
        setDeleting(false);
      });
  }

  // The category the resident chose, before any accepted suggestion changed it.
  const residentCategory = report?.originalCategory ?? report?.category;
  // Reports accepted before aiDecision was added have no decision, but their category was changed to the suggestion.
  const suggestionAccepted =
    report?.aiDecision === "accepted" ||
    (!report?.aiDecision && report?.category === report?.suggestedCategory && residentCategory !== report?.suggestedCategory);

  return (
    <div className="detail">
      <div className="detail-header">
        <h2>Report detail</h2>
        <button type="button" className="button button-secondary" onClick={onClose}>
          Close
        </button>
      </div>

      {loading && <p className="muted">Loading report…</p>}

      {error && (
        <p className="message message-error" role="alert">
          {error}
        </p>
      )}

      {report && (
        <>
          {/* Media comes from mediaUrl (a temporary SAS link from ROR), never from fileLocator.
              The storage container is private, so fileLocator would not open in a browser. */}
          {report.mediaUrl ? (
            <div className="detail-media">
              {report.mediaType === "video" ? (
                <video className="preview" src={report.mediaUrl} controls />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- temporary SAS URL; next/image is not needed
                <img className="preview" src={report.mediaUrl} alt={`Damage: ${report.description || report.fileName}`} />
              )}
              <p className="hint">This media link expires after about 15 minutes. Select the report again to refresh it.</p>
            </div>
          ) : (
            <p className="muted">No media link was returned for this report.</p>
          )}

          <div className="badges">
            <span className={`badge badge-status-${report.status}`}>{labelFor(STATUSES, report.status)}</span>
            <span className={`badge badge-moderation-${report.moderation}`}>{labelFor(MODERATIONS, report.moderation)}</span>
          </div>

          <section className="description-card" aria-labelledby="description-title">
            <h3 id="description-title">Resident&apos;s description</h3>
            {report.description ? (
              <p className="description-text">“{report.description}”</p>
            ) : (
              <p className="muted">No description provided</p>
            )}

            {report.description && report.detectedLanguage && report.detectedLanguage !== "en" && report.descriptionEn && (
              <>
                <span className="lang-badge">
                  Translated from {LANGUAGE_NAMES[report.detectedLanguage] ?? report.detectedLanguage}
                </span>
                <div className="translation-box">
                  <p className="hint">English translation</p>
                  <p className="description-text">“{report.descriptionEn}”</p>
                </div>
              </>
            )}
          </section>

          {report.suggestedCategory && (
            <section className="ai-box" aria-labelledby="ai-suggestion-title">
              <h3 id="ai-suggestion-title">AI suggestion</h3>
              <p className="ai-box-category">
                {report.suggestedCategory === "other"
                  ? "No confident damage category detected"
                  : labelFor(CATEGORIES, report.suggestedCategory)}
              </p>

              {report.aiTags && report.aiTags.length > 0 && (
                <div className="ai-tags">
                  <span className="hint">Based on:</span>
                  {report.aiTags.map((tag) => (
                    <span key={tag.name} className="chip">
                      {tag.name} {Math.round(tag.confidence * 100)}%
                    </span>
                  ))}
                </div>
              )}

              {/* "other" means the AI found nothing specific, so there is nothing to match or accept. */}
              {report.suggestedCategory === "other" ? null : suggestionAccepted ? (
                <p className="hint">
                  ✓ Suggestion accepted
                  {/* Without originalCategory the old category is unknown, so leave it out. */}
                  {residentCategory &&
                    residentCategory !== report.suggestedCategory &&
                    ` – category changed from ${labelFor(CATEGORIES, residentCategory)}`}
                </p>
              ) : report.aiDecision === "declined" ? (
                <p className="hint">✗ Suggestion declined – kept resident&apos;s category</p>
              ) : residentCategory === report.suggestedCategory ? (
                <p className="hint">✓ Matches resident&apos;s category</p>
              ) : (
                <div className="ai-actions">
                  <button
                    type="button"
                    className="button"
                    onClick={() => handleDecision("accepted")}
                    disabled={deciding !== null}
                  >
                    {deciding === "accepted" ? "Accepting…" : "Accept suggestion"}
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => handleDecision("declined")}
                    disabled={deciding !== null}
                  >
                    {deciding === "declined" ? "Saving…" : "Keep resident's category"}
                  </button>
                </div>
              )}

              {decisionError && (
                <p className="message message-error" role="alert">
                  {decisionError}
                </p>
              )}
            </section>
          )}

          <dl className="detail-list">
            <dt>Category</dt>
            <dd>{labelFor(CATEGORIES, report.category)}</dd>

            <dt>Council area</dt>
            <dd>{labelFor(COUNCIL_AREAS, report.pk)}</dd>

            <dt>Reported by</dt>
            <dd>
              {report.userName || <span className="muted">No name given</span>} <span className="muted">({report.userID})</span>
            </dd>

            <dt>Created</dt>
            <dd>{new Date(report.createdAt).toLocaleString("en-GB")}</dd>

            <dt>Location</dt>
            <dd>
              {report.lat !== null && report.lng !== null ? (
                `${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}`
              ) : (
                <span className="muted">No location given</span>
              )}
            </dd>

            <dt>File</dt>
            <dd>
              {report.fileName} <span className="muted">({report.contentType}, {formatBytes(report.sizeBytes)})</span>
            </dd>

            <dt>Report id</dt>
            <dd className="mono">{report.id}</dd>
          </dl>

          <h3>Current triage</h3>
          {report.triage ? (
            <dl className="detail-list">
              <dt>Severity</dt>
              <dd>{labelFor(SEVERITIES, report.triage.severity)}</dd>
              <dt>Triaged by</dt>
              <dd>{report.triage.triagedBy}</dd>
              <dt>Notes</dt>
              <dd>{report.triage.notes || <span className="muted">No notes</span>}</dd>
              <dt>Updated</dt>
              <dd>{new Date(report.triage.updatedAt).toLocaleString("en-GB")}</dd>
            </dl>
          ) : (
            <p className="muted">Not triaged yet.</p>
          )}

          <h3>Update triage</h3>
          {/* key = report id, so the form starts from this report's values */}
          <TriageForm key={report.id} report={report} onSaved={handleSaved} />

          <h3>Delete report</h3>
          <p className="hint">Removes the report and its media from the council list. This cannot be undone.</p>
          {deleteError && (
            <p className="message message-error" role="alert">
              {deleteError}
            </p>
          )}
          <button type="button" className="button button-danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete report"}
          </button>
        </>
      )}
    </div>
  );
}
