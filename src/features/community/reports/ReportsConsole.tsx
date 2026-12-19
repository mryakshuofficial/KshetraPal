"use client";

import { useMemo, useState } from "react";
import { BarChart3, Download, FileSpreadsheet } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/features/shared/components/EmptyState";

export type ReportDatasetKey = "finance" | "complaints" | "visitors" | "safety" | "properties";

export interface ReportDataset {
  key: ReportDatasetKey;
  label: string;
  description: string;
  columns: ReadonlyArray<{ key: string; header: string }>;
  rows: ReadonlyArray<Record<string, string>>;
}

interface ReportsConsoleProps {
  communityName: string;
  datasets: ReadonlyArray<ReportDataset>;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  if (safe.includes(",") || safe.includes('"')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function ReportsConsole({ communityName, datasets }: ReportsConsoleProps) {
  const [selectedKey, setSelectedKey] = useState<ReportDatasetKey>(datasets[0]?.key ?? "finance");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [downloadedMsg, setDownloadedMsg] = useState<string | null>(null);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.key === selectedKey) ?? datasets[0],
    [datasets, selectedKey]
  );

  const availableStatuses = useMemo(() => {
    if (!activeDataset) return [];
    const set = new Set<string>();
    for (const row of activeDataset.rows) {
      if (row.status) set.add(row.status);
    }
    return Array.from(set).sort();
  }, [activeDataset]);

  const filteredRows = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      const rowDate = (row.date ?? "").slice(0, 10);
      if (fromDate && rowDate && rowDate < fromDate) return false;
      if (toDate && rowDate && rowDate > toDate) return false;
      return true;
    });
  }, [activeDataset, statusFilter, fromDate, toDate]);

  function handleDownloadCsv() {
    if (!activeDataset || filteredRows.length === 0) return;
    const header = activeDataset.columns.map((c) => escapeCsvCell(c.header)).join(",");
    const body = filteredRows.map((row) =>
      activeDataset.columns.map((c) => escapeCsvCell(row[c.key] ?? "")).join(",")
    );
    const csv = [header, ...body].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${communityName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${activeDataset.key}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadedMsg(`Downloaded ${filteredRows.length} rows as CSV.`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Choose a report, filter by date or status, preview real community records, and download CSV."
        badge={
          <Badge tone="brand">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Live Data
          </Badge>
        }
        action={
          <Button
            variant="primary"
            disabled={!activeDataset || filteredRows.length === 0}
            onClick={handleDownloadCsv}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download Report (CSV)
          </Button>
        }
      />

      {downloadedMsg ? (
        <Alert tone="success" title="Export Complete">
          {downloadedMsg}
        </Alert>
      ) : null}

      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Select
              id="report-type"
              label="Choose Report"
              value={selectedKey}
              options={datasets.map((ds) => ({
                value: ds.key,
                label: `${ds.label} (${ds.rows.length})`,
              }))}
              onChange={(e) => {
                setSelectedKey(e.target.value as ReportDatasetKey);
                setStatusFilter("all");
                setDownloadedMsg(null);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-from" className="text-xs font-medium text-foreground">
              From Date
            </label>
            <Input
              id="report-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-to" className="text-xs font-medium text-foreground">
              To Date
            </label>
            <Input
              id="report-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Select
              id="report-status"
              label="Status Filter"
              value={statusFilter}
              options={[
                { value: "all", label: "All Statuses" },
                ...availableStatuses.map((status) => ({
                  value: status,
                  label: status.replace(/_/g, " "),
                })),
              ]}
              onChange={(e) => setStatusFilter(e.target.value)}
            />
          </div>
        </div>

        {activeDataset ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
            <span>{activeDataset.description}</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileSpreadsheet className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              {filteredRows.length} matching records
            </span>
          </div>
        ) : null}
      </Card>

      {activeDataset ? (
        <DataTable<Record<string, string>>
          caption={`${activeDataset.label} preview`}
          columns={activeDataset.columns.map((col) => ({
            key: col.key,
            header: col.header,
            render: (row: Record<string, string>) =>
              col.key === "status" && row[col.key] ? (
                <Badge tone="neutral">{(row[col.key] ?? "").replace(/_/g, " ")}</Badge>
              ) : (
                row[col.key] || "—"
              ),
          }))}
          rows={filteredRows.map((row, idx) => ({ ...row, _idx: String(idx) }))}
          getRowKey={(row) => row.id ?? row._idx ?? ""}
          emptyState={
            <EmptyState
              icon={BarChart3}
              title="No matching records for this report"
              description="Adjust the date range or status filter, or add records in the source module before exporting."
            />
          }
        />
      ) : null}
    </div>
  );
}
