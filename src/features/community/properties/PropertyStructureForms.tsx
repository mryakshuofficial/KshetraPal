"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Layers, Plus, Save } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { BUILDING_KINDS, OCCUPANCY_STATUSES, OWNERSHIP_STATUSES } from "@/schemas/properties";
import {
  PROPERTY_ENTITY_TYPES,
  PROPERTY_TYPE_LABELS,
  type PropertyEntityType,
  type PropertyHierarchyOverview,
  type PropertyUnitItem,
} from "@/types/properties";

interface PropertyStructureFormsProps {
  communitySlug: string;
  data: PropertyHierarchyOverview;
  editingUnit?: PropertyUnitItem | null;
  onFinishEdit?: () => void;
}

type StructureTab = "unit" | "sector" | "building" | "floor";

const KIND_OPTIONS = BUILDING_KINDS.map((k) => ({ label: k, value: k }));
const TYPE_OPTIONS = PROPERTY_ENTITY_TYPES.map((t) => ({
  label: PROPERTY_TYPE_LABELS[t],
  value: t,
}));
const OCCUPANCY_OPTIONS = OCCUPANCY_STATUSES.map((s) => ({
  label: s.replace("_", " "),
  value: s,
}));
const OWNERSHIP_OPTIONS = OWNERSHIP_STATUSES.map((s) => ({
  label: s.replace("_", " "),
  value: s,
}));

export function PropertyStructureForms({
  communitySlug,
  data,
  editingUnit = null,
  onFinishEdit,
}: PropertyStructureFormsProps) {
  const router = useRouter();
  const [tab, setTab] = useState<StructureTab>("unit");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Sector form state
  const [sectorName, setSectorName] = useState("");
  const [sectorCode, setSectorCode] = useState("");

  // Building form state
  const [buildingSectorId, setBuildingSectorId] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [buildingKind, setBuildingKind] = useState("building");
  const [totalFloors, setTotalFloors] = useState("");

  // Floor form state
  const [floorBuildingId, setFloorBuildingId] = useState(data.buildings[0]?.id ?? "");
  const [floorNumber, setFloorNumber] = useState("1");
  const [floorLabel, setFloorLabel] = useState("Floor 1");

  // Unit form state
  const [unitSectorId, setUnitSectorId] = useState(editingUnit?.sectorId ?? "");
  const [unitBuildingId, setUnitBuildingId] = useState(editingUnit?.buildingId ?? "");
  const [unitFloorId, setUnitFloorId] = useState(editingUnit?.floorId ?? "");
  const [propertyNumber, setPropertyNumber] = useState(editingUnit?.propertyNumber ?? "");
  const [propertyType, setPropertyType] = useState<PropertyEntityType>(
    editingUnit?.propertyType ?? "apartment"
  );
  const [customType, setCustomType] = useState(editingUnit?.customPropertyType ?? "");
  const [occupancyStatus, setOccupancyStatus] = useState(editingUnit?.occupancyStatus ?? "vacant");
  const [ownershipStatus, setOwnershipStatus] = useState(
    editingUnit?.ownershipStatus ?? "owner_occupied"
  );
  const [ownerMembershipId, setOwnerMembershipId] = useState(editingUnit?.ownerMembershipId ?? "");
  const [tenantMembershipId, setTenantMembershipId] = useState(
    editingUnit?.tenantMembershipId ?? ""
  );
  const [areaSqft, setAreaSqft] = useState(
    editingUnit?.areaSqft ? String(editingUnit.areaSqft) : ""
  );
  const [floorPlanZone, setFloorPlanZone] = useState(editingUnit?.floorPlanZone ?? "");

  async function postJson(path: string, body: unknown, successMessage: string) {
    setFeedback(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/c/${communitySlug}/properties/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !payload.ok) {
        setFeedback({ tone: "error", message: payload.error?.message ?? "Operation failed." });
        return false;
      }
      setFeedback({ tone: "success", message: successMessage });
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  const sectorOptions = data.sectors.map((s) => ({ label: s.name, value: s.id }));
  const buildingOptions = data.buildings.map((b) => ({
    label: `${b.name} (${b.buildingKind})`,
    value: b.id,
  }));
  const filteredFloors = unitBuildingId
    ? data.floors.filter((f) => f.buildingId === unitBuildingId)
    : data.floors;
  const floorOptions = filteredFloors.map((f) => ({ label: f.label, value: f.id }));
  const memberOptions = data.members.map((m) => ({
    label: `${m.fullName} (${m.roleKey})`,
    value: m.membershipId,
  }));

  return (
    <Card className="space-y-4">
      {!editingUnit ? (
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {(
            [
              { key: "unit", label: "Add Property / Unit", Icon: Plus },
              { key: "sector", label: "Add Sector / Phase", Icon: Layers },
              { key: "building", label: "Add Building / Block", Icon: Building2 },
              { key: "floor", label: "Add Floor", Icon: Layers },
            ] as const
          ).map(({ key, label, Icon }) => (
            <Button
              key={key}
              size="sm"
              variant={tab === key ? "primary" : "secondary"}
              onClick={() => {
                setTab(key);
                setFeedback(null);
              }}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </div>
      ) : null}

      {feedback ? (
        <Alert tone={feedback.tone} title="Property Structure">
          {feedback.message}
        </Alert>
      ) : null}

      {tab === "sector" && !editingUnit ? (
        <form
          className="grid gap-3 sm:grid-cols-3 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postJson(
              "sectors",
              { name: sectorName, code: sectorCode },
              `Sector "${sectorName}" added.`
            );
            if (ok) {
              setSectorName("");
              setSectorCode("");
            }
          }}
        >
          <Input
            label="Sector / Phase Name"
            placeholder="e.g. Phase 1 or North Wing"
            value={sectorName}
            onChange={(e) => setSectorName(e.target.value)}
          />
          <Input
            label="Code (Optional)"
            placeholder="e.g. P1"
            value={sectorCode}
            onChange={(e) => setSectorCode(e.target.value)}
          />
          <Button type="submit" variant="primary" size="md" loading={busy}>
            Create Sector
          </Button>
        </form>
      ) : null}

      {tab === "building" && !editingUnit ? (
        <form
          className="grid gap-3 sm:grid-cols-4 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postJson(
              "buildings",
              {
                sectorId: buildingSectorId || null,
                name: buildingName,
                buildingKind,
                totalFloors: totalFloors ? Number(totalFloors) : null,
              },
              `Building "${buildingName}" added.`
            );
            if (ok) {
              setBuildingName("");
              setTotalFloors("");
            }
          }}
        >
          <Select
            label="Sector (Optional)"
            placeholder="Direct under community"
            options={sectorOptions}
            value={buildingSectorId}
            onChange={(e) => setBuildingSectorId(e.target.value)}
          />
          <Input
            label="Building / Block Name"
            placeholder="e.g. Tower A"
            value={buildingName}
            onChange={(e) => setBuildingName(e.target.value)}
          />
          <Select
            label="Structure Kind"
            options={KIND_OPTIONS}
            value={buildingKind}
            onChange={(e) => setBuildingKind(e.target.value)}
          />
          <div className="flex gap-2">
            <div className="w-24">
              <Input
                label="Floors"
                type="number"
                placeholder="10"
                value={totalFloors}
                onChange={(e) => setTotalFloors(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" size="md" loading={busy} className="mt-auto">
              Add
            </Button>
          </div>
        </form>
      ) : null}

      {tab === "floor" && !editingUnit ? (
        <form
          className="grid gap-3 sm:grid-cols-4 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postJson(
              "floors",
              {
                buildingId: floorBuildingId,
                floorNumber: Number(floorNumber),
                label: floorLabel,
              },
              `Floor "${floorLabel}" added.`
            );
            if (ok) {
              const nextNum = Number(floorNumber) + 1;
              setFloorNumber(String(nextNum));
              setFloorLabel(`Floor ${nextNum}`);
            }
          }}
        >
          <Select
            label="Building / Block"
            placeholder="Select building"
            options={buildingOptions}
            value={floorBuildingId}
            onChange={(e) => setFloorBuildingId(e.target.value)}
          />
          <Input
            label="Floor Number"
            type="number"
            value={floorNumber}
            onChange={(e) => setFloorNumber(e.target.value)}
          />
          <Input
            label="Floor Label"
            placeholder="e.g. Ground Floor or 1st Floor"
            value={floorLabel}
            onChange={(e) => setFloorLabel(e.target.value)}
          />
          <Button type="submit" variant="primary" size="md" loading={busy}>
            Add Floor
          </Button>
        </form>
      ) : null}

      {tab === "unit" || editingUnit ? (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postJson(
              "units",
              {
                propertyId: editingUnit?.id,
                sectorId: unitSectorId || null,
                buildingId: unitBuildingId || null,
                floorId: unitFloorId || null,
                propertyNumber,
                propertyType,
                customPropertyType: propertyType === "custom" ? customType : "",
                occupancyStatus,
                ownershipStatus,
                ownerMembershipId: ownerMembershipId || null,
                tenantMembershipId: tenantMembershipId || null,
                areaSqft: areaSqft ? Number(areaSqft) : null,
                floorPlanZone,
              },
              editingUnit
                ? `Updated property "${propertyNumber}".`
                : `Created property "${propertyNumber}".`
            );
            if (ok) {
              if (editingUnit && onFinishEdit) {
                onFinishEdit();
              } else {
                setPropertyNumber("");
                setAreaSqft("");
              }
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Property / Unit Number"
              placeholder="e.g. A-402 or Villa-12"
              value={propertyNumber}
              onChange={(e) => setPropertyNumber(e.target.value)}
            />
            <Select
              label="Property Type"
              options={TYPE_OPTIONS}
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as PropertyEntityType)}
            />
            {propertyType === "custom" ? (
              <Input
                label="Custom Type Name"
                placeholder="e.g. Studio Loft"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
              />
            ) : (
              <Input
                label="Area (sq ft, Optional)"
                type="number"
                placeholder="1250"
                value={areaSqft}
                onChange={(e) => setAreaSqft(e.target.value)}
              />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Sector / Phase (Optional)"
              placeholder="None (Standalone)"
              options={sectorOptions}
              value={unitSectorId}
              onChange={(e) => setUnitSectorId(e.target.value)}
            />
            <Select
              label="Building / Block (Optional)"
              placeholder="None (Standalone)"
              options={buildingOptions}
              value={unitBuildingId}
              onChange={(e) => {
                setUnitBuildingId(e.target.value);
                setUnitFloorId("");
              }}
            />
            <Select
              label="Floor (Optional)"
              placeholder="None"
              options={floorOptions}
              value={unitFloorId}
              onChange={(e) => setUnitFloorId(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Occupancy Status"
              options={OCCUPANCY_OPTIONS}
              value={occupancyStatus}
              onChange={(e) =>
                setOccupancyStatus(e.target.value as "vacant" | "occupied" | "under_maintenance")
              }
            />
            <Select
              label="Ownership Status"
              options={OWNERSHIP_OPTIONS}
              value={ownershipStatus}
              onChange={(e) =>
                setOwnershipStatus(
                  e.target.value as
                    "owner_occupied" | "rented" | "builder_inventory" | "community_owned"
                )
              }
            />
            <Select
              label="Associated Owner"
              placeholder="Unassigned"
              options={memberOptions}
              value={ownerMembershipId}
              onChange={(e) => setOwnerMembershipId(e.target.value)}
            />
            <Select
              label="Associated Tenant"
              placeholder="Unassigned"
              options={memberOptions}
              value={tenantMembershipId}
              onChange={(e) => setTenantMembershipId(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <Input
              label="Floor Plan / Map Zone (Optional Future Anchor)"
              placeholder="e.g. East Quadrant"
              value={floorPlanZone}
              onChange={(e) => setFloorPlanZone(e.target.value)}
            />
            <Button type="submit" variant="primary" size="md" loading={busy}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editingUnit ? "Update Property" : "Create Property Unit"}</span>
            </Button>
          </div>
        </form>
      ) : null}
    </Card>
  );
}
