"use client";

import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { normalizePhone } from "@/lib/phone";
import { clearHistory, loadHistory, OutreachRecord, saveHistory } from "@/lib/history";
import Dashboard from "@/components/Dashboard";

type Channel = "whatsapp" | "email" | "both";
type Tab = "campaign" | "dashboard";

interface ContactRow {
  id: string;
  name: string;
  email: string;
  position: string;
  phoneRaw: string;
  phoneE164: string | null;
  called: boolean;
  status: string;
}

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("campaign");
  const [rows, setRows] = useState<ContactRow[]>([]);
  const [history, setHistory] = useState<OutreachRecord[]>([]);
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [subject, setSubject] = useState("Interview Update");
  const [message, setMessage] = useState(
    "Hello {{name}}, thank you for applying for the {{position}} role at WHOSWHO. We would like to connect with you regarding the next step."
  );
  const [sending, setSending] = useState(false);
  const [dhakaTime, setDhakaTime] = useState("--:--:--");
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  useEffect(() => {
    const updateClock = () => {
      setDhakaTime(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Asia/Dhaka",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    const parsed: ContactRow[] = json.map((r, idx) => {
      const phoneRaw = String(r.phone ?? r.mobile ?? r.number ?? r.whatsapp ?? "").trim();
      return {
        id: `${Date.now()}-${idx}`,
        name: String(r.name ?? r.full_name ?? "").trim(),
        email: String(r.email ?? r.mail ?? "").trim(),
        position: String(r.position ?? r.role ?? r.designation ?? "Unspecified Position").trim(),
        phoneRaw,
        phoneE164: normalizePhone(phoneRaw, "BD"),
        called: false,
        status: "Ready",
      };
    });
    setRows(parsed);
  }

  function buildPersonalized(row: ContactRow) {
    return message
      .replace(/\{\{name\}\}/gi, row.name || "there")
      .replace(/\{\{position\}\}/gi, row.position || "the role");
  }

  function buildWaLink(row: ContactRow) {
    if (!row.phoneE164) return null;
    const digits = row.phoneE164.replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(buildPersonalized(row))}`;
  }

  function markWaOpened(index: number) {
    const updated = [...rows];
    const row = updated[index];
    const nextStatus =
      row.status === "Ready" ? "WA: opened (Web)" : `${row.status} | WA: opened (Web)`;
    updated[index] = { ...row, status: nextStatus };
    setRows(updated);

    const record: OutreachRecord = {
      id: row.id,
      name: row.name,
      email: row.email,
      phoneE164: row.phoneE164 || "",
      position: row.position,
      channel: "whatsapp",
      reached: true,
      called: row.called,
      status: nextStatus,
      timestamp: new Date().toISOString(),
    };

    const exists = history.some((h) => h.id === row.id);
    const nextHistory = exists
      ? history.map((h) => (h.id === row.id ? { ...h, reached: true, status: nextStatus } : h))
      : [record, ...history];
    setHistory(nextHistory);
    saveHistory(nextHistory);
  }

  function toggleCalled(index: number) {
    const updated = [...rows];
    updated[index] = { ...updated[index], called: !updated[index].called };
    setRows(updated);

    const row = updated[index];
    const nextHistory = history.map((h) => (h.id === row.id ? { ...h, called: row.called } : h));
    setHistory(nextHistory);
    saveHistory(nextHistory);
  }

  async function sendAll() {
    setSending(true);
    const updated = [...rows];
    const newRecords: OutreachRecord[] = [];

    for (let i = 0; i < updated.length; i++) {
      const row = updated[i];
      const personalized = buildPersonalized(row);
      const logs: string[] = [];
      let reached = false;

      if (channel === "email" || channel === "both") {
        if (!row.email) {
          logs.push("Email: missing");
        } else {
          const res = await fetch("/api/send/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ to: row.email, subject, message: personalized }),
          });
          const data = await res.json();
          if (data.ok) {
            reached = true;
            logs.push("Email: sent");
          } else {
            logs.push(`Email: failed (${data.error})`);
          }
        }
      }

      if (channel === "whatsapp" || channel === "both") {
        if (!row.phoneE164) {
          logs.push("WA: invalid/not found");
        } else {
          const res = await fetch("/api/send/whatsapp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              phoneE164: row.phoneE164,
              name: row.name,
              message: personalized,
            }),
          });
          const data = await res.json();
          if (data.ok) {
            reached = true;
            logs.push("WA: sent");
          } else {
            logs.push(`WA: failed (${data.error})`);
          }
        }
      }

      const finalStatus = logs.join(" | ");
      updated[i] = { ...row, status: finalStatus };
      setRows([...updated]);

      newRecords.push({
        id: row.id,
        name: row.name,
        email: row.email,
        phoneE164: row.phoneE164 || "",
        position: row.position,
        channel,
        reached,
        called: row.called,
        status: finalStatus,
        timestamp: new Date().toISOString(),
      });

      await new Promise((r) => setTimeout(r, 900));
    }

    const merged = [...newRecords, ...history];
    setHistory(merged);
    saveHistory(merged);
    setSending(false);
  }

  function exportResults() {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Results");
    XLSX.writeFile(wb, "outreach_results.xlsx");
  }

  function handleClearHistory() {
    clearHistory();
    setHistory([]);
  }

  return (
    <main style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 16px 48px" }}>
      <header
        style={{
          ...cardStyle,
          position: "sticky",
          top: 12,
          zIndex: 20,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "14px 20px",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: "#0f172a",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 16,
            }}
          >
            W
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: "#0f172a" }}>
                WHOSWHO Outreach Bot
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: "3px 9px",
                  borderRadius: 999,
                  background: "#ecfdf5",
                  color: "#047857",
                  border: "1px solid #a7f3d0",
                }}
              >
                HR Ops
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Excel-driven WhatsApp &amp; Outlook Outreach
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={pillStyle}>Dhaka (BST): {dhakaTime}</span>
          <button
            type="button"
            onClick={() => setTab("campaign")}
            style={tab === "campaign" ? activeTabBtnStyle : tabBtnStyle}
          >
            Send Campaign
          </button>
          <button
            type="button"
            onClick={() => setTab("dashboard")}
            style={tab === "dashboard" ? activeTabBtnStyle : tabBtnStyle}
          >
            Dashboard ({history.length})
          </button>
        </div>
      </header>

      {tab === "dashboard" ? (
        <Dashboard records={history} onClear={handleClearHistory} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section
            style={{
              ...cardStyle,
              padding: 20,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16,
              alignItems: "center",
            }}
          >
            <div>
              <div style={labelStyle}>1. Upload Candidate Sheet</div>
              <label style={uploadBoxStyle}>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFile}
                  style={{ display: "none" }}
                />
                <span>{fileName ? fileName : "Choose .xlsx / .xls / .csv"}</span>
              </label>
            </div>

            <div>
              <div style={labelStyle}>2. Outreach Channel</div>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as Channel)}
                style={inputStyle}
              >
                <option value="whatsapp">WhatsApp (API / Web)</option>
                <option value="email">Email (Outlook)</option>
                <option value="both">Both (WhatsApp + Email)</option>
              </select>
            </div>

            <div>
              <div style={labelStyle}>3. Outlook Connection</div>
              <a href="/api/auth/microsoft/login" style={{ textDecoration: "none" }}>
                <button type="button" style={{ ...secondaryBtnStyle, width: "100%" }}>
                  Link Outlook Account
                </button>
              </a>
            </div>
          </section>

          <section style={{ ...cardStyle, padding: 20 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                  Message Template
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
                  Use <code>{"{{name}}"}</code> and <code>{"{{position}}"}</code> to personalize every row.
                </p>
              </div>
              <span
                style={{
                  ...pillStyle,
                  background: "#f0fdf4",
                  color: "#15803d",
                  borderColor: "#bbf7d0",
                }}
              >
                Tip: Use Open WhatsApp below without Meta API
              </span>
            </div>

            {(channel === "email" || channel === "both") && (
              <div style={{ marginBottom: 12 }}>
                <input
                  style={inputStyle}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject"
                />
              </div>
            )}

            <textarea
              style={{ ...inputStyle, minHeight: 96, resize: "vertical", fontFamily: "inherit" }}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Use {{name}} and {{position}} for personalization"
            />

            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={sending || rows.length === 0}
                onClick={sendAll}
                style={rows.length === 0 || sending ? disabledBtnStyle : primaryBtnStyle}
              >
                {sending ? "Sending via API..." : `Send API Campaign (${rows.length})`}
              </button>
              <button
                type="button"
                disabled={rows.length === 0}
                onClick={exportResults}
                style={rows.length === 0 ? disabledBtnStyle : secondaryBtnStyle}
              >
                Download Results Excel
              </button>
            </div>
          </section>

          <section style={{ ...cardStyle, padding: 20 }}>
            <div style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                Loaded Candidates ({rows.length})
              </h2>
            </div>

            <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13,
                  minWidth: 720,
                }}
              >
                <thead>
                  <tr style={{ background: "#f8fafc", textAlign: "left", color: "#475569" }}>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Position</th>
                    <th style={thStyle}>Email</th>
                    <th style={thStyle}>Phone (E.164)</th>
                    <th style={thStyle}>WhatsApp Web</th>
                    <th style={{ ...thStyle, textAlign: "center" }}>Called?</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: 28, textAlign: "center", color: "#64748b" }}>
                        Upload an Excel file above to preview candidates and launch outreach.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, i) => {
                      const waLink = buildWaLink(r);
                      const isFailed = r.status.toLowerCase().includes("failed");
                      const isOk =
                        r.status.toLowerCase().includes("sent") ||
                        r.status.toLowerCase().includes("opened");
                      return (
                        <tr key={r.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                          <td style={{ ...tdStyle, fontWeight: 600, color: "#0f172a" }}>{r.name}</td>
                          <td style={tdStyle}>{r.position}</td>
                          <td style={{ ...tdStyle, color: "#475569" }}>{r.email || "-"}</td>
                          <td style={{ ...tdStyle, fontFamily: "monospace", color: "#334155" }}>
                            {r.phoneE164 || `Invalid (${r.phoneRaw})`}
                          </td>
                          <td style={tdStyle}>
                            {waLink ? (
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => markWaOpened(i)}
                                style={waBtnStyle}
                              >
                                Open WhatsApp
                              </a>
                            ) : (
                              <span style={{ color: "#94a3b8", fontSize: 12 }}>No phone</span>
                            )}
                          </td>
                          <td style={{ ...tdStyle, textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={r.called}
                              onChange={() => toggleCalled(i)}
                            />
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 9px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 600,
                                background: isFailed ? "#fef2f2" : isOk ? "#ecfdf5" : "#f1f5f9",
                                color: isFailed ? "#b91c1c" : isOk ? "#047857" : "#475569",
                              }}
                            >
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 18,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.03)",
};

const pillStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  padding: "6px 12px",
  borderRadius: 999,
  background: "#f8fafc",
  color: "#334155",
  border: "1px solid #e2e8f0",
  fontFamily: "monospace",
};

const tabBtnStyle: React.CSSProperties = {
  padding: "7px 14px",
  borderRadius: 10,
  border: "1px solid #e2e8f0",
  background: "#ffffff",
  color: "#334155",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const activeTabBtnStyle: React.CSSProperties = {
  ...tabBtnStyle,
  background: "#0f172a",
  color: "#ffffff",
  borderColor: "#0f172a",
};

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#64748b",
  marginBottom: 6,
};

const uploadBoxStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px dashed #94a3b8",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 13,
  outline: "none",
};

const primaryBtnStyle: React.CSSProperties = {
  padding: "9px 16px",
  borderRadius: 10,
  border: "none",
  background: "#0f172a",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "9px 16px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const disabledBtnStyle: React.CSSProperties = {
  ...secondaryBtnStyle,
  opacity: 0.45,
  cursor: "not-allowed",
};

const waBtnStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "6px 10px",
  borderRadius: 8,
  background: "#25D366",
  color: "#ffffff",
  textDecoration: "none",
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontWeight: 600,
  fontSize: 12,
};

const tdStyle: React.CSSProperties = {
  padding: "10px 12px",
  verticalAlign: "middle",
};
