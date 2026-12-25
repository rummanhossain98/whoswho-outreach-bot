export interface OutreachRecord {
  id: string;
  name: string;
  email: string;
  phoneE164: string;
  position: string;
  channel: "whatsapp" | "email" | "both";
  reached: boolean;
  called: boolean;
  status: string;
  timestamp: string;
}

const STORAGE_KEY = "outreach_dashboard_history_v1";

export function loadHistory(): OutreachRecord[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveHistory(records: OutreachRecord[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function clearHistory() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}