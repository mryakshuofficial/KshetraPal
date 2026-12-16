export interface ApiActionResponse<TData> {
  ok: boolean;
  data?: TData;
  error?: { code?: string; message?: string };
}

export async function postCommunityAction<TData = Record<string, unknown>>(
  endpoint: string,
  action: string,
  payload: Record<string, unknown>
): Promise<{ ok: true; data: TData } | { ok: false; message: string }> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    const json = (await response.json()) as ApiActionResponse<TData>;
    if (!response.ok || !json.ok) {
      return {
        ok: false,
        message: json.error?.message ?? "Request failed. Please check your inputs and try again.",
      };
    }
    return { ok: true, data: (json.data ?? {}) as TData };
  } catch {
    return { ok: false, message: "Network error while contacting server." };
  }
}

export function formatCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  return `"${raw.replaceAll('"', '""')}"`;
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [
    headers.map(formatCsvCell).join(","),
    ...rows.map((row) => row.map(formatCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
