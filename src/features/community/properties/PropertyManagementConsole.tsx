"use client";

import { useState } from "react";
import { Building2, Home, Layers, List, MapPin, Network, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import { StatCard } from "@/features/shared/components/StatCard";
import { PropertyHierarchyTree } from "@/features/community/properties/PropertyHierarchyTree";
import { PropertyStructureForms } from "@/features/community/properties/PropertyStructureForms";
import { OCCUPANCY_STATUSES } from "@/schemas/properties";
import {
  PROPERTY_ENTITY_TYPES,
  PROPERTY_TYPE_LABELS,
  type PropertyHierarchyOverview,
  type PropertyUnitItem,
} from "@/types/properties";

interface PropertyManagementConsoleProps {
  communitySlug: string;
  canManage: boolean;
  data: PropertyHierarchyOverview;
  initialSearch?: string;
}

const TYPE_FILTERS = PROPERTY_ENTITY_TYPES.map((t) => ({
  label: PROPERTY_TYPE_LABELS[t],
  value: t,
}));
const OCCUPANCY_FILTERS = OCCUPANCY_STATUSES.map((s) => ({
  label: s.replace("_", " "),
  value: s,
}));

export function PropertyManagementConsole({
  communitySlug,
  canManage,
  data,
  initialSearch = "",
}: PropertyManagementConsoleProps) {
  const [viewMode, setViewMode] = useState<"list" | "hierarchy">("hierarchy");
  const [search, setSearch] = useState(initialSearch);
  const [typeFilter, setTypeFilter] = useState("");
  const [occupancyFilter, setOccupancyFilter] = useState("");
  const [selectedUnit, setSelectedUnit] = useState<PropertyUnitItem | null>(null);

  const filtered = data.properties.filter((unit) => {
    const matchesSearch =
      !search.trim() || unit.propertyNumber.toLowerCase().includes(search.trim().toLowerCase());
    const matchesType = !typeFilter || unit.propertyType === typeFilter;
    const matchesOccupancy = !occupancyFilter || unit.occupancyStatus === occupancyFilter;
    return matchesSearch && matchesType && matchesOccupancy;
  });

  const sectorNameById = new Map(data.sectors.map((s) => [s.id, s.name]));
  const buildingNameById = new Map(data.buildings.map((b) => [b.id, b.name]));
  const floorLabelById = new Map(data.floors.map((f) => [f.id, f.label]));
  const memberById = new Map(data.members.map((m) => [m.membershipId, m]));

  const occupiedCount = data.properties.filter((p) => p.occupancyStatus === "occupied").length;
  const vacantCount = data.properties.filter((p) => p.occupancyStatus === "vacant").length;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Properties" value={data.properties.length} icon={Home} />
        <StatCard label="Occupied Units" value={occupiedCount} icon={Building2} />
        <StatCard label="Vacant Units" value={vacantCount} tone="accent" icon={Home} />
        <StatCard
          label="Sectors / Buildings"
          value={`${data.sectors.length} / ${data.buildings.length}`}
          tone="neutral"
          icon={Layers}
        />
      </section>

      {canManage ? <PropertyStructureForms communitySlug={communitySlug} data={data} /> : null}

      <Card className="p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Input
                label="Search Property"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search unit or house number..."
              />
            </div>
            <Select
              label="Property Type"
              placeholder="All types"
              options={TYPE_FILTERS}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            />
            <Select
              label="Occupancy"
              placeholder="All statuses"
              options={OCCUPANCY_FILTERS}
              value={occupancyFilter}
              onChange={(e) => setOccupancyFilter(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={viewMode === "hierarchy" ? "primary" : "secondary"}
              onClick={() => setViewMode("hierarchy")}
            >
              <Network className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hierarchy</span>
            </Button>
            <Button
              size="sm"
              variant={viewMode === "list" ? "primary" : "secondary"}
              onClick={() => setViewMode("list")}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </Button>
          </div>
        </div>
      </Card>

      {filtered.length === 0 && data.sectors.length === 0 && data.buildings.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No Property Units Registered"
          description="Create optional sectors, buildings/blocks, floors, or add standalone houses, villas, and units directly above."
        />
      ) : viewMode === "hierarchy" ? (
        <PropertyHierarchyTree
          data={data}
          filteredUnits={filtered}
          onSelectUnit={(unit) => setSelectedUnit(unit)}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Location Path</th>
                  <th className="px-4 py-3">Occupancy</th>
                  <th className="px-4 py-3">Ownership</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.map((unit) => {
                  const pathParts = [
                    unit.sectorId ? sectorNameById.get(unit.sectorId) : null,
                    unit.buildingId ? buildingNameById.get(unit.buildingId) : null,
                    unit.floorId ? floorLabelById.get(unit.floorId) : null,
                  ].filter(Boolean);

                  return (
                    <tr
                      key={unit.id}
                      onClick={() => setSelectedUnit(unit)}
                      className="cursor-pointer hover:bg-background/70"
                    >
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {unit.propertyNumber}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {unit.propertyType === "custom" && unit.customPropertyType
                          ? unit.customPropertyType
                          : PROPERTY_TYPE_LABELS[unit.propertyType]}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {pathParts.length > 0 ? pathParts.join(" / ") : "Standalone"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={unit.occupancyStatus === "occupied" ? "success" : "neutral"}>
                          {unit.occupancyStatus.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {unit.ownershipStatus.replace("_", " ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="flex items-start gap-3 bg-surface-subtle/50 p-4 text-xs text-muted">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">
            Interactive Map &amp; Floor Plan Architecture Ready
          </p>
          <p className="mt-0.5">
            Buildings and properties store optional <span className="font-mono">map_x</span>,{" "}
            <span className="font-mono">map_y</span>, and{" "}
            <span className="font-mono">floor_plan_zone</span> anchors for SVG community maps
            without relying on paid external map APIs.
          </p>
        </div>
      </Card>

      <SlideOverDrawer
        open={Boolean(selectedUnit)}
        title={selectedUnit ? `Property ${selectedUnit.propertyNumber}` : "Property Details"}
        subtitle={
          selectedUnit
            ? selectedUnit.propertyType === "custom" && selectedUnit.customPropertyType
              ? selectedUnit.customPropertyType
              : PROPERTY_TYPE_LABELS[selectedUnit.propertyType]
            : undefined
        }
        onClose={() => setSelectedUnit(null)}
      >
        {selectedUnit ? (
          <div className="space-y-6">
            <div className="space-y-2 rounded-md border border-border bg-background p-4 text-xs text-muted">
              <p>
                Owner:{" "}
                <span className="font-medium text-foreground">
                  {selectedUnit.ownerMembershipId
                    ? (memberById.get(selectedUnit.ownerMembershipId)?.fullName ?? "Assigned")
                    : "Unassigned"}
                </span>
              </p>
              <p>
                Tenant:{" "}
                <span className="font-medium text-foreground">
                  {selectedUnit.tenantMembershipId
                    ? (memberById.get(selectedUnit.tenantMembershipId)?.fullName ?? "Assigned")
                    : "None"}
                </span>
              </p>
              {selectedUnit.floorPlanZone ? (
                <p>Floor Plan Zone: {selectedUnit.floorPlanZone}</p>
              ) : null}
            </div>

            {canManage ? (
              <PropertyStructureForms
                key={selectedUnit.id}
                communitySlug={communitySlug}
                data={data}
                editingUnit={selectedUnit}
                onFinishEdit={() => setSelectedUnit(null)}
              />
            ) : null}
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
