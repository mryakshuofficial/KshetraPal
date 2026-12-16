"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FolderLock, PackageCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { cn } from "@/lib/utils/cn";
import type { CommunityAssetItem, CommunityDocumentItem } from "@/types/phase08-10";

interface DocumentsAssetsConsoleProps {
  communitySlug: string;
  canManageDocuments: boolean;
  documents: CommunityDocumentItem[];
  assets: CommunityAssetItem[];
  importBatches: Array<{
    id: string;
    importTarget: string;
    status: string;
    validCount: number;
    errorCount: number;
    createdAt: string;
  }>;
}

type DocsTab = "documents" | "assets" | "importer";

export function DocumentsAssetsConsole({
  communitySlug,
  canManageDocuments,
  documents,
  assets,
  importBatches,
}: DocumentsAssetsConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/documents`;

  const [tab, setTab] = useState<DocsTab>("documents");
  const [search, setSearch] = useState("");
  const [docCategory, setDocCategory] = useState("legal");
  const [docTitle, setDocTitle] = useState("");
  const [docPath, setDocPath] = useState("bylaws-v1.pdf");
  const [docVisibility, setDocVisibility] = useState<
    "community_all" | "committee_only" | "owner_only"
  >("community_all");

  const [assetTag, setAssetTag] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assetCat, setAssetCat] = useState("Lift / Generator");
  const [assetLoc, setAssetLoc] = useState("Block A");
  const [amcUntil, setAmcUntil] = useState("");

  const [importTarget, setImportTarget] = useState<"assets" | "properties">("assets");
  const [rawCsv, setRawCsv] = useState(
    "asset_tag,name,category,location_text\nDG-01,Main Diesel Generator,Power,Basement"
  );
  const [previewBatchId, setPreviewBatchId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  async function act<T = Record<string, unknown>>(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction<T>(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return null;
    }
    setFeedback({ tone: "success", message: successMsg });
    router.refresh();
    return res.data;
  }

  const filteredDocs = documents.filter(
    (d) =>
      !search.trim() ||
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Documents, Assets &amp; Smart Importer
        </h1>
        <p className="text-sm text-muted">
          Scoped community document vault, equipment AMC/warranty register, and dry-run CSV/Excel
          importer with rollback.
        </p>
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Saved" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { key: "documents", label: `Documents (${documents.length})` },
            { key: "assets", label: `Assets & AMC (${assets.length})` },
            ...(canManageDocuments
              ? [{ key: "importer", label: "CSV / Smart Importer" } as const]
              : []),
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "min-h-11 cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold",
              tab === t.key
                ? "bg-brand text-brand-foreground"
                : "border border-border bg-surface text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "documents" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 p-5 lg:col-span-4">
            <h2 className="text-sm font-semibold text-foreground">Register Vault Document</h2>
            <Select
              label="Category"
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              options={[
                { label: "Society Legal", value: "legal" },
                { label: "Property Document", value: "property" },
                { label: "Rental Agreement", value: "rental_agreement" },
                { label: "Financial Receipt", value: "financial_receipt" },
                { label: "Meeting Record", value: "meeting" },
                { label: "Staff Document", value: "staff" },
                { label: "Emergency SOP", value: "emergency" },
                { label: "Resident Document", value: "resident" },
              ]}
            />
            <Input
              label="Title"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Society Bye-Laws 2026"
            />
            <Input
              label="Private Storage File Key"
              value={docPath}
              onChange={(e) => setDocPath(e.target.value)}
            />
            <Select
              label="Access Visibility"
              value={docVisibility}
              onChange={(e) => setDocVisibility(e.target.value as typeof docVisibility)}
              options={[
                ...(canManageDocuments
                  ? [
                      { label: "Community Members", value: "community_all" },
                      { label: "Committee / Admin Only", value: "committee_only" },
                    ]
                  : []),
                { label: "Private Owner Only", value: "owner_only" },
              ]}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                act(
                  "create_document",
                  {
                    category: docCategory,
                    title: docTitle || "Community Document",
                    visibility: canManageDocuments ? docVisibility : "owner_only",
                    storagePath: docPath,
                    mimeType: "application/pdf",
                    fileSizeBytes: 24576,
                  },
                  "Document registered in tenant-scoped vault."
                )
              }
            >
              Save Document Record
            </Button>
          </Card>

          <div className="space-y-3 lg:col-span-8">
            <Input
              aria-label="Search documents"
              placeholder="Search titles or categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {filteredDocs.length === 0 ? (
              <EmptyState
                icon={FolderLock}
                title="No documents visible"
                description="Legal bylaws, receipts, property deeds, and private files matching your access level appear here."
              />
            ) : (
              filteredDocs.map((doc) => (
                <Card
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{doc.title}</p>
                    <p className="text-xs text-muted">
                      {doc.category.replaceAll("_", " ")} · v{doc.currentVersion} ·{" "}
                      <span className="font-mono">{doc.storagePath}</span>
                    </p>
                  </div>
                  <Badge tone={doc.visibility === "community_all" ? "success" : "brand"}>
                    {doc.visibility.replaceAll("_", " ")}
                  </Badge>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "assets" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {canManageDocuments ? (
            <Card className="space-y-3 p-5 lg:col-span-4">
              <h2 className="text-sm font-semibold text-foreground">Register Asset</h2>
              <Input
                label="Asset Tag"
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
              />
              <Input
                label="Equipment Name"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
              />
              <Input
                label="Category"
                value={assetCat}
                onChange={(e) => setAssetCat(e.target.value)}
              />
              <Input
                label="Location"
                value={assetLoc}
                onChange={(e) => setAssetLoc(e.target.value)}
              />
              <Input
                label="AMC Valid Until"
                type="date"
                value={amcUntil}
                onChange={(e) => setAmcUntil(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  act(
                    "create_asset",
                    {
                      assetTag: assetTag || `AST-${Date.now().toString().slice(-4)}`,
                      name: assetName || "Common Pump",
                      category: assetCat,
                      locationText: assetLoc,
                      amcUntil: amcUntil || undefined,
                    },
                    "Asset added to inventory."
                  )
                }
              >
                Add Asset
              </Button>
            </Card>
          ) : null}

          <div className={cn("space-y-3", canManageDocuments ? "lg:col-span-8" : "lg:col-span-12")}>
            {assets.length === 0 ? (
              <EmptyState
                icon={PackageCheck}
                title="No equipment assets recorded"
                description="Track lifts, generators, pumps, solar panels, warranty expiry, and AMC history."
              />
            ) : (
              assets.map((a) => (
                <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      <span className="font-mono text-brand">{a.assetTag}</span> · {a.name}
                    </p>
                    <p className="text-xs text-muted">
                      {a.category} · {a.locationText}
                      {a.amcUntil ? ` · AMC until ${a.amcUntil}` : ""}
                    </p>
                  </div>
                  <Badge tone={a.status === "active" ? "success" : "accent"}>{a.status}</Badge>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "importer" && canManageDocuments ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 p-5 lg:col-span-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <FileSpreadsheet className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>AI-Assisted CSV / Excel Preview Importer</span>
            </div>
            <Select
              label="Target Module"
              value={importTarget}
              onChange={(e) => setImportTarget(e.target.value as "assets" | "properties")}
              options={[
                { label: "Assets Inventory", value: "assets" },
                { label: "Properties Units", value: "properties" },
              ]}
            />
            <Textarea
              label="Paste CSV Data"
              value={rawCsv}
              onChange={(e) => setRawCsv(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                loading={busy}
                onClick={async () => {
                  const data = await act<{
                    batchId: string;
                    validCount: number;
                    errorCount: number;
                  }>(
                    "preview_import",
                    { importTarget, sourceFormat: "csv", rawCsv },
                    "Dry-run preview completed."
                  );
                  if (data?.batchId) setPreviewBatchId(data.batchId);
                }}
              >
                Preview &amp; Validate
              </Button>
              {previewBatchId ? (
                <Button
                  variant="accent"
                  loading={busy}
                  onClick={() =>
                    act("commit_import", { batchId: previewBatchId }, "Validated rows imported!")
                  }
                >
                  Confirm &amp; Commit Batch
                </Button>
              ) : null}
            </div>
          </Card>

          <div className="space-y-3 lg:col-span-6">
            <h2 className="text-sm font-semibold text-foreground">Import History &amp; Rollback</h2>
            {importBatches.map((b) => (
              <Card key={b.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                <div>
                  <p className="font-semibold text-foreground">
                    {b.importTarget} ({b.validCount} valid, {b.errorCount} errors)
                  </p>
                  <p className="text-muted">{new Date(b.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={b.status === "committed" ? "success" : "neutral"}>{b.status}</Badge>
                  {b.status === "committed" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy}
                      onClick={() =>
                        act("rollback_import", { batchId: b.id }, "Batch rolled back cleanly.")
                      }
                    >
                      Rollback
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
