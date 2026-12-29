import { CATEGORIES, COUNCIL_AREAS, labelFor } from "@/lib/constants";
import type { Report } from "@/lib/types";

interface ReportCardProps {
  report: Report;
  selected: boolean;
  onSelect: (id: string) => void;
}

// Shorten long descriptions so the list stays tidy. The full text is in the detail panel.
const SNIPPET_LENGTH = 100;

// One report in the council list. A button, so it can be used with the keyboard.
export default function ReportCard({ report, selected, onSelect }: ReportCardProps) {
  const snippet =
    report.description.length > SNIPPET_LENGTH
      ? `${report.description.slice(0, SNIPPET_LENGTH)}…`
      : report.description;

  return (
    <button
      type="button"
      className={`report-card${selected ? " report-card-selected" : ""}`}
      aria-pressed={selected}
      onClick={() => onSelect(report.id)}
    >
      <div className="report-card-header">
        <strong>{labelFor(CATEGORIES, report.category)}</strong>
        <span className="muted">{labelFor(COUNCIL_AREAS, report.pk)}</span>
      </div>
      <p className="report-card-text">{snippet || <span className="muted">No description</span>}</p>
      <div className="report-card-footer">
        <span className="muted">{new Date(report.createdAt).toLocaleString("en-GB")}</span>
        <span className="badges">
          <span className={`badge badge-status-${report.status}`}>{report.status}</span>
          <span className={`badge badge-moderation-${report.moderation}`}>{report.moderation}</span>
        </span>
      </div>
    </button>
  );
}
