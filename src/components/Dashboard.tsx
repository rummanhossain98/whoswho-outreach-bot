"use client";

import React, { useEffect, useMemo, useState } from "react";
import { OutreachRecord } from "@/lib/history";

interface DashboardProps {
  records: OutreachRecord[];
  onClear: () => void;
}

const DEFAULT_TEMPLATE =
  "Hello {name}, thank you for applying for the {position} position at Whoswho. We would like to connect with you regarding the next step. Please let us know a good time to talk!";

export default function Dashboard({ records, onClear }: DashboardProps) {
  const [waTemplate, setWaTemplate] = useState(DEFAULT_TEMPLATE);
  const [search, setSearch] = useState("");
  const [dhakaTime, setDhakaTime] = useState("--:--:--");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date().toLocaleTimeString("en-GB", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setDhakaTime(now);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const metrics = useMemo(() => {
    const totalContacted = records.length;
    const totalReached = records.filter((r) => r.reached).length;
    const totalCalled = records.filter((r) => r.called).length;
    const waSent = records.filter((r) => r.status.includes("WA: sent")).length;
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
      if (rec.status.includes("WA: sent")) acc[pos].wa += 1;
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
      // Fallback ignored if clipboard permission is blocked
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Utility & Identity Bento Header */}
      <header className="bento-card sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
            W
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                WHOSWHO Outreach Console
              </span>
              <span className="bento-pill border-emerald-200 bg-emerald-50 text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live Ops
              </span>
            </div>
            <p className="text-xs text-slate-500">HR Operations · Banani &amp; South Banasree, Dhaka</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="bento-pill font-mono text-slate-700">Dhaka (BST): {dhakaTime}</span>
          <button
            type="button"
            onClick={onClear}
            disabled={records.length === 0}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Clear History
          </button>
        </div>
      </header>

      {/* Bento KPI Grid */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile label="Total Contacted" value={metrics.totalContacted} hint="Uploaded pipeline" />
        <StatTile
          label="Reached (Sent OK)"
          value={metrics.totalReached}
          hint={`${metrics.reachRate}% reach rate`}
          accent="emerald"
        />
        <StatTile label="Candidates Called" value={metrics.totalCalled} hint="Voice follow-ups" />
        <StatTile label="WhatsApp Logged" value={metrics.waSent} hint="API confirmations" accent="wa" />
        <StatTile label="Email Sent" value={metrics.emailSent} hint="Microsoft Graph" accent="indigo" />
      </section>

      {/* Bento Composer + Role Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="bento-card p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">WhatsApp Web Quick-Queue</h2>
              <p className="text-xs text-slate-500">
                Uses <code className="rounded bg-slate-100 px-1.5 py-0.5">{"{name}"}</code> and{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5">{"{position}"}</code> to pre-fill{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5">wa.me</code> chats.
              </p>
            </div>
            <span className="bento-pill border-emerald-200 bg-emerald-50 text-emerald-700">
              No Meta API Required
            </span>
          </div>
          <textarea
            rows={3}
            value={waTemplate}
            onChange={(e) => setWaTemplate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <div className="bento-card p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Pipeline by Position</h2>
          <p className="mb-3 text-xs text-slate-500">Role-level outreach breakdown</p>
          {metrics.positionRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              No outreach records yet. Upload a candidate sheet to populate metrics.
            </div>
          ) : (
            <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Position</th>
                    <th className="px-2 py-2 font-semibold">Total</th>
                    <th className="px-2 py-2 font-semibold">Reached</th>
                    <th className="px-2 py-2 font-semibold">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.positionRows.map(([position, stats]) => (
                    <tr key={position} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-semibold text-slate-900">{position}</td>
                      <td className="px-2 py-2 text-slate-700">{stats.total}</td>
                      <td className="px-2 py-2 text-emerald-700 font-medium">{stats.reached}</td>
                      <td className="px-2 py-2 text-indigo-700 font-medium">{stats.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Candidate Outreach Log Card */}
      <section className="bento-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Candidate Log</h2>
            <p className="text-xs text-slate-500">
              Showing up to 50 most recent candidates with 1-click WhatsApp Web launch.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, role, phone, or status..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white sm:w-72"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Candidate</th>
                <th className="px-3.5 py-2.5 font-semibold">Position</th>
                <th className="px-3.5 py-2.5 font-semibold">Phone</th>
                <th className="px-3.5 py-2.5 font-semibold">WhatsApp Web</th>
                <th className="px-3.5 py-2.5 font-semibold">Called</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
                <th className="px-3.5 py-2.5 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No matching candidate records.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => {
                  const waLink = buildWhatsAppLink(r);
                  const isFailed = r.status.toLowerCase().includes("failed");
                  const isSent = r.status.toLowerCase().includes("sent");
                  return (
                    <tr key={r.id} className="transition hover:bg-slate-50/80">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">{r.name}</td>
                      <td className="px-3.5 py-2.5 text-slate-700">{r.position || "-"}</td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-600">{r.phoneE164 || "-"}</td>
                      <td className="px-3.5 py-2.5">
                        {waLink ? (
                          <div className="flex items-center gap-1.5">
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:brightness-95"
                            >
                              Open WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(r)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                            >
                              {copiedId === r.id ? "Copied" : "Copy"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">No phone</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            r.called
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {r.called ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isFailed
                              ? "bg-rose-50 text-rose-700"
                              : isSent
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-500">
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
  accent = "slate",
}: {
  label: string;
  value: number;
  hint: string;
  accent?: "slate" | "emerald" | "wa" | "indigo";
}) {
  const accentMap = {
    slate: "text-slate-900",
    emerald: "text-emerald-700",
    wa: "text-green-700",
    indigo: "text-indigo-700",
  };

  return (
    <div className="bento-card p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className={`mt-1.5 text-2xl font-extrabold tracking-tight ${accentMap[accent]}`}>
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">{hint}</div>
    </div>
  );
}
