# KshetraPal OS — Documents, Assets & Smart Importer

> Unified at `/c/[communitySlug]/documents` (`src/services/documents-assets.service.ts`).

## 1. Private Document Vault

- Supports Legal, Resident, Property, Rental Agreement, Financial Receipt, Meeting, Staff, and Emergency document records across explicit visibility scopes (`community_all`, `committee_only`, `owner_only`, `restricted_private`).
- Enforces file-size limits (20 MB), path-traversal guards, and magic-byte validation (`PDF`, `JPEG`, `PNG`, `WebP`) via `validateCommunityDocumentAttachment()`, tracks immutable version history (`document_versions`), and highlights expiry dates (`expires_on`).

## 2. Equipment & AMC Lifecycle Inventory

- Tracks community equipment tags, purchase date/cost, vendor details, warranty expiration, Annual Maintenance Contracts (`amc_provider`, `amc_until`), scheduled/repair maintenance logs (`asset_maintenance_logs`), staff assignments, and retirement/disposal timestamps.

## 3. Preview & Rollback CSV/Excel Importer

- Parses CSV / Excel-exported CSV (`parseCsvImportPreview`) with header validation, row-level error diagnostics, and duplicate detection into `import_batches` (`previewed`).
- Data never enters live `properties` or `community_assets` tables without explicit admin confirmation (`commit_import`), and every committed batch records `committed_ids` for clean atomic rollback (`rollback_import`).
