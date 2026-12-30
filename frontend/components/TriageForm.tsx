"use client";

// Triage form: lets a council officer set the status, severity, initials and notes.
// Submitting calls UTR (update, PUT) and passes the saved report back to the parent.
import { useState, type FormEvent } from "react";
import { updateReport } from "@/lib/api";
import { SEVERITIES, STATUSES, type Severity, type Status } from "@/lib/constants";
import type { Report } from "@/lib/types";

interface TriageFormProps {
  report: Report;
  onSaved: (updated: Report) => void;
}

export default function TriageForm({ report, onSaved }: TriageFormProps) {
  // Start from the report's current values, so the form shows what is already saved.
  const [status, setStatus] = useState<Status>(report.status);
  const [severity, setSeverity] = useState<Severity | "">(report.triage?.severity ?? "");
  const [triagedBy, setTriagedBy] = useState(report.triage?.triagedBy ?? "");
  const [notes, setNotes] = useState(report.triage?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    // Severity and initials are needed to record a triage decision.
    if (!severity) return setError("Please choose a severity.");
    if (!triagedBy.trim()) return setError("Please enter your initials in 'Triaged by'.");

    setSaving(true);
    try {
      // The id and council area come from the report; the Logic App also needs pk in the query.
      const updated = await updateReport(report.id, report.pk, {
        status,
        triage: { severity, triagedBy: triagedBy.trim(), notes: notes.trim() },
      });
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the triage update.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="form-field">
        <label htmlFor="triage-status">Status</label>
        <select id="triage-status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          {STATUSES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="triage-severity">Severity</label>
        <select id="triage-severity" value={severity} onChange={(e) => setSeverity(e.target.value as Severity | "")}>
          <option value="">Choose severity</option>
          {SEVERITIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="triage-by">Triaged by</label>
        <input id="triage-by" type="text" value={triagedBy} onChange={(e) => setTriagedBy(e.target.value)} placeholder="For example: John Smith" />
      </div>

      <div className="form-field">
        <label htmlFor="triage-notes">Notes</label>
        <textarea id="triage-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {error && (
        <p className="message message-error" role="alert">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="message message-success" role="status">
          Triage saved.
        </p>
      )}

      <button type="submit" className="button" disabled={saving}>
        {saving ? "Saving…" : "Update"}
      </button>
    </form>
  );
}
