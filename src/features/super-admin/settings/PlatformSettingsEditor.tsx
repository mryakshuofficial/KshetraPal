"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";
import type { PlatformSettingItem } from "@/types/governance";

interface PlatformSettingsEditorProps {
  settings: PlatformSettingItem[];
}

export function PlatformSettingsEditor({ settings }: PlatformSettingsEditorProps) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(settings.map((s) => [s.key, JSON.stringify(s.value, null, 2)]))
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  async function handleSave(key: string) {
    setFeedback(null);
    setSavingKey(key);
    try {
      const response = await fetch("/api/super-admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ key, valueJson: drafts[key] ?? "{}" }),
      });

      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setFeedback({ tone: "error", message: payload.error?.message ?? "Save failed." });
        return;
      }

      setFeedback({ tone: "success", message: `Updated ${key}.` });
      router.refresh();
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <Alert tone={feedback.tone} title="Platform Settings">
          {feedback.message}
        </Alert>
      ) : null}

      {settings.map((item) => (
        <Card key={item.key} className="space-y-3">
          <div>
            <p className="font-mono text-sm font-semibold text-foreground">{item.key}</p>
            {item.description ? <p className="text-xs text-muted">{item.description}</p> : null}
          </div>
          <Textarea
            aria-label={`JSON value for ${item.key}`}
            className="font-mono text-xs"
            value={drafts[item.key] ?? "{}"}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [item.key]: e.target.value }))}
          />
          <Button
            size="sm"
            variant="primary"
            loading={savingKey === item.key}
            onClick={() => handleSave(item.key)}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Setting</span>
          </Button>
        </Card>
      ))}
    </div>
  );
}
