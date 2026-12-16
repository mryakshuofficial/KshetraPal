export const PROPERTY_ENTITY_TYPES = [
  "apartment",
  "independent_house",
  "row_house",
  "tenement",
  "bungalow",
  "villa",
  "penthouse",
  "commercial_unit",
  "village_property",
  "custom",
] as const;

export type PropertyEntityType = (typeof PROPERTY_ENTITY_TYPES)[number];

export const PROPERTY_TYPE_LABELS: Record<PropertyEntityType, string> = {
  apartment: "Apartment / Flat",
  independent_house: "Independent House",
  row_house: "Row House",
  tenement: "Tenement",
  bungalow: "Bungalow",
  villa: "Villa",
  penthouse: "Penthouse",
  commercial_unit: "Commercial Unit",
  village_property: "Village Property",
  custom: "Custom Property",
};

export type OccupancyStatus = "vacant" | "occupied" | "under_maintenance";
export type OwnershipStatus = "owner_occupied" | "rented" | "builder_inventory" | "community_owned";

export interface PropertySectorItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  sortOrder: number;
}

export interface PropertyBuildingItem {
  id: string;
  sectorId: string | null;
  name: string;
  code: string | null;
  buildingKind: "building" | "block" | "tower" | "wing" | "cluster" | "street" | "zone";
  totalFloors: number | null;
  mapX: number | null;
  mapY: number | null;
}

export interface PropertyFloorItem {
  id: string;
  buildingId: string;
  floorNumber: number;
  label: string;
}

export interface CommunityMemberOption {
  membershipId: string;
  fullName: string;
  email: string;
  roleKey: string;
}

export interface PropertyUnitItem {
  id: string;
  sectorId: string | null;
  buildingId: string | null;
  floorId: string | null;
  propertyNumber: string;
  propertyType: PropertyEntityType;
  customPropertyType: string | null;
  occupancyStatus: OccupancyStatus;
  ownershipStatus: OwnershipStatus;
  ownerMembershipId: string | null;
  tenantMembershipId: string | null;
  areaSqft: number | null;
  mapX: number | null;
  mapY: number | null;
  floorPlanZone: string | null;
  notes: string | null;
}

export interface PropertyHierarchyOverview {
  hierarchyMode: string;
  sectors: PropertySectorItem[];
  buildings: PropertyBuildingItem[];
  floors: PropertyFloorItem[];
  properties: PropertyUnitItem[];
  members: CommunityMemberOption[];
}
