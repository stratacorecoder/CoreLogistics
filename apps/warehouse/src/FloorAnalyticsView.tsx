import { formatDuration, ZONE_META, type AnalyticsSummary, type HandlingUnit, type Order, type PutawayTask, type Receipt, type Shipment } from "@corelogistics/contracts";
import { Empty, ErrorNote, Panel, Pill, Progress, qs, useApi, useNow } from "@corelogistics/ui";
import { AlertTriangle, ArrowRight, BarChart3, Boxes, CheckCircle2, ClipboardCheck, Layers, PackageCheck, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type FloorTab = "receive" | "sort" | "putaway" | "pick" | "ship" | "stock" | "analytics";

function useChartTheme() {
  const [dark, setDark] = useState(() => document.documentElement.getAttribute("data-theme") === "dark");
  useEffect(() => {
    const node = document.documentElement;
    const sync = () => setDark(node.getAttribute("data-theme") === "dark");
    const obs = new MutationObserver(sync);
    obs.observe(node, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  if (dark) {
    return {
      axis: { stroke: "#cbd5e1", fontSize: 12 },
      grid: "rgba(255,255,255,0.08)",
      tooltip: {
        contentStyle: {
          background: "rgba(22, 29, 45, 0.94)",
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 14,
          color: "#f8fafc",
        },
        labelStyle: { color: "#f8fafc" },
      },
    };
  }
  return {
    axis: { stroke: "#475569", fontSize: 12 },
    grid: "rgba(15,23,42,0.08)",
    tooltip: {
      contentStyle: {
        background: "rgba(255,255,255,0.94)",
        border: "1px solid rgba(15,23,42,0.08)",
        borderRadius: 14,
        color: "#0f172a",
      },
      labelStyle: { color: "#0f172a" },
    },
  };
}

const minutesSince = (iso: string, now: number) => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? Math.max(0, Math.round((now - ms) / 60_000)) : 0;
};

export function FloorAnalyticsView({
  siteId,
  onSelectView,
  onLocateStock,
}: {
  siteId: string;
  onSelectView: (view: FloorTab) => void;
  onLocateStock: (filter: string) => void;
}) {
  const [days, setDays] = useState(7);
  const now = useNow(30_000);
  const chart = useChartTheme();

  const summary = useApi<AnalyticsSummary>(`/analytics/summary${qs({ siteId, days })}`, { intervalMs: 60_000 });
  const receipts = useApi<Receipt[]>(`/warehouse/receipts${qs({ siteId, status: "open" })}`, {
    live: (e) => e.type.startsWith("receipt.") || e.type === "hu.received",
  });
  const sortQueue = useApi<HandlingUnit[]>(`/warehouse/hus${qs({ siteId, status: "received" })}`, {
    live: (e) => e.type === "hu.received" || e.type === "hu.sorted",
  });
  const putaway = useApi<PutawayTask[]>(`/warehouse/putaway${qs({ siteId, status: "open" })}`, {
    live: (e) => e.type.startsWith("putaway.") || e.type === "hu.sorted",
  });
  const orders = useApi<Order[]>(`/outbound/orders${qs({ siteId, status: "open,picking,picked,staged" })}`, {
    live: (e) => e.type.startsWith("order.") || e.type === "pick.done",
  });
  const shipments = useApi<Shipment[]>(`/outbound/shipments${qs({ siteId, status: "planning,loading,loaded" })}`, {
    live: (e) => e.type.startsWith("shipment.") || e.type === "hu.loaded",
  });

  const data = summary.data;

  const pipeline = [
    {
      id: "receive" as const,
      step: "1. Receive",
      count: receipts.data?.length ?? data?.openWork.receipts ?? 0,
      unit: "open receipts",
      icon: ClipboardCheck,
    },
    {
      id: "sort" as const,
      step: "2. Sort",
      count: sortQueue.data?.length ?? 0,
      unit: "HUs waiting",
      icon: Layers,
    },
    {
      id: "putaway" as const,
      step: "3. Putaway",
      count: putaway.data?.length ?? data?.openWork.putaway ?? 0,
      unit: "tasks open",
      icon: Boxes,
    },
    {
      id: "pick" as const,
      step: "4. Pick & Stage",
      count: orders.data?.length ?? data?.openWork.orders ?? 0,
      unit: `${data?.openWork.picks ?? 0} picks`,
      icon: PackageCheck,
    },
    {
      id: "ship" as const,
      step: "5. Load & Ship",
      count: shipments.data?.length ?? data?.openWork.shipments ?? 0,
      unit: "shipments",
      icon: Truck,
    },
  ];

  const totals = (data?.throughput ?? []).reduce(
    (acc, d) => ({
      received: acc.received + d.received,
      shipped: acc.shipped + d.shipped,
    }),
    { received: 0, shipped: 0 },
  );
  const hasActivity = totals.received + totals.shipped > 0;
  const busyDocks = (data?.docks ?? []).filter((d) => Boolean(d.activeSince)).length;

  return (
    <div className="page stack wh-analytics-page" style={{ gap: 14 }}>
      <div className="wh-analytics-toolbar">
        <div className="row" style={{ gap: 8 }}>
          <BarChart3 size={16} style={{ color: "var(--accent)" }} />
          <span className="strong">Floor Throughput, Zones &amp; FEFO Watch</span>
          <span className="muted small">· updates every minute</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <select
            className="select"
            aria-label="Floor analytics range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[1, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                Last {d} {d === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelectView("stock")}>
            Open Stock Map
          </button>
        </div>
      </div>

      <ErrorNote error={summary.error || receipts.error || sortQueue.error || putaway.error || orders.error || shipments.error} />

      <div className="wh-pipeline-strip">
        {pipeline.map((stage) => {
          const Icon = stage.icon;
          const isHigh = stage.count >= 5;
          return (
            <button
              key={stage.id}
              type="button"
              className={`wh-pipeline-card${stage.count > 0 ? " is-active" : ""}${isHigh ? " is-high" : ""}`}
              onClick={() => onSelectView(stage.id)}
            >
              <div className="wh-pipeline-top">
                <span className="wh-pipeline-step">{stage.step}</span>
                <Icon size={14} className="muted" />
              </div>
              <div className="wh-pipeline-val mono">{stage.count}</div>
              <div className="wh-pipeline-foot">
                <span>{stage.unit}</span>
                <ArrowRight size={12} />
              </div>
            </button>
          );
        })}
      </div>

      {data ? (
        <>
          <div className="wh-analytics-mid-grid">
            <Panel title="Zone Storage Capacity & Rack Slotting">
              {data.capacityByZone.length ? (
                <div className="stack" style={{ gap: 12 }}>
                  {data.capacityByZone.map((z) => {
                    const meta = ZONE_META[z.zone];
                    const tone = z.pct >= 90 ? "danger" : z.pct >= 75 ? "warn" : undefined;
                    return (
                      <div key={z.zone} className="wh-zone-row">
                        <div className="row-between small" style={{ marginBottom: 5 }}>
                          <span className="strong">
                            <span className="zone-dot" style={{ background: meta.color }} />
                            Zone {z.zone} · {meta.label}
                          </span>
                          <span className="mono muted">
                            {z.used} / {z.capacity} HUs · {Math.round(z.pct)}%
                          </span>
                        </div>
                        <Progress value={z.used} max={z.capacity} tone={tone} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty>No storage racks configured at this site.</Empty>
              )}
            </Panel>

            <Panel title={`Live Dock Doors · ${busyDocks} of ${data.docks.length} busy`}>
              {data.docks.length ? (
                <div className="wh-dock-grid">
                  {data.docks.map((d) => {
                    const busy = Boolean(d.activeSince);
                    const busyMin = d.activeSince ? minutesSince(d.activeSince, now) : 0;
                    return (
                      <div key={d.locationId} className={`wh-dock-tile${busy ? " is-busy" : ""}`}>
                        <div className="row-between">
                          <span className="mono strong">{d.code}</span>
                          <span className={`wh-dock-badge ${busy ? "is-busy" : "is-free"}`}>
                            {busy ? "In use" : "Free"}
                          </span>
                        </div>
                        <div className="wh-dock-meta">
                          {busy
                            ? `Active ${formatDuration(busyMin)}`
                            : d.assignments > 0
                              ? `${d.assignments} turns · ${Math.round(d.utilizationPct)}%`
                              : "Ready for truck"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty>No dock doors configured at this site.</Empty>
              )}
            </Panel>
          </div>

          <div className="wh-analytics-bottom-grid">
            <Panel
              title="Daily Floor Throughput"
              actions={
                <span className="muted small mono">
                  {totals.received} received · {totals.shipped} shipped
                </span>
              }
            >
              {hasActivity ? (
                <div className="wh-chart-wrap">
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={data.throughput} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                      <CartesianGrid stroke={chart.grid} vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} {...chart.axis} />
                      <YAxis allowDecimals={false} {...chart.axis} />
                      <Tooltip {...chart.tooltip} cursor={{ fill: "rgba(0,122,255,0.08)" }} />
                      <Legend />
                      <Bar dataKey="received" name="Received" fill="var(--map-gate)" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="shipped" name="Shipped" fill="var(--map-dock)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Empty>No receiving or shipping movements recorded in the last {days} days.</Empty>
              )}
            </Panel>

            <Panel
              title={`FEFO & Cold-Chain Watch (${data.risk.fefoWatchlist.length})`}
              actions={
                data.risk.expiredCount > 0 || data.risk.expiringSoonCount > 0 ? (
                  <Pill tone={data.risk.expiredCount > 0 ? "danger" : "warn"}>
                    {data.risk.expiredCount} expired · {data.risk.expiringSoonCount} ≤14d
                  </Pill>
                ) : (
                  <Pill tone="ok">All clear</Pill>
                )
              }
            >
              {data.risk.fefoWatchlist.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>HU</th>
                        <th>SKU</th>
                        <th>Lot / Bin</th>
                        <th className="right">Qty</th>
                        <th>Expiry</th>
                        <th className="right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.risk.fefoWatchlist.map((item) => {
                        const expired = item.daysRemaining <= 0;
                        const urgent = item.daysRemaining > 0 && item.daysRemaining <= 14;
                        return (
                          <tr key={item.id}>
                            <td className="mono strong">{item.huCode}</td>
                            <td>
                              <strong>{item.skuCode}</strong> <span className="muted small">{item.skuName}</span>
                            </td>
                            <td className="mono small">
                              {item.lotNumber ?? "—"} · {item.locationCode ?? "—"}
                            </td>
                            <td className="right mono">{item.qty}</td>
                            <td>
                              <Pill
                                value={expired ? `Expired ${Math.abs(item.daysRemaining)}d` : `${item.daysRemaining}d left`}
                                tone={expired ? "danger" : urgent ? "warn" : "ok"}
                              />
                            </td>
                            <td className="right">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onLocateStock(item.locationCode ?? item.skuCode)}
                              >
                                Locate bin →
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="wh-fefo-clear">
                  <CheckCircle2 size={18} style={{ color: "var(--ok)" }} />
                  <div>
                    <div className="strong">No expiring inventory on the floor</div>
                    <div className="small muted">All tracked handling units are within safe shelf-life windows.</div>
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </>
      ) : summary.loading ? (
        <Panel title="Floor analytics">
          <Empty>Loading floor metrics…</Empty>
        </Panel>
      ) : (
        <Panel title="Floor analytics">
          <div className="row" style={{ gap: 8 }}>
            <AlertTriangle size={16} className="warn-text" />
            <span className="muted small">Analytics metrics unavailable for this site.</span>
          </div>
        </Panel>
      )}
    </div>
  );
}
