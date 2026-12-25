"use client";

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import Dashboard, { DashboardContactRow } from "@/components/Dashboard";

const AURORA_BACKGROUND = [
  "radial-gradient(at 0% 0%, rgba(124, 58, 237, 0.85) 0px, transparent 50%)",
  "radial-gradient(at 100% 0%, rgba(249, 115, 22, 0.78) 0px, transparent 48%)",
  "radial-gradient(at 100% 100%, rgba(236, 72, 153, 0.65) 0px, transparent 50%)",
  "radial-gradient(at 0% 100%, rgba(14, 165, 233, 0.7) 0px, transparent 52%)",
  "linear-gradient(135deg, #2e1065 0%, #4c1d95 40%, #7c2d12 100%)",
].join(", ");

function normalizeBdPhone(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("880")) return `+${digits}`;
  if (digits.startsWith("01") && digits.length === 11) return `+880${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `+880${digits}`;
  return digits.startsWith("+") ? digits : `+${digits}`;
}

function toInputDate(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "number") {
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function toInputTime(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "number" && raw >= 0 && raw < 1) {
    const totalMinutes = Math.round(raw * 24 * 60);
    const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, "0");
    const mm = String(totalMinutes % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  const str = String(raw).trim();
  if (/^\d{2}:\d{2}$/.test(str)) return str;
  const match12h = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12h) {
    let hours = Number(match12h[1]) % 12;
    if (match12h[3].toUpperCase() === "PM") hours += 12;
    return `${String(hours).padStart(2, "0")}:${match12h[2]}`;
  }
  return "";
}

function formatPrettyDate(raw: string): string {
  if (!raw) return "";
  const [y, m, d] = raw.split("-").map(Number);
  if (!y || !m || !d) return raw;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime())
    ? raw
    : dt.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

function formatPrettyTime(raw: string): string {
  if (!raw) return "";
  const [h, min] = raw.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(min)) return raw;
  const dt = new Date();
  dt.setHours(h, min, 0, 0);
  return dt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getStatusBadgeStyle(row: DashboardContactRow): React.CSSProperties {
  if (row.sentCount > 0 || /opened|sent/i.test(row.status)) {
    return {
      display: "inline-block",
      padding: "3px 9px",
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 600,
      background: "rgba(16, 185, 129, 0.16)",
      color: "#047857",
      border: "1px solid rgba(16, 185, 129, 0.3)",
    };
  }
  return {
    display: "inline-block",
    padding: "3px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
    background: "rgba(124, 58, 237, 0.12)",
    color: "#5b21b6",
    border: "1px solid rgba(124, 58, 237, 0.24)",
  };
}

export default function HomePage() {
  const [rows, setRows] = useState<DashboardContactRow[]>([]);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultTime, setDefaultTime] = useState("");
  const [activeTab, setActiveTab] = useState<"dashboard" | "candidates">("dashboard");
  const [message, setMessage] = useState(
    "Hello {{name}}, thank you for applying for the {{position}} role at WHOSWHO. Your interview is scheduled on {{date}} at {{time}} BST."
  );
  const [uploadNotice, setUploadNotice] = useState("");

  function buildPersonalized(row: DashboardContactRow): string {
    const prettyDate = formatPrettyDate(row.date || defaultDate) || "[date]";
    const prettyTime = formatPrettyTime(row.time || defaultTime) || "[time]";
    return message
      .replace(/\{\{name\}\}/gi, row.name || "there")
      .replace(/\{\{position\}\}/gi, row.position || "the role")
      .replace(/\{\{date\}\}/gi, prettyDate)
      .replace(/\{\{time\}\}/gi, prettyTime);
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
      defval: "",
    });

    const parsed: DashboardContactRow[] = rawRows.map((item, idx) => {
      const name = String(
        item.Name ?? item.name ?? item["Candidate Name"] ?? ""
      ).trim();
      const position = String(
        item.Position ?? item.position ?? item.Role ?? ""
      ).trim();
      const email = String(item.Email ?? item.email ?? "").trim();
      const phoneRaw = String(
        item.Phone ?? item.phone ?? item["Phone (E.164)"] ?? item.Mobile ?? ""
      ).trim();

      const excelDate = toInputDate(
        item.Date ?? item.date ?? item["Interview Date"] ?? ""
      );
      const excelTime = toInputTime(
        item.Time ?? item.time ?? item["Interview Time"] ?? ""
      );

      return {
        id: `${Date.now()}-${idx}`,
        name,
        position,
        email,
        phoneRaw,
        phoneE164: normalizeBdPhone(phoneRaw),
        date: excelDate || defaultDate,
        time: excelTime || defaultTime,
        called: false,
        status: "Ready",
        sentCount: 0,
      };
    });

    setRows(parsed);
    setUploadNotice(
      `Loaded ${parsed.length} candidates with automatic Date & Time columns.`
    );
  }

  function updateRow(
    index: number,
    patch: Partial<
      Pick<DashboardContactRow, "date" | "time" | "called" | "status" | "sentCount">
    >
  ) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  }

  function applyDefaultsToAllRows() {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        date: defaultDate || row.date,
        time: defaultTime || row.time,
      }))
    );
  }

  function openWhatsApp(row: DashboardContactRow, index: number) {
    const digits = row.phoneE164.replace(/\D/g, "");
    if (!digits) return;
    const text = encodeURIComponent(buildPersonalized(row));
    window.open(
      `https://wa.me/${digits}?text=${text}`,
      "_blank",
      "noopener,noreferrer"
    );
    updateRow(index, {
      status: "WA: opened (Web)",
      sentCount: (row.sentCount || 0) + 1,
    });
  }

  function handleSendAllWhatsApp() {
    rows.forEach((row) => {
      const digits = row.phoneE164.replace(/\D/g, "");
      if (!digits) return;
      const text = encodeURIComponent(buildPersonalized(row));
      window.open(
        `https://wa.me/${digits}?text=${text}`,
        "_blank",
        "noopener,noreferrer"
      );
    });
    setRows((prev) =>
      prev.map((row) =>
        row.phoneE164.replace(/\D/g, "")
          ? {
              ...row,
              status: "WA: opened (Web)",
              sentCount: (row.sentCount || 0) + 1,
            }
          : row
      )
    );
  }

  function handleMarkAllCalled(checked: boolean) {
    setRows((prev) => prev.map((row) => ({ ...row, called: checked })));
  }

  function exportResultsExcel() {
    const exportData = rows.map((row) => ({
      Name: row.name,
      Position: row.position,
      Email: row.email,
      "Phone (E.164)": row.phoneE164,
      Date: row.date,
      Time: row.time,
      Texts_Sent: row.sentCount,
      Called: row.called ? "Yes" : "No",
      Status: row.status,
      Personalized_SMS: buildPersonalized(row),
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Outreach Results");
    XLSX.writeFile(wb, "whoswho-outreach-results.xlsx");
  }

  const previewText = useMemo(() => {
    const sample: DashboardContactRow = rows[0] ?? {
      id: "sample",
      name: "Candidate Name",
      position: "Role",
      email: "",
      phoneRaw: "",
      phoneE164: "",
      date: defaultDate,
      time: defaultTime,
      called: false,
      status: "Ready",
      sentCount: 0,
    };
    return buildPersonalized(sample);
  }, [rows, defaultDate, defaultTime, message]);

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        padding: "24px 16px 48px",
        backgroundColor: "#1e1b4b",
        backgroundImage: AURORA_BACKGROUND,
        backgroundAttachment: "fixed",
      }}
    >
      <main
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <header
          className="whoswho-glass"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "14px 18px",
            borderRadius: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 24,
                fontWeight: 800,
                background: "linear-gradient(90deg, #5b21b6, #ea580c)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              WHOSWHO Outreach Bot
            </h1>
            <p style={{ margin: "3px 0 0", color: "#475569", fontSize: 13 }}>
              Dashboard metrics + per-candidate Date &amp; Time slots
