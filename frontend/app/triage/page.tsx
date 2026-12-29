"use client";

// Council Triage page (/triage/). Loads every report with RAR (get all) and shows them as a list.
// Filters run in the browser on the loaded list, so changing a filter does not call the API again.
import { useEffect, useMemo, useState } from "react";
import ReportCard from "@/components/ReportCard";
import ReportDetail from "@/components/ReportDetail";
import { getAllReports } from "@/lib/api";
import { CATEGORIES, COUNCIL_AREAS, STATUSES, type Category, type CouncilArea, type Status } from "@/lib/constants";
import type { Report } from "@/lib/types";

export default function TriagePage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters. An empty string means "all".
  const [areaFilter, setAreaFilter] = useState<CouncilArea | "">("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "">("");

  // The selected report. Its id and council area are passed to the detail panel (ROR).
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Load reports when the page opens. The promise callbacks set state, which keeps the
  // effect itself free of synchronous state updates.
  useEffect(() => {
    getAllReports()
      .then((list) => {
        setReports(list);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load reports.");
      })
      .finally(() => setLoading(false));
  }, []);

  // Refresh button: call RAR again. Runs from a click, so it may set state directly.
  function handleRefresh() {
    setLoading(true);
    setError(null);
    getAllReports()
      .then((list) => setReports(list))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load reports.");
      })
      .finally(() => setLoading(false));
  }

  // The report currently selected in the list (its pk is needed for ROR).
  const selectedReport = reports.find((r) => r.id === selectedId) ?? null;

  // Called by the detail panel after a triage save: replace that report in the list.
  function handleReportUpdated(updated: Report) {
    setReports((current) => current.map((r) => (r.id === updated.id ? updated : r)));
  }

  // Called after a successful delete: remove the report and close the detail panel.
  function handleReportDeleted(deletedId: string) {
    setReports((current) => current.filter((r) => r.id !== deletedId));
    setSelectedId(null);
  }

  // Apply the filters, then sort newest first.
  const visible = useMemo(() => {
    return reports
      .filter((r) => (areaFilter ? r.pk === areaFilter : true))
      .filter((r) => (statusFilter ? r.status === statusFilter : true))
      .filter((r) => (categoryFilter ? r.category === categoryFilter : true))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [reports, areaFilter, statusFilter, categoryFilter]);

  return (
    <main className="container">
      <div className="page-header">
        <h1 className="page-title">Council triage</h1>
        <button type="button" className="button button-secondary" onClick={handleRefresh} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <div className="two-column">
        <section className="panel" aria-label="Reports">
          <div className="filters">
            <div className="form-field">
              <label htmlFor="filter-area">Area</label>
              <select id="filter-area" value={areaFilter} onChange={(e) => setAreaFilter(e.target.value as CouncilArea | "")}>
                <option value="">All areas</option>
                {COUNCIL_AREAS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="filter-status">Status</label>
              <select id="filter-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as Status | "")}>
                <option value="">All statuses</option>
                {STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="filter-category">Category</label>
              <select id="filter-category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as Category | "")}>
                <option value="">All categories</option>
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p className="message message-error" role="alert">
              {error}
            </p>
          )}

          {loading && reports.length === 0 && <p className="muted">Loading reports…</p>}

          {!loading && !error && reports.length === 0 && <p className="muted">No reports yet.</p>}

          {reports.length > 0 && (
            <p className="muted">
              Showing {visible.length} of {reports.length} reports
            </p>
          )}

          {reports.length > 0 && visible.length === 0 && <p className="muted">No reports match these filters.</p>}

          <div className="report-list">
            {visible.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                selected={report.id === selectedId}
                onSelect={setSelectedId}
              />
            ))}
          </div>
        </section>

        <section className="panel" aria-label="Report details">
          {selectedReport ? (
            // key = report id, so switching reports starts a fresh detail load.
            <ReportDetail
              key={selectedReport.id}
              id={selectedReport.id}
              pk={selectedReport.pk}
              onClose={() => setSelectedId(null)}
              onUpdated={handleReportUpdated}
              onDeleted={handleReportDeleted}
            />
          ) : (
            <p className="muted">Select a report to see its details here.</p>
          )}
        </section>
      </div>
    </main>
  );
}
