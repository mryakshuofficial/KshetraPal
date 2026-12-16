"use client";

import { Building2, Home, Layers } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  PROPERTY_TYPE_LABELS,
  type PropertyHierarchyOverview,
  type PropertyUnitItem,
} from "@/types/properties";

interface PropertyHierarchyTreeProps {
  data: PropertyHierarchyOverview;
  filteredUnits: PropertyUnitItem[];
  onSelectUnit: (unit: PropertyUnitItem) => void;
}

export function PropertyHierarchyTree({
  data,
  filteredUnits,
  onSelectUnit,
}: PropertyHierarchyTreeProps) {
  const unitChip = (unit: PropertyUnitItem) => (
    <button
      key={unit.id}
      type="button"
      onClick={() => onSelectUnit(unit)}
      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-left text-xs transition-colors hover:border-brand/50"
    >
      <div>
        <p className="font-semibold text-foreground">{unit.propertyNumber}</p>
        <p className="text-[11px] text-muted">
          {unit.propertyType === "custom" && unit.customPropertyType
            ? unit.customPropertyType
            : PROPERTY_TYPE_LABELS[unit.propertyType]}
        </p>
      </div>
      <Badge tone={unit.occupancyStatus === "occupied" ? "success" : "neutral"}>
        {unit.occupancyStatus.replace("_", " ")}
      </Badge>
    </button>
  );

  const renderBuildingBlock = (building: PropertyHierarchyOverview["buildings"][number]) => {
    const buildingFloors = data.floors.filter((f) => f.buildingId === building.id);
    const directBuildingUnits = filteredUnits.filter(
      (u) => u.buildingId === building.id && !u.floorId
    );

    return (
      <div
        key={building.id}
        className="space-y-3 rounded-md border border-border bg-background p-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-brand" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">{building.name}</span>
            <Badge tone="neutral">{building.buildingKind}</Badge>
          </div>
          <span className="font-mono text-xs text-muted">
            {filteredUnits.filter((u) => u.buildingId === building.id).length} units
          </span>
        </div>

        {buildingFloors.map((floor) => {
          const floorUnits = filteredUnits.filter((u) => u.floorId === floor.id);
          return (
            <div key={floor.id} className="ml-4 space-y-2 border-l border-border pl-4">
              <p className="text-xs font-semibold text-muted">{floor.label}</p>
              {floorUnits.length === 0 ? (
                <p className="text-[11px] text-muted">No matching units on this floor.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {floorUnits.map(unitChip)}
                </div>
              )}
            </div>
          );
        })}

        {directBuildingUnits.length > 0 ? (
          <div className="ml-4 grid gap-2 border-l border-border pl-4 sm:grid-cols-2 lg:grid-cols-3">
            {directBuildingUnits.map(unitChip)}
          </div>
        ) : null}
      </div>
    );
  };

  const unsectoredBuildings = data.buildings.filter((b) => !b.sectorId);
  const directSectorUnits = (sectorId: string) =>
    filteredUnits.filter((u) => u.sectorId === sectorId && !u.buildingId);
  const standaloneUnits = filteredUnits.filter((u) => !u.sectorId && !u.buildingId);

  return (
    <div className="space-y-4">
      {data.sectors.map((sector) => {
        const sectorBuildings = data.buildings.filter((b) => b.sectorId === sector.id);
        const directUnits = directSectorUnits(sector.id);
        return (
          <Card key={sector.id} className="space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-base font-semibold text-foreground">{sector.name}</h3>
              {sector.code ? <Badge tone="brand">{sector.code}</Badge> : null}
            </div>

            <div className="space-y-3">{sectorBuildings.map(renderBuildingBlock)}</div>

            {directUnits.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted">
                  Standalone Properties in {sector.name}
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {directUnits.map(unitChip)}
                </div>
              </div>
            ) : null}
          </Card>
        );
      })}

      {unsectoredBuildings.length > 0 ? (
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Buildings &amp; Blocks</h3>
          {unsectoredBuildings.map(renderBuildingBlock)}
        </Card>
      ) : null}

      {standaloneUnits.length > 0 ? (
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-brand" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">
              Standalone Houses, Villas &amp; Direct Properties
            </h3>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {standaloneUnits.map(unitChip)}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
