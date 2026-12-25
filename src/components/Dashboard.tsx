"use client";

import React, { useMemo } from "react";

export type DashboardContactRow = {
  id: string;
  name: string;
  position: string;
  email: string;
  phoneRaw: string;
  phoneE164: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  called: boolean;
  status: string;
  sentCount: number;
};

type PositionSummary = {
  position: string;
  total: number;
  reached: number;
  textsSent: number;
  called: number;
};

type DashboardProps = {
  rows: DashboardContactRow[];
  onExportExcel: () => void;
  onSendAllWhatsApp: () => void;
  onMarkAllCalled: (checked: boolean) => void;
};

export function isRowReached(row: DashboardContactRow): boolean {
  return row.sentCount > 0 || row.called || /opened|sent|replied/i.test(row.status);
}

export default function Dashboard({
  rows,
  onExportExcel,
  onSendAllWhatsApp,
  onMarkAllCalled,
}: DashboardProps) {
  const stats = useMemo(() => {
    const totalCandidates = rows.length;
    const totalTextsSent = rows.reduce((sum, r) => sum + (r.sentCount || 0), 0);
    const totalReached = rows.filter(isRowReached).length;
    const totalCalled = rows.filter((r) => r.called).length;
    const reachRate =
      totalCandidates > 0 ? Math.round((totalReached / totalCandidates) * 100) : 0;

    const byPositionMap = new Map<string, PositionSummary>();
    for (const row of rows) {
      const key = (row.position || "Unspecified").trim() || "Unspecified";
      const existing = byPositionMap.get(key) ?? {
        position: key,
        total: 0,
        reached: 0,
        textsSent: 0,
        called: 0,
      };
      existing.total += 1;
      if (isRowReached(row)) existing.reached += 1;
      existing.textsSent += row.sentCount || 0;
      if (row.called) existing.called += 1;
      byPositionMap.set(key, existing);
    }

    const byPosition = Array.from(byPositionMap.values()).sort(
      (a, b) => b.total - a.total
    );

    return {
      totalCandidates,
      totalTextsSent,
      totalReached,
      totalCalled,
      reachRate,
      byPosition,
    };
  }, [rows]);

  return (
    <section
      className="whoswho-glass"
      style={{
        borderRadius: 14,
        padding: 18,
        marginBottom: 20,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, color: "#1e1b4b" }}>
            Outreach Dashboard
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#475569" }}>
            Live summary of texts sent, calls, and candidates reached per position
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            onClick={onSendAllWhatsApp}
            disabled={rows.length === 0}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "none",
              background: "linear-gradient(135deg, #7c3aed 0%, #f97316 100%)",
              color: "#fff",
              fontWeight: 600,
              fontSize: 12,
              cursor: rows.length === 0 ? "not-allowed" : "pointer",
              opacity: rows.length === 0 ? 0.55 : 1,
            }}
          >
            Send Campaign ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => onMarkAllCalled(true)}
            disabled={rows.length === 0}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid rgba(124,58,237,0.25)",
              background: "rgba(255,255,255,0.9)",
              color: "#312e81",
              fontSize: 12,
              cursor: rows.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            Mark All Called
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            disabled={rows.length === 0}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid rgba(124,58,237,0.25)",
              background: "rgba(255,255,255,0.9)",
              color: "#312e81",
              fontSize: 12,
              cursor: rows.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            Download Results Excel
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <KpiCard
          label="Total Candidates"
          value={String(stats.totalCandidates)}
          accent="violet"
        />
        <KpiCard
          label="Total Texts Sent"
          value={String(stats.totalTextsSent)}
          accent="orange"
        />
        <KpiCard
          label="People Reached"
          value={`${stats.totalReached} (${stats.reachRate}%)`}
          accent="emerald"
        />
        <KpiCard label="Called" value={String(stats.totalCalled)} accent="sky" />
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr
              style={{
                background: "rgba(124,58,237,0.08)",
                textAlign: "left",
                borderBottom: "1px solid rgba(124,58,237,0.16)",
              }}
            >
              <th style={{ padding: 8 }}>Position</th>
              <th style={{ padding: 8 }}>Reached</th>
              <th style={{ padding: 8 }}>Texts Sent</th>
              <th style={{ padding: 8 }}>Called</th>
              <th style={{ padding: 8, minWidth: 140 }}>Completion</th>
            </tr>
          </thead>
          <tbody>
            {stats.byPosition.map((item) => {
              const pct =
                item.total > 0 ? Math.round((item.reached / item.total) * 100) : 0;
              return (
                <tr
                  key={item.position}
                  style={{ borderBottom: "1px solid rgba(148,163,184,0.2)" }}
                >
                  <td style={{ padding: 8, fontWeight: 600 }}>{item.position}</td>
                  <td style={{ padding: 8 }}>
                    {item.reached} / {item.total}
                  </td>
                  <td style={{ padding: 8 }}>{item.textsSent}</td>
                  <td style={{ padding: 8 }}>{item.called}</td>
                  <td style={{ padding: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          flex: 1,
                          height: 8,
                          borderRadius: 999,
                          background: "rgba(124,58,237,0.12)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: "100%",
                            borderRadius: 999,
                            background:
                              "linear-gradient(90deg, #7c3aed 0%, #f97316 100%)",
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, minWidth: 34 }}>
                        {pct}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {stats.byPosition.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  style={{ padding: 14, textAlign: "center", color: "#64748b" }}
                >
                  Upload an Excel file to view position-level reach analytics.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: "violet" | "orange" | "emerald" | "sky";
}) {
  const palettes = {
    violet: {
      bg: "linear-gradient(135deg, rgba(124,58,237,0.14), rgba(168,85,247,0.06))",
      border: "rgba(124,58,237,0.28)",
      text: "#5b21b6",
    },
    orange: {
      bg: "linear-gradient(135deg, rgba(249,115,22,0.16), rgba(251,191,36,0.08))",
      border: "rgba(249,115,22,0.3)",
      text: "#c2410c",
    },
    emerald: {
      bg: "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(52,211,153,0.07))",
      border: "rgba(16,185,129,0.3)",
      text: "#047857",
    },
    sky: {
      bg: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.07))",
      border: "rgba(14,165,233,0.3)",
      text: "#0369a1",
    },
  }[accent];

  return (
    <div
      style={{
        background: palettes.bg,
        border: `1px solid ${palettes.border}`,
        borderRadius: 12,
        padding: 14,
      }}
    >
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: palettes.text,
          textTransform: "uppercase",
          letterSpacing: "0.04em",
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4, color: "#0f172a" }}>
        {value}
      </div>
    </div>
  );
}
