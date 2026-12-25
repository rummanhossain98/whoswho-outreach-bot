"use client";

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";

type ContactRow = {
  id: string;
  name: string;
  position: string;
  email: string;
  phoneRaw: string;
  phoneE164: string;
  date: string; // YYYY-MM-DD (editable per candidate)
  time: string; // HH:MM (editable per candidate)
  called: boolean;
  status: string;
};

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
    // Excel serial date conversion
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
    // Excel fractional day time conversion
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

export default function HomePage() {
  const [rows, setRows] = useState<ContactRow[]>([]);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultTime, setDefaultTime] = useState("");
  const [message, setMessage] = useState(
    "Hello {{name}}, thank you for applying for the {{position}} role at WHOSWHO. Your interview is scheduled on {{date}} at {{time}} BST."
  );
  const [uploadNotice, setUploadNotice] = useState("");

  function buildPersonalized(row: ContactRow): string {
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

    const parsed: ContactRow[] = rawRows.map((item, idx) => {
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

      // Auto-populate Date & Time columns from Excel if present, otherwise use defaults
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
      };
    });

    setRows(parsed);
    setUploadNotice(
      `Loaded ${parsed.length} candidates with automatic Date & Time columns.`
    );
  }

  function updateRow(
    index: number,
    patch: Partial<Pick<ContactRow, "date" | "time" | "called" | "status">>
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

  function openWhatsApp(row: ContactRow, index: number) {
    const digits = row.phoneE164.replace(/\D/g, "");
    if (!digits) return;
    const text = encodeURIComponent(buildPersonalized(row));
    window.open(`https://wa.me/${digits}?text=${text}`, "_blank", "noopener,noreferrer");
    updateRow(index, { status: "WA: opened (Web)" });
  }

  function exportResultsExcel() {
    const exportData = rows.map((row) => ({
      Name: row.name,
      Position: row.position,
      Email: row.email,
      "Phone (E.164)": row.phoneE164,
      Date: row.date,
      Time: row.time,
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
    const sample = rows[0] ?? {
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
    };
    return buildPersonalized(sample);
  }, [rows, defaultDate, defaultTime, message]);

  return (
    <main style={{ maxWidth: 1200, margin: "24px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>WHOSWHO Outreach Bot</h1>
          <p style={{ margin: "4px 0 0", color: "#4b5563", fontSize: 13 }}>
            Per-candidate Date &amp; Time slots synced with {"{{date}}"} and {"{{time}}"}
          </p>
        </div>
        <button
          type="button"
          onClick={exportResultsExcel}
          disabled={rows.length === 0}
          style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" }}
        >
          Download Results Excel
        </button>
      </div>

      <section style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16, marginBottom: 20, background: "#fff" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <span>Upload Candidate Excel (.xlsx / .csv)</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <span>Default Date</span>
            <input
              type="date"
              value={defaultDate}
              onChange={(e) => setDefaultDate(e.target.value)}
              style={{ padding: 8, borderRadius: 8, border: "1px solid #d1d5db" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <span>Default Time (BST)</span>
            <input
              type="time"
              value={defaultTime}
              onChange={(e) => setDefaultTime(e.target.value)}
              style={{ padding: 8, borderRadius: 8, border: "1px solid #d1d5db" }}
            />
          </label>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button
              type="button"
              onClick={applyDefaultsToAllRows}
              disabled={rows.length === 0}
              style={{ padding: "9px 12px", borderRadius: 8, border: "none", background: "#111827", color: "#fff", cursor: "pointer", width: "100%" }}
            >
              Apply Date/Time to All Rows
            </button>
          </div>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <span>Message Template (supports {"{{name}}"}, {"{{position}}"}, {"{{date}}"}, {"{{time}}"})</span>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: "1px solid #d1d5db", fontSize: 13 }}
          />
        </label>

        <div style={{ marginTop: 10, fontSize: 12, color: "#374151" }}>
          <strong>Live Preview:</strong> {previewText}
        </div>
        {uploadNotice && (
          <div style={{ marginTop: 8, fontSize: 12, color: "#047857" }}>{uploadNotice}</div>
        )}
      </section>

      <section style={{ border: "1px solid #e5e7eb", borderRadius: 12, overflowX: "auto", background: "#fff" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f9fafb", textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ padding: 10 }}>Name</th>
              <th style={{ padding: 10 }}>Position</th>
              <th style={{ padding: 10 }}>Phone (E.164)</th>
              <th style={{ padding: 10 }}>Date</th>
              <th style={{ padding: 10 }}>Time</th>
              <th style={{ padding: 10 }}>WhatsApp Web</th>
              <th style={{ padding: 10 }}>Called?</th>
              <th style={{ padding: 10 }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                <td style={{ padding: 10, fontWeight: 500 }}>{row.name || "-"}</td>
                <td style={{ padding: 10 }}>{row.position || "-"}</td>
                <td style={{ padding: 10 }}>{row.phoneE164 || "-"}</td>
                <td style={{ padding: 10 }}>
                  <input
                    type="date"
                    value={row.date}
                    onChange={(e) => updateRow(idx, { date: e.target.value })}
                    style={{ padding: "5px 6px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 12 }}
                  />
                </td>
                <td style={{ padding: 10 }}>
                  <input
                    type="time"
                    value={row.time}
                    onChange={(e) => updateRow(idx, { time: e.target.value })}
                    style={{ padding: "5px 6px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 12 }}
                  />
                </td>
                <td style={{ padding: 10 }}>
                  <button
                    type="button"
                    onClick={() => openWhatsApp(row, idx)}
                    style={{ padding: "6px 10px", borderRadius: 6, border: "none", background: "#16a34a", color: "#fff", cursor: "pointer", fontSize: 12 }}
                  >
                    Open WhatsApp
                  </button>
                </td>
                <td style={{ padding: 10 }}>
                  <input
                    type="checkbox"
                    checked={row.called}
                    onChange={(e) => updateRow(idx, { called: e.target.checked })}
                  />
                </td>
                <td style={{ padding: 10, fontSize: 12 }}>{row.status}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: 20, textAlign: "center", color: "#6b7280" }}>
                  Upload an Excel file to automatically add Date and Time slots for each candidate.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
