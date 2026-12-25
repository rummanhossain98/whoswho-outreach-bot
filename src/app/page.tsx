"use client";

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import Dashboard, { DashboardContactRow } from "@/components/Dashboard";

const AURORA_BG =
  "radial-gradient(at 0% 0%, rgba(124, 58, 237, 0.85) 0px, transparent 50%), " +
  "radial-gradient(at 100% 0%, rgba(249, 115, 22, 0.78) 0px, transparent 48%), " +
  "radial-gradient(at 100% 100%, rgba(236, 72, 153, 0.65) 0px, transparent 50%), " +
  "radial-gradient(at 0% 100%, rgba(14, 165, 233, 0.7) 0px, transparent 52%), " +
  "linear-gradient(135deg, #2e1065 0%, #4c1d95 40%, #7c2d12 100%)";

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
    const dt = new Date(Math.floor(raw - 25569) * 86400 * 1000);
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
    const total = Math.round(raw * 24 * 60);
    const hh = String(Math.floor(total / 60) % 24).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  const str = String(raw).trim();
  if (/^\d{2}:\d{2}$/.test(str)) return str;
  const m = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === "PM") h += 12;
    return `${String(h).padStart(2, "0")}:${m[2]}`;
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

function badgeStyle(row: DashboardContactRow): React.CSSProperties {
  const sent = row.sentCount > 0 || /opened|sent/i.test(row.status);
  return {
    display: "inline-block",
    padding: "3px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
    background: sent ? "rgba(16, 185, 129, 0.16)" : "rgba(124, 58, 237, 0.12)",
    color: sent ? "#047857" : "#5b21b6",
    border: sent
      ? "1px solid rgba(16, 185, 129, 0.3)"
      : "1px solid rgba(124, 58, 237, 0.24)",
  };
}

export default function HomePage() {
  const [rows, setRows] = useState<DashboardContactRow[]>([]);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultTime, setDefaultTime] = useState("");
  const [activeTab, setActiveTab] = useState<"dashboard" | "candidates">("dashboard");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "pending" | "reached" | "called">("all");
  const [message, setMessage] = useState(
    "Hello {{name}}, thank you for applying for the {{position}} role at WHOSWHO. Your interview is scheduled on {{date}} at {{time}} BST."
  );
  const [uploadNotice, setUploadNotice] = useState("");

  function buildPersonalized(row: DashboardContactRow): string {
    const d = formatPrettyDate(row.date || defaultDate) || "[date]";
    const t = formatPrettyTime(row.time || defaultTime) || "[time]";
    return message
      .replace(/\{\{name\}\}/gi, row.name || "there")
      .replace(/\{\{position\}\}/gi, row.position || "the role")
      .replace(/\{\{date\}\}/gi, d)
      .replace(/\{\{time\}\}/gi, t);
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

    const parsed: DashboardContactRow[] = raw.map((item, idx) => {
      const name = String(item.Name ?? item.name ?? item["Candidate Name"] ?? "").trim();
      const position = String(item.Position ?? item.position ?? item.Role ?? "").trim();
      const email = String(item.Email ?? item.email ?? "").trim();
      const phoneRaw = String(
        item.Phone ?? item.phone ?? item["Phone (E.164)"] ?? item.Mobile ?? ""
      ).trim();
      const excelDate = toInputDate(item.Date ?? item.date ?? item["Interview Date"] ?? "");
      const excelTime = toInputTime(item.Time ?? item.time ?? item["Interview Time"] ?? "");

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
    setUploadNotice(`Loaded ${parsed.length} candidates.`);
  }

  function updateRow(index: number, patch: Partial<DashboardContactRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function applyDefaultsToAllRows() {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        date: defaultDate || r.date,
        time: defaultTime || r.time,
      }))
    );
  }

  function openWhatsApp(row: DashboardContactRow, index: number) {
    const digits = row.phoneE164.replace(/\D/g, "");
    if (!digits) return;
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(buildPersonalized(row))}`,
      "_blank",
      "noopener,noreferrer"
    );
    updateRow(index, { status: "WA: opened (Web)", sentCount: (row.sentCount || 0) + 1 });
  }

  function handleSendAllWhatsApp() {
    rows.forEach((row) => {
      const digits = row.phoneE164.replace(/\D/g, "");
      if (!digits) return;
      window.open(
        `https://wa.me/${digits}?text=${encodeURIComponent(buildPersonalized(row))}`,
        "_blank",
        "noopener,noreferrer"
      );
    });
    setRows((prev) =>
      prev.map((r) =>
        r.phoneE164.replace(/\D/g, "")
          ? { ...r, status: "WA: opened (Web)", sentCount: (r.sentCount || 0) + 1 }
          : r
      )
    );
  }

  function handleMarkAllCalled(checked: boolean) {
    setRows((prev) => prev.map((r) => ({ ...r, called: checked })));
  }

  function exportResultsExcel() {
    const data = rows.map((r) => ({
      Name: r.name,
      Position: r.position,
      Email: r.email,
      "Phone (E.164)": r.phoneE164,
      Date: r.date,
      Time: r.time,
      Texts_Sent: r.sentCount,
      Called: r.called ? "Yes" : "No",
      Status: r.status,
      Personalized_SMS: buildPersonalized(r),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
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

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        const matchesQuery =
          !q ||
          row.name.toLowerCase().includes(q) ||
          row.position.toLowerCase().includes(q) ||
          row.phoneE164.toLowerCase().includes(q);
        if (!matchesQuery) return false;
        const reached = row.sentCount > 0 || row.called || /opened|sent/i.test(row.status);
        if (filterMode === "pending") return !reached;
        if (filterMode === "reached") return reached;
        if (filterMode === "called") return row.called;
        return true;
      });
  }, [rows, searchTerm, filterMode]);

  const readiness = useMemo(() => {
    const validPhones = rows.filter((r) => r.phoneE164.replace(/\D/g, "").length >= 10).length;
    const withSlots = rows.filter(
      (r) => Boolean(r.date || defaultDate) && Boolean(r.time || defaultTime)
    ).length;
    return { validPhones, withSlots };
  }, [rows, defaultDate, defaultTime]);

  return (
    <div
      style={{
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        padding: "24px clamp(12px, 2vw, 24px) 48px",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          backgroundColor: "#1e1b4b",
          backgroundImage: AURORA_BG,
        }}
      />

      <main
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 1820,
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
            padding: "14px 20px",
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
              HR Operations Command Center · Excel batching, WhatsApp Web deep-links &amp; BST slot tracking
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                background: "rgba(124,58,237,0.1)",
                color: "#4c1d95",
              }}
            >
              Phones Ready: {readiness.validPhones}/{rows.length} · Slots Set: {readiness.withSlots}/
              {rows.length}
            </span>
            {(["dashboard", "candidates"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: "8px 14px",
                  borderRadius: 8,
                  border: "1px solid rgba(124,58,237,0.25)",
                  background:
                    activeTab === tab
                      ? "linear-gradient(135deg, #7c3aed 0%, #f97316 100%)"
                      : "rgba(255,255,255,0.88)",
                  color: activeTab === tab ? "#fff" : "#1e1b4b",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                {tab === "dashboard" ? `Dashboard (${rows.length})` : `Candidates (${rows.length})`}
              </button>
            ))}
          </div>
        </header>

        <div className="whoswho-top-grid">
          <section className="whoswho-glass" style={{ borderRadius: 14, padding: 18 }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 12,
                marginBottom: 12,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600, color: "#1e1b4b" }}>Upload Excel (.xlsx / .csv)</span>
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600, color: "#1e1b4b" }}>Default Date</span>
                <input
                  type="date"
                  value={defaultDate}
                  onChange={(e) => setDefaultDate(e.target.value)}
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    border: "1px solid rgba(124,58,237,0.25)",
                    background: "#fff",
                  }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600, color: "#1e1b4b" }}>Default Time (BST)</span>
                <input
                  type="time"
                  value={defaultTime}
                  onChange={(e) => setDefaultTime(e.target.value)}
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    border: "1px solid rgba(124,58,237,0.25)",
                    background: "#fff",
                  }}
                />
              </label>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button
                  type="button"
                  onClick={applyDefaultsToAllRows}
                  disabled={rows.length === 0}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 8,
                    border: "none",
                    background: "linear-gradient(135deg, #5b21b6 0%, #ea580c 100%)",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: rows.length === 0 ? "not-allowed" : "pointer",
                    width: "100%",
                    opacity: rows.length === 0 ? 0.55 : 1,
                  }}
                >
                  Apply Date/Time to All Rows
                </button>
              </div>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600, color: "#1e1b4b" }}>
                Message Template ({"{{name}}"}, {"{{position}}"}, {"{{date}}"}, {"{{time}}"})
              </span>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid rgba(124,58,237,0.25)",
                  background: "#fff",
                  fontSize: 13,
                }}
              />
            </label>

            {uploadNotice && (
              <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: "#047857" }}>
                {uploadNotice}
              </div>
            )}
          </section>

          <aside
            className="whoswho-glass"
            style={{
              borderRadius: 14,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#5b21b6",
                }}
              >
                Live Outreach Preview
              </div>
              <div
                style={{
                  marginTop: 8,
                  padding: 12,
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.78)",
                  border: "1px solid rgba(124,58,237,0.18)",
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: "#0f172a",
                }}
              >
                {previewText}
              </div>
            </div>

            <div style={{ fontSize: 12, color: "#475569", display: "grid", gap: 4 }}>
              <div>
                • Expected headers: <strong>Name</strong>, <strong>Position</strong>,{" "}
                <strong>Phone</strong>, <strong>Date</strong>, <strong>Time</strong>
              </div>
              <div>
                • Auto-normalizes BD numbers to <strong>+8801XXXXXXXXX</strong>
              </div>
              <div>• Row edits override default Date/Time slots</div>
            </div>
          </aside>
        </div>

        {activeTab === "dashboard" && (
          <Dashboard
            rows={rows}
            onExportExcel={exportResultsExcel}
            onSendAllWhatsApp={handleSendAllWhatsApp}
            onMarkAllCalled={handleMarkAllCalled}
          />
        )}

        <section className="whoswho-glass" style={{ borderRadius: 14, overflow: "hidden" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              padding: "12px 16px",
              borderBottom: "1px solid rgba(124,58,237,0.16)",
              background: "rgba(255,255,255,0.5)",
            }}
          >
            <input
              type="search"
              placeholder="Search name, role, or +880 phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid rgba(124,58,237,0.25)",
                background: "#fff",
                fontSize: 13,
                minWidth: 260,
              }}
            />

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(
                [
                  ["all", "All"],
                  ["pending", "Pending"],
                  ["reached", "Reached"],
                  ["called", "Called"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 999,
                    border: "1px solid rgba(124,58,237,0.25)",
                    background: filterMode === mode ? "#4c1d95" : "#fff",
                    color: filterMode === mode ? "#fff" : "#312e81",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr
                  style={{
                    background: "rgba(124,58,237,0.09)",
                    textAlign: "left",
                    borderBottom: "1px solid rgba(124,58,237,0.18)",
                  }}
                >
                  <th style={{ padding: 10 }}>Name</th>
                  <th style={{ padding: 10 }}>Position</th>
                  <th style={{ padding: 10 }}>Phone (E.164)</th>
                  <th style={{ padding: 10 }}>Date</th>
                  <th style={{ padding: 10 }}>Time</th>
                  <th style={{ padding: 10 }}>WhatsApp Web</th>
                  <th style={{ padding: 10 }}>Texts</th>
                  <th style={{ padding: 10 }}>Called?</th>
                  <th style={{ padding: 10 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map(({ row, idx }) => (
                  <tr key={row.id} style={{ borderBottom: "1px solid rgba(148,163,184,0.22)" }}>
                    <td style={{ padding: 10, fontWeight: 600 }}>{row.name || "-"}</td>
                    <td style={{ padding: 10 }}>{row.position || "-"}</td>
                    <td style={{ padding: 10 }}>{row.phoneE164 || "-"}</td>
                    <td style={{ padding: 10 }}>
                      <input
                        type="date"
                        value={row.date}
                        onChange={(e) => updateRow(idx, { date: e.target.value })}
                        style={{
                          padding: "5px 6px",
                          borderRadius: 6,
                          border: "1px solid rgba(124,58,237,0.25)",
                          background: "#fff",
                          fontSize: 12,
                        }}
                      />
                    </td>
                    <td style={{ padding: 10 }}>
                      <input
                        type="time"
                        value={row.time}
                        onChange={(e) => updateRow(idx, { time: e.target.value })}
                        style={{
                          padding: "5px 6px",
                          borderRadius: 6,
                          border: "1px solid rgba(124,58,237,0.25)",
                          background: "#fff",
                          fontSize: 12,
                        }}
                      />
                    </td>
                    <td style={{ padding: 10 }}>
                      <button
                        type="button"
                        onClick={() => openWhatsApp(row, idx)}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 6,
                          border: "none",
                          background: "#16a34a",
                          color: "#fff",
                          fontWeight: 600,
                          cursor: "pointer",
                          fontSize: 12,
                        }}
                      >
                        Open WhatsApp
                      </button>
                    </td>
                    <td style={{ padding: 10, fontWeight: 600 }}>{row.sentCount}</td>
                    <td style={{ padding: 10 }}>
                      <input
                        type="checkbox"
                        checked={row.called}
                        onChange={(e) => updateRow(idx, { called: e.target.checked })}
                      />
                    </td>
                    <td style={{ padding: 10 }}>
                      <span style={badgeStyle(row)}>{row.status}</span>
                    </td>
                  </tr>
                ))}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ padding: 22, textAlign: "center", color: "#64748b" }}>
                      {rows.length === 0
                        ? "Upload an Excel file to populate your dashboard and per-candidate Date/Time slots."
                        : "No candidates match the current search or filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
