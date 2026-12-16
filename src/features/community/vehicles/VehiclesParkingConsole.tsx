"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BatteryCharging, Car, ParkingCircle, Repeat } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import type {
  EvChargingBookingItem,
  ParkingSlotItem,
  ParkingTransferItem,
  ParkingViolationItem,
  VehicleEntryLogItem,
  VehicleItem,
} from "@/types/resident-experience";

interface VehiclesParkingConsoleProps {
  communitySlug: string;
  canManageParking: boolean;
  canManageOps: boolean;
  vehicles: VehicleItem[];
  slots: ParkingSlotItem[];
  transfers: ParkingTransferItem[];
  violations: ParkingViolationItem[];
  entryLogs: VehicleEntryLogItem[];
  evBookings: EvChargingBookingItem[];
  propertyOptions: Array<{ id: string; label: string }>;
}

type VehiclesTab = "vehicles" | "parking" | "violations" | "ev";

export function VehiclesParkingConsole({
  communitySlug,
  canManageParking,
  canManageOps,
  vehicles,
  slots,
  transfers,
  violations,
  entryLogs,
  evBookings,
  propertyOptions,
}: VehiclesParkingConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/vehicles`;

  const [tab, setTab] = useState<VehiclesTab>("vehicles");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Vehicle registration
  const [vehPropertyId, setVehPropertyId] = useState(propertyOptions[0]?.id ?? "");
  const [vehType, setVehType] = useState<"car" | "bike" | "bicycle" | "ev">("car");
  const [vehReg, setVehReg] = useState("");
  const [vehModel, setVehModel] = useState("");
  const [vehColor, setVehColor] = useState("");
  const [vehSlotId, setVehSlotId] = useState("");

  // Parking slot creation (admin/security)
  const [slotCode, setSlotCode] = useState("");
  const [slotZone, setSlotZone] = useState("Basement 1");
  const [slotType, setSlotType] = useState("assigned");
  const [slotPropId, setSlotPropId] = useState("");
  const [slotEvReady, setSlotEvReady] = useState(false);

  // Transfer request
  const [txSlotId, setTxSlotId] = useState(slots[0]?.id ?? "");
  const [txToPropId, setTxToPropId] = useState(propertyOptions[0]?.id ?? "");
  const [txReason, setTxReason] = useState("");

  // Violation report
  const [violSlotId, setViolSlotId] = useState("");
  const [violReg, setViolReg] = useState("");
  const [violType, setViolType] = useState("wrong_parking");
  const [violDesc, setViolDesc] = useState("");

  // Gate entry log
  const [logReg, setLogReg] = useState("");
  const [logDirection, setLogDirection] = useState<"entry" | "exit">("entry");
  const [logGate, setLogGate] = useState("Main Gate");

  // EV Charging booking
  const evSlots = slots.filter((s) => s.isEvReady || s.slotType === "ev_charging");
  const [evSlotId, setEvSlotId] = useState(evSlots[0]?.id ?? "");
  const [evVehicleId, setEvVehicleId] = useState("");
  const [evStart, setEvStart] = useState("");
  const [evEnd, setEvEnd] = useState("");

  const guestAvailableCount = slots.filter(
    (s) => s.slotType === "guest" && s.status === "available"
  ).length;

  async function runAction(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onDone?: () => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onDone?.();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={canManageParking ? "Registered Vehicles" : "My Vehicles"}
          value={vehicles.length}
          icon={Car}
        />
        <StatCard
          label="Guest Slots Available"
          value={guestAvailableCount}
          helper={`Across ${slots.length} total slots`}
          icon={ParkingCircle}
        />
        <StatCard
          label="EV Chargers"
          value={evSlots.length}
          helper={`${evBookings.length} queue/slot bookings`}
          icon={BatteryCharging}
        />
        <StatCard
          label="Parking Reports"
          value={violations.length}
          icon={AlertTriangle}
          tone="accent"
        />
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Updated" : "Rejected"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: "vehicles", label: "Vehicles & Gate Logs" },
            { id: "parking", label: "Parking Slots & Transfers" },
            { id: "violations", label: "Wrong Parking Reports" },
            { id: "ev", label: "EV Charging Queue" },
          ] as const
        ).map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={tab === item.id ? "primary" : "secondary"}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {tab === "vehicles" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Register Vehicle</h3>
              <Select
                label="Property Unit"
                value={vehPropertyId}
                onChange={(e) => setVehPropertyId(e.target.value)}
                placeholder="Select unit (optional)"
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
              <Select
                label="Vehicle Type"
                value={vehType}
                onChange={(e) => setVehType(e.target.value as typeof vehType)}
                options={[
                  { label: "Car", value: "car" },
                  { label: "EV (Electric Vehicle)", value: "ev" },
                  { label: "Two-Wheeler / Bike", value: "bike" },
                  { label: "Bicycle", value: "bicycle" },
                ]}
              />
              <Input
                label="Registration Number"
                value={vehReg}
                onChange={(e) => setVehReg(e.target.value)}
                placeholder="GJ-01-KP-2026"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Model"
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                />
                <Input
                  label="Color"
                  value={vehColor}
                  onChange={(e) => setVehColor(e.target.value)}
                />
              </div>
              <Select
                label="Assigned Slot (Optional)"
                value={vehSlotId}
                onChange={(e) => setVehSlotId(e.target.value)}
                placeholder="No slot linked"
                options={slots.map((s) => ({
                  label: `${s.slotCode} (${s.slotType})`,
                  value: s.id,
                }))}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "register_vehicle",
                    {
                      propertyId: vehPropertyId || null,
                      vehicleType: vehType,
                      registrationNumber: vehReg,
                      vehicleModel: vehModel,
                      color: vehColor,
                      assignedParkingSlotId: vehSlotId || null,
                    },
                    "Vehicle registered.",
                    () => {
                      setVehReg("");
                      setVehModel("");
                      setVehColor("");
                    }
                  )
                }
              >
                Save Vehicle
              </Button>
            </Card>

            {canManageParking ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">Log Gate Vehicle Entry</h3>
                <Input
                  label="Registration #"
                  value={logReg}
                  onChange={(e) => setLogReg(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Direction"
                    value={logDirection}
                    onChange={(e) => setLogDirection(e.target.value as typeof logDirection)}
                    options={[
                      { label: "Entry", value: "entry" },
                      { label: "Exit", value: "exit" },
                    ]}
                  />
                  <Input
                    label="Gate"
                    value={logGate}
                    onChange={(e) => setLogGate(e.target.value)}
                  />
                </div>
                <Button
                  variant="accent"
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    runAction(
                      "log_entry",
                      { registrationNumber: logReg, direction: logDirection, gateName: logGate },
                      "Vehicle gate movement logged.",
                      () => setLogReg("")
                    )
                  }
                >
                  Record Gate Log
                </Button>
              </Card>
            ) : null}
          </div>

          <div className="space-y-5 lg:col-span-2">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Registered Vehicles</h3>
              {vehicles.length === 0 ? (
                <EmptyState
                  icon={Car}
                  title="No vehicles registered"
                  description="Vehicle registrations are kept private to the owner, gate security, and operations admins."
                />
              ) : (
                <div className="divide-y divide-border text-xs">
                  {vehicles.map((v) => (
                    <div key={v.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-foreground">
                          {v.registrationNumber} • {v.vehicleModel}
                        </p>
                        <p className="text-muted">
                          {v.vehicleType.toUpperCase()} {v.color ? `• ${v.color}` : ""}
                        </p>
                      </div>
                      <Badge tone="brand">{v.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Vehicle Gate Entry History</h3>
              {entryLogs.length === 0 ? (
                <p className="text-xs text-muted">No vehicle gate movements logged yet.</p>
              ) : (
                <div className="divide-y divide-border text-xs">
                  {entryLogs.map((l) => (
                    <div key={l.id} className="flex items-center justify-between py-2">
                      <div>
                        <span className="font-semibold text-foreground">
                          {l.registrationNumber}
                        </span>
                        <span className="ml-2 text-muted">• {l.gateName}</span>
                      </div>
                      <Badge tone={l.direction === "entry" ? "success" : "neutral"}>
                        {l.direction} • {new Date(l.createdAt).toLocaleTimeString()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "parking" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            {canManageParking ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">Create Parking Slot</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Slot Code"
                    value={slotCode}
                    onChange={(e) => setSlotCode(e.target.value)}
                    placeholder="B1-104"
                  />
                  <Input
                    label="Zone"
                    value={slotZone}
                    onChange={(e) => setSlotZone(e.target.value)}
                  />
                </div>
                <Select
                  label="Slot Type"
                  value={slotType}
                  onChange={(e) => setSlotType(e.target.value)}
                  options={[
                    { label: "Assigned Resident", value: "assigned" },
                    { label: "Guest Parking", value: "guest" },
                    { label: "EV Charging", value: "ev_charging" },
                    { label: "Two-Wheeler", value: "two_wheeler" },
                    { label: "Accessible", value: "accessible" },
                  ]}
                />
                <Select
                  label="Assign to Unit (Optional)"
                  value={slotPropId}
                  onChange={(e) => setSlotPropId(e.target.value)}
                  placeholder="Unassigned / Shared"
                  options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={slotEvReady}
                    onChange={(e) => setSlotEvReady(e.target.checked)}
                  />
                  <span>EV Charger Installed</span>
                </label>
                <Button
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    runAction(
                      "create_slot",
                      {
                        slotCode,
                        zoneLabel: slotZone,
                        slotType,
                        assignedPropertyId: slotPropId || null,
                        isEvReady: slotEvReady,
                      },
                      "Parking slot created.",
                      () => setSlotCode("")
                    )
                  }
                >
                  Add Slot
                </Button>
              </Card>
            ) : null}

            <Card className="space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Repeat className="h-4 w-4 text-brand" aria-hidden="true" />
                <h3>Request Parking Slot Transfer</h3>
              </div>
              <Select
                label="Parking Slot"
                value={txSlotId}
                onChange={(e) => setTxSlotId(e.target.value)}
                options={slots.map((s) => ({
                  label: `${s.slotCode} (${s.slotType})`,
                  value: s.id,
                }))}
              />
              <Select
                label="Target Property Unit"
                value={txToPropId}
                onChange={(e) => setTxToPropId(e.target.value)}
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
              <Textarea
                label="Reason"
                value={txReason}
                onChange={(e) => setTxReason(e.target.value)}
              />
              <Button
                variant="outline"
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "request_transfer",
                    { slotId: txSlotId, toPropertyId: txToPropId, reason: txReason },
                    "Transfer request submitted for committee review.",
                    () => setTxReason("")
                  )
                }
              >
                Submit Transfer Request
              </Button>
            </Card>
          </div>

          <div className="space-y-5 lg:col-span-2">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">
                Community Parking &amp; Guest Availability ({slots.length})
              </h3>
              {slots.length === 0 ? (
                <EmptyState
                  icon={ParkingCircle}
                  title="No parking slots configured"
                  description="Resident, guest, two-wheeler, and EV charging slots appear here."
                />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {slots.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-md border border-border p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{s.slotCode}</p>
                        <p className="text-muted">
                          {s.slotType.replaceAll("_", " ")}
                          {s.zoneLabel ? ` • ${s.zoneLabel}` : ""}
                        </p>
                      </div>
                      <Badge tone={s.status === "available" ? "success" : "neutral"}>
                        {s.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {transfers.length > 0 ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">Slot Transfer Requests</h3>
                <div className="divide-y divide-border text-xs">
                  {transfers.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-foreground">{t.reason}</p>
                        <p className="text-muted">Status: {t.status}</p>
                      </div>
                      {canManageOps && t.status === "pending" ? (
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            loading={busy}
                            onClick={() =>
                              runAction(
                                "review_transfer",
                                { transferId: t.id, decision: "approved" },
                                "Transfer approved."
                              )
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busy}
                            onClick={() =>
                              runAction(
                                "review_transfer",
                                { transferId: t.id, decision: "rejected" },
                                "Transfer rejected."
                              )
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "violations" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Report Wrong Parking</h3>
            <Input
              label="Offending Vehicle Reg #"
              value={violReg}
              onChange={(e) => setViolReg(e.target.value)}
            />
            <Select
              label="Affected Slot (Optional)"
              value={violSlotId}
              onChange={(e) => setViolSlotId(e.target.value)}
              placeholder="Common driveway / Unspecified"
              options={slots.map((s) => ({ label: s.slotCode, value: s.id }))}
            />
            <Select
              label="Violation Type"
              value={violType}
              onChange={(e) => setViolType(e.target.value)}
              options={[
                { label: "Wrong Parking Spot", value: "wrong_parking" },
                { label: "Unauthorized Guest Slot Use", value: "unauthorized_guest_slot" },
                { label: "EV Charger Overstay", value: "ev_overstay" },
                { label: "Blocking Driveway", value: "blocking_driveway" },
                { label: "Other", value: "other" },
              ]}
            />
            <Textarea
              label="Description"
              value={violDesc}
              onChange={(e) => setViolDesc(e.target.value)}
            />
            <Button
              variant="accent"
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "report_violation",
                  {
                    slotId: violSlotId || null,
                    vehicleRegistration: violReg,
                    violationType: violType,
                    description: violDesc,
                  },
                  "Parking violation logged for security follow-up.",
                  () => {
                    setViolReg("");
                    setViolDesc("");
                  }
                )
              }
            >
              Submit Report
            </Button>
          </Card>

          <Card className="space-y-3 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">Parking Violation History</h3>
            {violations.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title="No parking violations"
                description="Submitted wrong-parking reports and warnings appear here."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {violations.map((v) => (
                  <div key={v.id} className="py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">
                        {v.vehicleRegistration} • {v.violationType.replaceAll("_", " ")}
                      </span>
                      <Badge tone={v.status === "open" ? "accent" : "neutral"}>{v.status}</Badge>
                    </div>
                    <p className="mt-1 text-muted">{v.description}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "ev" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Book EV Charging Station</h3>
            <Select
              label="EV Charging Slot"
              value={evSlotId}
              onChange={(e) => setEvSlotId(e.target.value)}
              placeholder={evSlots.length === 0 ? "No EV stations added" : "Choose EV slot"}
              options={evSlots.map((s) => ({
                label: `${s.slotCode} (${s.evChargerStatus ?? "available"})`,
                value: s.id,
              }))}
            />
            <Select
              label="EV Vehicle (Optional)"
              value={evVehicleId}
              onChange={(e) => setEvVehicleId(e.target.value)}
              placeholder="Select EV"
              options={vehicles
                .filter((v) => v.vehicleType === "ev")
                .map((v) => ({ label: v.registrationNumber, value: v.id }))}
            />
            <Input
              label="Start Time"
              type="datetime-local"
              value={evStart}
              onChange={(e) => setEvStart(e.target.value)}
            />
            <Input
              label="End Time"
              type="datetime-local"
              value={evEnd}
              onChange={(e) => setEvEnd(e.target.value)}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() => {
                const sDate = evStart ? new Date(evStart) : null;
                const eDate = evEnd ? new Date(evEnd) : null;
                if (
                  !sDate ||
                  !eDate ||
                  Number.isNaN(sDate.getTime()) ||
                  Number.isNaN(eDate.getTime())
                ) {
                  setFeedback({ tone: "error", message: "Choose valid start and end times." });
                  return;
                }
                runAction(
                  "book_ev",
                  {
                    slotId: evSlotId,
                    vehicleId: evVehicleId || null,
                    startsAt: sDate.toISOString(),
                    endsAt: eDate.toISOString(),
                  },
                  "EV charging slot / queue entry booked.",
                  () => {
                    setEvStart("");
                    setEvEnd("");
                  }
                );
              }}
            >
              Reserve / Join EV Queue
            </Button>
          </Card>

          <Card className="space-y-3 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">
              EV Charging Queue &amp; Bookings
            </h3>
            {evBookings.length === 0 ? (
              <EmptyState
                icon={BatteryCharging}
                title="No EV charging reservations"
                description="EV station queue bookings appear here without exposing smart-meter billing integration."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {evBookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-foreground">
                        Queue #{b.queuePosition} •{" "}
                        {b.isOwn ? "Your EV Booking" : "Neighbor Booking"}
                      </p>
                      <p className="text-muted">
                        {new Date(b.startsAt).toLocaleString()} →{" "}
                        {new Date(b.endsAt).toLocaleString()}
                      </p>
                    </div>
                    <Badge tone={b.status === "confirmed" ? "success" : "brand"}>{b.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
