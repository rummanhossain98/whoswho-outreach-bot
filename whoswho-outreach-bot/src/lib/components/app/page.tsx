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
  const [message, setMessage] = useState("Hi {{name}}, regarding the {{position}} role...");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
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
      const personalized = message
        .replace(/\{\{name\}\}/gi, row.name || "there")
        .replace(/\{\{position\}\}/gi, row.position || "the role");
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
            body: JSON.stringify({ phoneE164: row.phoneE164, name: row.name, message: personalized }),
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
    <main style={{ maxWidth: 980, margin: "40px auto", fontFamily: "system-ui, sans-serif", padding: 16 }}>
      <h1>Excel Outreach Bot</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button type="button" onClick={() => setTab("campaign")} disabled={tab === "campaign"}>
          Send Campaign
        </button>
        <button type="button" onClick={() => setTab("dashboard")} disabled={tab === "dashboard"}>
          Dashboard ({history.length})
        </button>
      </div>

      {tab === "dashboard" ? (
        <Dashboard records={history} onClear={handleClearHistory} />
      ) : (
        <>
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
            <a href="/api/auth/microsoft/login">
              <button type="button">Link Outlook Account</button>
            </a>
            <label>
              Channel:{" "}
              <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email (Outlook)</option>
                <option value="both">Both</option>
              </select>
            </label>
          </div>

          <div style={{ marginBottom: 12 }}>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} />
          </div>

          {(channel === "email" || channel === "both") && (
            <div style={{ marginBottom: 12 }}>
              <input
                style={{ width: "100%", padding: 8 }}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject"
              />
            </div>
          )}

          <div style={{ marginBottom: 12 }}>
            <textarea
              style={{ width: "100%", padding: 8 }}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Use {{name}} and {{position}} for personalization"
            />
          </div>

          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            <button type="button" disabled={sending || rows.length === 0} onClick={sendAll}>
              {sending ? "Sending..." : `Send to ${rows.length} Contacts`}
            </button>
            <button type="button" disabled={rows.length === 0} onClick={exportResults}>
              Download Results Excel
            </button>
          </div>

          <table border={1} cellPadding={8} style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Position</th>
                <th>Email</th>
                <th>Phone (E.164)</th>
                <th>Called?</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{r.position}</td>
                  <td>{r.email}</td>
                  <td>{r.phoneE164 || `Invalid (${r.phoneRaw})`}</td>
                  <td style={{ textAlign: "center" }}>
                    <input type="checkbox" checked={r.called} onChange={() => toggleCalled(i)} />
                  </td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}