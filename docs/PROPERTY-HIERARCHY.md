# KshetraPal OS — Flexible Property Hierarchy

## 1. Design Goal

Communities vary dramatically in physical layout. An urban high-rise society uses **Sector -> Tower -> Floor -> Flat**, a villa township uses **Phase -> Street/Cluster -> Villa**, and a village or row-house colony often maps **Properties directly under the Community** without buildings or floors.

KshetraPal OS supports all of these patterns without forcing rigid hierarchy layers.

## 2. Structural Model (`202612150004`)

```text
Community (communities)
 ├── property_sectors (optional: Phase / Sector / Wing)
 ├── property_buildings (optional: Building / Block / Tower / Cluster / Street / Zone)
 │    └── property_floors (optional when building exists)
 └── properties (Units / Flats / Villas / Bungalows / Row Houses / Tenements / Commercial / Village / Custom)
```

- On `public.properties`, `sector_id`, `building_id`, and `floor_id` are all **nullable** foreign keys.
- Supported `property_type` values: `apartment`, `independent_house`, `row_house`, `tenement`, `bungalow`, `villa`, `penthouse`, `commercial_unit`, `village_property`, and `custom` (with `custom_property_type`).
- Supported `occupancy_status` (`vacant`, `occupied`, `under_maintenance`) and `ownership_status` (`owner_occupied`, `rented`, `builder_inventory`, `community_owned`).
- Optional member associations (`owner_membership_id`, `tenant_membership_id`) link strictly to active/registered memberships within the same community.

## 3. Cross-Tenant Integrity Guarantees

1. **Row Level Security**: All four property tables enforce `is_active_community_member(community_id)` for reads and `is_community_admin(community_id)` for writes.
2. **Database Trigger (`trg_properties_verify_community`)**: Rejects any `INSERT`/`UPDATE` where `sector_id`, `building_id`, `floor_id`, `owner_membership_id`, or `tenant_membership_id` belongs to a different `community_id`.
3. **Service Guard**: [property.service.ts](file:///e:/KshetraPal/src/services/property.service.ts) verifies both `resolveAuthorizedCommunityPortal(communitySlug)` and every cross-entity reference before mutation.

## 4. Future Interactive Map & Floor Plan Readiness

`property_buildings` and `properties` include nullable `map_x`, `map_y`, `floor_plan_zone`, and `layout_metadata` / `floor_plan_metadata` JSON fields so communities can later render SVG site maps and interactive floor plans without external paid map APIs.
