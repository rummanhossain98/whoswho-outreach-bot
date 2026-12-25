"use client";

import React, { useState } from "react";
import { OutreachRecord } from "@/lib/history";

interface DashboardProps {
  records: OutreachRecord[];
  onClear: () => void;
}

const DEFAULT_TEMPLATE =
  "Hello {name}, thank you for applying for the {position} position at Whoswho. We would like to connect with you regarding the next step. Please let us know a good time to talk!";

export default function Dashboard({ records, onClear }: DashboardProps) {
  const [waTemplate, setWaTemplate] = useState(DEFAULT_TEMPLATE);

  const totalContacted = records.length;
  const totalReached = records.filter((r) => r.reached).length;
  const totalCalled = records.filter((r) => r.called).length;
  const waSent = records.filter((r) => r.status.includes("WA: sent")).length;
  const emailSent = records.filter((r) => r.status.includes("Email: sent")).length;

  const byPosition = records.reduce<
    Record<string, { total: number; reached: number; called: number; wa: number; email: number }>
  >((acc, rec) => {
    const pos = rec.position || "Unspecified Position";
    if (!acc[pos]) {
      acc[pos] = { total: 0, reached: 0, called: 0, wa: 0, email: 0 };
    }
    acc[pos].total += 1;
    if (rec.reached) acc[pos].reached += 1;
    if (rec.called) acc[pos].called += 1;
    if (rec.status.includes("WA: sent")) acc[pos].wa += 1;
    if (rec.status.includes("Email: sent")) acc[pos].email += 1;
    return acc;
  }, {});

  const positionRows = Object.entries(byPosition).sort((a, b) => b[1].total - a[1].total);

  function buildWhatsAppLink(record: OutreachRecord) {
    if (!record.phoneE164) return null;
    const digits = record.phoneE164.replace(/\D/g, "");
    const message = waTemplate
      .replaceAll("{name}", record.name || "Candidate")
      .replaceAll("{position}", record.position || "the role");
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  }

  return (
    <section style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Recruitment Outreach Overview</h2>
        <button type="button" onClick={onClear} disabled={records.length === 0}>
          Clear History
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div style={cardStyle}>
          <div style={labelStyle}>Total Contacted</div>
          <div style={valueStyle}>{totalContacted}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>Reached (Sent OK)</div>
          <div style={valueStyle}>{totalReached}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>Candidates Called</div>
          <div style={valueStyle}>{totalCalled}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>WhatsApp Sent</div>
          <div style={valueStyle}>{waSent}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>Email Sent</div>
          <div style={valueStyle}>{emailSent}</div>
        </div>
      </div>

      <div style={{ marginBottom: 24, padding: 14, border: "1px solid #d1fae5", borderRadius: 8, background: "#f0fdf4" }}>
        <label htmlFor="wa-template" style={{ display: "block", fontWeight: 600, marginBottom: 6, color: "#166534" }}>
          WhatsApp Web Message Template (use {"{name}"} and {"{position}"})
        </label>
        <textarea
          id="wa-template"
          rows={3}
          value={waTemplate}
          onChange={(e) => setWaTemplate(e.target.value)}
          style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #86efac", fontFamily: "inherit" }}
        />
      </div>

      <h3>Candidates by Position</h3>
      {positionRows.length === 0 ? (
        <p style={{ color: "#666" }}>No outreach records yet. Send a campaign to populate this dashboard.</p>
      ) : (
        <table border={1} cellPadding={8} style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
          <thead>
            <tr style={{ background: "#f5f5f5", textAlign: "left" }}>
              <th>Position</th>
              <th>Contacted</th>
              <th>Reached</th>
              <th>Called</th>
              <th>WhatsApp</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {positionRows.map(([position, stats]) => (
              <tr key={position}>
                <td><strong>{position}</strong></td>
                <td>{stats.total}</td>
                <td>{stats.reached}</td>
                <td>{stats.called}</td>
                <td>{stats.wa}</td>
                <td>{stats.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Recent Candidate Log</h3>
      <table border={1} cellPadding={8} style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#f5f5f5", textAlign: "left" }}>
            <th>Name</th>
            <th>Position</th>
            <th>Phone</th>
            <th>WhatsApp Web</th>
            <th>Called?</th>
            <th>Status</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {records.slice(0, 50).map((r) => {
            const waLink = buildWhatsAppLink(r);
            return (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.position}</td>
                <td>{r.phoneE164 || "-"}</td>
                <td>
                  {waLink ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={waButtonStyle}
                    >
                      Open WhatsApp
                    </a>
                  ) : (
                    <span style={{ color: "#888" }}>No phone</span>
                  )}
                </td>
                <td>{r.called ? "Yes" : "No"}</td>
                <td>{r.status}</td>
                <td>{new Date(r.timestamp).toLocaleString()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

const cardStyle: React.CSSProperties = {
  border: "1px solid #ddd",
  borderRadius: 8,
  padding: 16,
  background: "#fafafa",
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  color: "#555",
  marginBottom: 4,
};

const valueStyle: React.CSSProperties = {
  fontSize: 24,
  fontWeight: 700,
};

const waButtonStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "6px 10px",
  background: "#25D366",
  color: "#fff",
  borderRadius: 6,
  textDecoration: "none",
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};
