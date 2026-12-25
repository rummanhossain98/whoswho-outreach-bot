"use client";

import React, { useMemo, useState } from "react";
import { OutreachRecord } from "@/lib/history";

interface DashboardProps {
  records: OutreachRecord[];
  onClear: () => void;
}

const DEFAULT_TEMPLATE =
  "Hello {name}, thank you for applying for the {position} position at WHOSWHO. We would like to connect with you regarding the next step. Please let us know a good time to talk!";

export default function Dashboard({ records, onClear }: DashboardProps) {
  const [waTemplate, setWaTemplate] = useState(DEFAULT_TEMPLATE);
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const totalContacted = records.length;
    const totalReached = records.filter((r) => r.reached).length;
    const totalCalled = records.filter((r) => r.called).length;
    const waSent = records.filter(
      (r) => r.status.includes("WA: sent") || r.status.includes("WA: opened")
    ).length;
    const emailSent = records.filter((r) => r.status.includes("Email: sent")).length;
    const reachRate = totalContacted > 0 ? Math.round((totalReached / totalContacted) * 100) : 0;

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
      if (rec.status.includes("WA: sent") || rec.status.includes("WA: opened")) acc[pos].wa += 1;
      if (rec.status.includes("Email: sent")) acc[pos].email += 1;
      return acc;
    }, {});

    const positionRows = Object.entries(byPosition).sort((a, b) => b[1].total - a[1].total);

    return { totalContacted, totalReached, totalCalled, waSent, emailSent, reachRate, positionRows };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records.slice(0, 50);
    return records
      .filter(
        (r) =>
          (r.name || "").toLowerCase().includes(q) ||
          (r.position || "").toLowerCase().includes(q) ||
          (r.phoneE164 || "").toLowerCase().includes(q) ||
          (r.status || "").toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [records, search]);

  function buildMessage(record: OutreachRecord) {
    return waTemplate
      .replaceAll("{name}", record.name || "Candidate")
      .replaceAll("{position}", record.position || "the role");
  }

  function buildWhatsAppLink(record: OutreachRecord) {
    if (!record.phoneE164) return null;
    const digits = record.phoneE164.replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(buildMessage(record))}`;
  }

  async function handleCopyMessage(record: OutreachRecord) {
    try {
      await navigator.clipboard.writeText(buildMessage(record));
      setCopiedId(record.id);
      setTimeout(() => setCopiedId((prev) => (prev === record.id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Action Row */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
            Recruitment Outreach Overview
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
            Analytics across uploaded campaigns and WhatsApp Web launches
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={records.length === 0}
          style={records.length === 0 ? disabledBtnStyle : secondaryBtnStyle}
        >
          Clear History
        </button>
      </div>

      {/* KPI Bento Grid */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: 12,
        }}
      >
        <StatTile label="Total Contacted" value={metrics.totalContacted} hint="Uploaded pipeline" color="#0f172a" />
        <StatTile
          label="Reached (OK)"
          value={metrics.totalReached}
          hint={`${metrics.reachRate}% reach rate`}
          color="#047857"
        />
        <StatTile label="Candidates Called" value={metrics.totalCalled} hint="Voice follow-ups" color="#0f172a" />
        <StatTile label="WhatsApp Logged" value={metrics.waSent} hint="API & Web opens" color="#15803d" />
        <StatTile label="Email Sent" value={metrics.emailSent} hint="Microsoft Graph" color="#4338ca" />
      </section>

      {/* Template Composer + Role Breakdown */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 16,
        }}
      >
        <div style={{ ...cardStyle, padding: 20 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                WhatsApp Web Quick-Queue
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
                Uses <code>{"{name}"}</code> and <code>{"{position}"}</code> to pre-fill{" "}
                <code>wa.me</code> chats.
              </p>
            </div>
            <span style={greenPillStyle}>No Meta API Required</span>
          </div>
          <textarea
            rows={4}
            value={waTemplate}
            onChange={(e) => setWaTemplate(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              fontSize: 13,
              fontFamily: "inherit",
              resize: "vertical",
              outline: "none",
            }}
          />
        </div>

        <div style={{ ...cardStyle, padding: 20 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
            Pipeline by Position
          </h3>
          <p style={{ margin: "2px 0 12px", fontSize: 12, color: "#64748b" }}>
            Role-level outreach breakdown
          </p>
          {metrics.positionRows.length === 0 ? (
            <div
              style={{
                borderRadius: 12,
                border: "1px dashed #cbd5e1",
                background: "#f8fafc",
                padding: 24,
                textAlign: "center",
                fontSize: 12,
                color: "#64748b",
              }}
            >
              No outreach records yet. Upload a candidate sheet to populate metrics.
            </div>
          ) : (
            <div style={{ maxHeight: 220, overflow: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", color: "#475569" }}>
                    <th style={thStyle}>Position</th>
                    <th style={thStyle}>Total</th>
                    <th style={thStyle}>Reached</th>
                    <th style={thStyle}>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.positionRows.map(([position, stats]) => (
                    <tr key={position} style={{ borderTop: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, fontWeight: 600, color: "#0f172a" }}>{position}</td>
                      <td style={tdStyle}>{stats.total}</td>
                      <td style={{ ...tdStyle, color: "#047857", fontWeight: 600 }}>{stats.reached}</td>
                      <td style={{ ...tdStyle, color: "#4338ca", fontWeight: 600 }}>{stats.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Candidate Log Table */}
      <section style={{ ...cardStyle, padding: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
              Recent Candidate Log
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
              Showing up to 50 most recent candidates with 1-click WhatsApp Web launch.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, role, phone, or status..."
            style={{
              width: "100%",
              maxWidth: 280,
              padding: "8px 12px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              fontSize: 12,
              outline: "none",
            }}
          />
        </div>

        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
          <table style={{ width: "100%", minWidth: 760, borderCollapse: "collapse", fontSize: 12, textAlign: "left" }}>
            <thead>
              <tr style={{ background: "#f8fafc", color: "#475569" }}>
                <th style={thStyle}>Candidate</th>
                <th style={thStyle}>Position</th>
                <th style={thStyle}>Phone</th>
                <th style={thStyle}>WhatsApp Web</th>
                <th style={thStyle}>Called</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 28, textAlign: "center", color: "#64748b" }}>
                    No matching candidate records.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const waLink = buildWhatsAppLink(r);
                  const isFailed = r.status.toLowerCase().includes("failed");
                  const isOk =
                    r.status.toLowerCase().includes("sent") ||
                    r.status.toLowerCase().includes("opened");
                  return (
                    <tr key={r.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, fontWeight: 600, color: "#0f172a" }}>{r.name}</td>
                      <td style={tdStyle}>{r.position || "-"}</td>
                      <td style={{ ...tdStyle, fontFamily: "monospace", color: "#475569" }}>
                        {r.phoneE164 || "-"}
                      </td>
                      <td style={tdStyle}>
                        {waLink ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={waBtnStyle}
                            >
                              Open WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(r)}
                              style={copyBtnStyle}
                            >
                              {copiedId === r.id ? "Copied" : "Copy"}
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "#94a3b8" }}>No phone</span>
                        )}
                      </td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                            background: r.called ? "#eef2ff" : "#f1f5f9",
                            color: r.called ? "#4338ca" : "#475569",
                          }}
                        >
                          {r.called ? "Yes" : "No"}
                        </span>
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
                      <td style={{ ...tdStyle, color: "#64748b" }}>
                        {new Date(r.timestamp).toLocaleString()}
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
  );
}

function StatTile({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: number;
  hint: string;
  color: string;
}) {
  return (
    <div style={{ ...cardStyle, padding: 16 }}>
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.04em",
          color: "#64748b",
        }}
      >
        {label}
      </div>
      <div style={{ marginTop: 6, fontSize: 26, fontWeight: 800, color }}>{value}</div>
      <div style={{ marginTop: 2, fontSize: 11, color: "#64748b" }}>{hint}</div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 18,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.03)",
};

const greenPillStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f0fdf4",
  color: "#15803d",
  border: "1px solid #bbf7d0",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 12,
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
  padding: "5px 10px",
  borderRadius: 7,
  background: "#25D366",
  color: "#ffffff",
  textDecoration: "none",
  fontSize: 11,
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const copyBtnStyle: React.CSSProperties = {
  padding: "5px 9px",
  borderRadius: 7,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#475569",
  fontSize: 11,
  fontWeight: 600,
  cursor: "pointer",
};

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: "10px 12px",
  verticalAlign: "middle",
};
