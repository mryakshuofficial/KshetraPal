"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BatteryCharging } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { formatMoney } from "@/lib/utils/money";
import type { EvStationItem } from "@/types/phase08-10";

interface EvAdvancedPanelProps {
  communitySlug: string;
  canManage: boolean;
  stations: EvStationItem[];
  bookings: Array<{
    id: string;
    vehicleNumber: string;
    slotStart: string;
    status: string;
    priorityTier: string;
    kwhConsumed: number | null;
    idleMinutes: number;
    computedFee: number | null;
  }>;
}

export function EvAdvancedPanel({
  communitySlug,
  canManage,
  stations,
  bookings,
}: EvAdvancedPanelProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/vehicles/ev`;

  const [stationCode, setStationCode] = useState("");
  const [zone, setZone] = useState("Basement EV Bay");
  const [ratePerKwh, setRatePerKwh] = useState("12");
  const [idleFee, setIdleFee] = useState("50");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAddStation(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await postCommunityAction(endpoint, "create_station", {
      stationCode: stationCode || `EV-${stations.length + 1}`,
      locationZone: zone,
      powerKw: 7.4,
      ratePerKwh: Number(ratePerKwh) || 12,
      idleFeePerHour: Number(idleFee) || 50,
    });
    setBusy(false);
    setFeedback(res.ok ? "EV charging station added." : res.message);
    if (res.ok) router.refresh();
  }

  async function handleComplete(bookingId: string) {
    setBusy(true);
    const res = await postCommunityAction<{ computedFee: number }>(endpoint, "complete_session", {
      bookingId,
      kwhConsumed: 18.5,
      idleMinutes: 30,
    });
    setBusy(false);
    setFeedback(
      res.ok
        ? `Session finalized. Computed energy + idle fee: ${formatMoney(res.data.computedFee)} (requires authorized ledger billing).`
        : res.message
    );
    if (res.ok) router.refresh();
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <BatteryCharging className="h-4 w-4 text-brand" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">
          EV Stations, Priority Queue &amp; Idle Fee Estimator
        </h3>
      </div>

      {feedback ? (
        <Alert tone="info" title="EV Charging">
          {feedback}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {canManage ? (
          <form
            onSubmit={handleAddStation}
            className="space-y-3 rounded-lg border border-border p-4"
          >
            <p className="text-xs font-semibold text-foreground">Add Charging Station</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Station Code"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value)}
                placeholder="EV-B1-01"
              />
              <Input label="Zone" value={zone} onChange={(e) => setZone(e.target.value)} />
              <Input
                label="Rate / kWh (INR)"
                type="number"
                value={ratePerKwh}
                onChange={(e) => setRatePerKwh(e.target.value)}
              />
              <Input
                label="Idle Fee / Hr (INR)"
                type="number"
                value={idleFee}
                onChange={(e) => setIdleFee(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm" loading={busy}>
              Save Station
            </Button>
          </form>
        ) : null}

        <div className="space-y-2 text-xs">
          <p className="font-semibold text-foreground">
            Stations ({stations.length}) &amp; Priority Queue
          </p>
          {stations.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded border border-border p-2.5"
            >
              <span>
                <span className="font-mono font-semibold text-brand">{s.stationCode}</span> ·{" "}
                {s.locationZone} ({s.powerKw} kW)
              </span>
              <Badge tone="brand">INR {s.ratePerKwh}/kWh</Badge>
            </div>
          ))}
          {bookings.slice(0, 4).map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded bg-surface-subtle p-2.5"
            >
              <span>
                {b.vehicleNumber} ({b.priorityTier}) · {b.status}
                {b.computedFee !== null ? ` · Fee ${formatMoney(b.computedFee)}` : ""}
              </span>
              {canManage && b.status !== "completed" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy}
                  onClick={() => handleComplete(b.id)}
                >
                  Finalize Session
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
