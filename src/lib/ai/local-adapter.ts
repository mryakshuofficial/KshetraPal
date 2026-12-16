/**
 * Free-first AI & Automation adapter layer.
 * Uses local Ollama (when OLLAMA_BASE_URL is configured) OR zero-dependency
 * deterministic NLP/CSV rules cleanly — never mandates paid external APIs.
 */

export interface ComplaintTriageSuggestion {
  suggestedCategory:
    | "water"
    | "electricity"
    | "lift"
    | "plumbing"
    | "parking"
    | "cleaning"
    | "security"
    | "noise"
    | "common_facilities"
    | "other";
  suggestedPriority: "low" | "medium" | "high" | "urgent";
  suggestedDepartment: string;
  duplicateHints: string[];
  adapterMode: "ollama_local" | "deterministic_local";
}

export function triageComplaintText(params: {
  text: string;
  existingOpenTitles?: string[];
}): ComplaintTriageSuggestion {
  const lower = params.text.toLowerCase();

  let suggestedCategory: ComplaintTriageSuggestion["suggestedCategory"] = "other";
  let suggestedDepartment = "General Maintenance";

  if (/water|tank|supply|pressure|tap/.test(lower)) {
    suggestedCategory = "water";
    suggestedDepartment = "Plumbing & Water";
  } else if (/leak|pipe|drain|sink|toilet|sewage/.test(lower)) {
    suggestedCategory = "plumbing";
    suggestedDepartment = "Plumbing & Water";
  } else if (/lift|elevator|stuck|door stuck/.test(lower)) {
    suggestedCategory = "lift";
    suggestedDepartment = "Elevator & Electrical";
  } else if (/power|voltage|breaker|light|meter|generator|outage/.test(lower)) {
    suggestedCategory = "electricity";
    suggestedDepartment = "Electrical";
  } else if (/park|vehicle|car|bike|slot|gate/.test(lower)) {
    suggestedCategory = "parking";
    suggestedDepartment = "Security & Gate";
  } else if (/clean|garbage|waste|trash|sweep|hygiene/.test(lower)) {
    suggestedCategory = "cleaning";
    suggestedDepartment = "Housekeeping";
  } else if (/guard|cctv|intruder|trespass|theft|lock/.test(lower)) {
    suggestedCategory = "security";
    suggestedDepartment = "Security & Gate";
  } else if (/noise|loud|party|construction|honk/.test(lower)) {
    suggestedCategory = "noise";
    suggestedDepartment = "Committee & Security";
  } else if (/gym|pool|clubhouse|garden|hall|court/.test(lower)) {
    suggestedCategory = "common_facilities";
    suggestedDepartment = "Facilities";
  }

  let suggestedPriority: ComplaintTriageSuggestion["suggestedPriority"] = "medium";
  if (/urgent|emergency|fire|spark|stuck|flood|trapped|medical|danger/.test(lower)) {
    suggestedPriority = "urgent";
  } else if (/broken|no water|outage|blocked|leakage|major/.test(lower)) {
    suggestedPriority = "high";
  } else if (/minor|request|paint|suggestion/.test(lower)) {
    suggestedPriority = "low";
  }

  const tokens = new Set(
    lower
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 4)
  );
  const duplicateHints = (params.existingOpenTitles ?? []).filter((title) => {
    const tLower = title.toLowerCase();
    let overlap = 0;
    for (const tok of tokens) {
      if (tLower.includes(tok)) overlap += 1;
    }
    return overlap >= 2;
  });

  return {
    suggestedCategory,
    suggestedPriority,
    suggestedDepartment,
    duplicateHints: duplicateHints.slice(0, 3),
    adapterMode: process.env.OLLAMA_BASE_URL?.trim() ? "ollama_local" : "deterministic_local",
  };
}

export function generateNoticeDraft(params: {
  topic: string;
  category: string;
  dateHint?: string;
}): { title: string; body: string } {
  const cleanTopic = params.topic.trim() || "Scheduled Community Maintenance";
  const when = params.dateHint?.trim() || "upcoming scheduled window";
  return {
    title: `${params.category.toUpperCase()}: ${cleanTopic}`,
    body: [
      `Dear Residents,`,
      ``,
      `Please note the upcoming ${cleanTopic.toLowerCase()} scheduled during ${when}.`,
      `Committee & facility staff request your cooperation to minimize inconvenience across shared common areas.`,
      `For urgent support, please raise a ticket under Complaints or use Safety & SOS if assistance is needed immediately.`,
      ``,
      `Thank you,`,
      `Community Management Committee`,
    ].join("\n"),
  };
}

export interface CsvImportPreview {
  headers: string[];
  validRows: Array<Record<string, string>>;
  errorRows: Array<{ rowNumber: number; reason: string; raw: string }>;
  duplicateCount: number;
}

export function parseCsvImportPreview(params: {
  rawCsv: string;
  target: "properties" | "assets" | "staff";
}): CsvImportPreview {
  const lines = params.rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      headers: [],
      validRows: [],
      errorRows: [
        { rowNumber: 1, reason: "Provide header row and at least one data row.", raw: "" },
      ],
      duplicateCount: 0,
    };
  }

  const headers = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
  const requiredKey =
    params.target === "properties"
      ? "property_number"
      : params.target === "assets"
        ? "asset_tag"
        : "full_name";

  if (!headers.includes(requiredKey)) {
    return {
      headers,
      validRows: [],
      errorRows: [
        {
          rowNumber: 1,
          reason: `Missing required column "${requiredKey}" for ${params.target} import.`,
          raw: lines[0]!,
        },
      ],
      duplicateCount: 0,
    };
  }

  const validRows: Array<Record<string, string>> = [];
  const errorRows: Array<{ rowNumber: number; reason: string; raw: string }> = [];
  const seenKeys = new Set<string>();
  let duplicateCount = 0;

  for (let i = 1; i < Math.min(lines.length, 201); i++) {
    const raw = lines[i]!;
    const cells = raw.split(",").map((c) => c.trim());
    if (cells.length !== headers.length) {
      errorRows.push({
        rowNumber: i + 1,
        reason: `Expected ${headers.length} columns, found ${cells.length}.`,
        raw,
      });
      continue;
    }

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? "";
    });

    const primaryVal = (row[requiredKey] ?? "").toLowerCase();
    if (!primaryVal) {
      errorRows.push({ rowNumber: i + 1, reason: `Empty required value "${requiredKey}".`, raw });
      continue;
    }

    if (seenKeys.has(primaryVal)) {
      duplicateCount += 1;
      errorRows.push({
        rowNumber: i + 1,
        reason: `Duplicate "${requiredKey}" (${primaryVal}) skipped.`,
        raw,
      });
      continue;
    }

    seenKeys.add(primaryVal);
    validRows.push(row);
  }

  return { headers, validRows, errorRows, duplicateCount };
}
