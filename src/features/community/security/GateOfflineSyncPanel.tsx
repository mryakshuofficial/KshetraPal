"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import type { GateSyncEventItem, PatrolLogItem, ShiftHandoverItem } from "@/types/phase08-10";

interface QueuedOfflineEvent {
  clientEventId: string;
  eventType: "visitor_checkin" | "qr_verify" | "vehicle_entry" | "patrol_ping";
  payload: Record<string, unknown>;
  clientRecordedAt: string;
}

interface GateOfflineSyncPanelProps {
  communitySlug: string;
  initialSyncEvents: GateSyncEventItem[];
  initialPatrols: PatrolLogItem[];
  initialHandovers: ShiftHandoverItem[];
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getOnlineServerSnapshot() {
  return true;
}

const QUEUE_EVENT = "kp-gate-queue-change";

function subscribeQueue(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(QUEUE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(QUEUE_EVENT, cb);
  };
}

export function GateOfflineSyncPanel({
  communitySlug,
  initialSyncEvents,
  initialPatrols,
  initialHandovers,
}: GateOfflineSyncPanelProps) {
  const router = useRouter();
  const storageKey = `kp-gate-queue-${communitySlug}`;
  const endpoint = `/api/c/${communitySlug}/security/advanced`;

  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);
  const rawQueueJson = useSyncExternalStore(
    subscribeQueue,
    () => window.localStorage.getItem(storageKey) ?? "[]",
    () => "[]"
  );

  let queue: QueuedOfflineEvent[] = [];
  try {
    queue = JSON.parse(rawQueueJson) as QueuedOfflineEvent[];
  } catch {
    queue = [];
  }

  const [checkpoint, setCheckpoint] = useState("North Perimeter Gate");
  const [incomingGuard, setIncomingGuard] = useState("");
  const [keysNote, setKeysNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw-gate.js").catch(() => {});
    }
  }, []);

  function persistQueue(next: QueuedOfflineEvent[]) {
    window.localStorage.setItem(storageKey, JSON.stringify(next));
    window.dispatchEvent(new Event(QUEUE_EVENT));
  }

  function handleQueueOfflineEvent(eventType: QueuedOfflineEvent["eventType"]) {
    const evt: QueuedOfflineEvent = {
      clientEventId: `gate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      eventType,
      payload: { checkpoint, offlineCaptured: !online },
      clientRecordedAt: new Date().toISOString(),
    };
    persistQueue([evt, ...queue]);
    setFeedback(`Queued ${eventType} locally (${evt.clientEventId}). Ready for idempotent sync.`);
  }

  async function handleSyncNow() {
    if (queue.length === 0) return;
    setBusy(true);
    const res = await postCommunityAction<{
      synced: number;
      duplicatesIgnored: number;
      conflicts: number;
    }>(endpoint, "sync_offline_batch", { events: queue });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.message);
      return;
    }
    persistQueue([]);
    setFeedback(
      `Synced ${res.data.synced}, ignored ${res.data.duplicatesIgnored} duplicates, ${res.data.conflicts} conflicts.`
    );
    router.refresh();
  }

  async function handleLogPatrol() {
    setBusy(true);
    const res = await postCommunityAction(endpoint, "log_patrol", {
      checkpointName: checkpoint,
      patrolStatus: "clear",
    });
    setBusy(false);
    setFeedback(res.ok ? "Patrol checkpoint recorded." : res.message);
    if (res.ok) router.refresh();
  }

  async function handleHandover() {
    setBusy(true);
    const res = await postCommunityAction(endpoint, "log_handover", {
      gateName: "Main Gate",
      incomingGuardName: incomingGuard || "Next Shift Guard",
      keysHandedOver: keysNote || "All gate keys verified",
    });
    setBusy(false);
    setFeedback(res.ok ? "Shift handover logged." : res.message);
    if (res.ok) router.refresh();
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">
            Offline-First Gate PWA Queue, Patrols &amp; Shift Handovers
          </h3>
        </div>
        <Badge tone={online ? "success" : "accent"}>
          {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {online ? "Online" : "Offline Local Mode"}
        </Badge>
      </div>

      {feedback ? (
        <Alert tone="info" title="Gate Operations">
          {feedback}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2.5 rounded-lg border border-border p-3.5 text-xs">
          <p className="font-semibold text-foreground">
            Local Offline Event Queue ({queue.length} pending)
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleQueueOfflineEvent("qr_verify")}
            >
              Queue QR Scan
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleQueueOfflineEvent("vehicle_entry")}
            >
              Queue Vehicle Gate
            </Button>
            <Button size="sm" loading={busy} disabled={queue.length === 0} onClick={handleSyncNow}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sync Batch ({queue.length})</span>
            </Button>
          </div>
          {initialSyncEvents.slice(0, 2).map((e) => (
            <p key={e.id} className="text-muted">
              Synced: {e.eventType} ({e.syncStatus})
            </p>
          ))}
        </div>

        <div className="space-y-2.5 rounded-lg border border-border p-3.5 text-xs">
          <Input
            label="Security Patrol Checkpoint"
            value={checkpoint}
            onChange={(e) => setCheckpoint(e.target.value)}
          />
          <Button size="sm" loading={busy} onClick={handleLogPatrol}>
            Log Patrol Check ({initialPatrols.length})
          </Button>
        </div>

        <div className="space-y-2.5 rounded-lg border border-border p-3.5 text-xs">
          <Input
            label="Shift Handover -> Incoming Guard"
            placeholder="Guard Full Name"
            value={incomingGuard}
            onChange={(e) => setIncomingGuard(e.target.value)}
          />
          <Input
            label="Keys / Equipment Note"
            placeholder="Main gate keys & handheld scanner"
            value={keysNote}
            onChange={(e) => setKeysNote(e.target.value)}
          />
          <Button size="sm" variant="secondary" loading={busy} onClick={handleHandover}>
            Record Handover ({initialHandovers.length})
          </Button>
        </div>
      </div>

      <p className="text-[11px] text-muted">
        Gate Hardware Interfaces: CCTV RTSP &amp; ANPR Number Plate adapters are prepared cleanly
        (`unconfigured` in this build); QR &amp; manual entry operate locally with idempotent
        deduplication.
      </p>
    </Card>
  );
}
