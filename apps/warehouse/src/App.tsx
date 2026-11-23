import type { AnalyticsSummary, HandlingUnit, Order, PutawayTask, Receipt, Shipment } from "@corelogistics/contracts";
import { ActorBadge, Empty, LoginPage, NudgeBanner, qs, Shell, SitePicker, Tabs, useApi, useAuth, useLocalState, useRefs } from "@corelogistics/ui";
import { BarChart3 } from "lucide-react";
import { lazy, Suspense, useCallback, useState } from "react";
import { ReceiveView } from "./ReceiveView";

const SortView = lazy(() => import("./SortView").then((m) => ({ default: m.SortView })));
const PutawayView = lazy(() => import("./PutawayView").then((m) => ({ default: m.PutawayView })));
const PickView = lazy(() => import("./PickView").then((m) => ({ default: m.PickView })));
const ShipView = lazy(() => import("./ShipView").then((m) => ({ default: m.ShipView })));
const StockView = lazy(() => import("./StockView").then((m) => ({ default: m.StockView })));
const FloorAnalyticsView = lazy(() => import("./FloorAnalyticsView").then((m) => ({ default: m.FloorAnalyticsView })));

type View = "receive" | "sort" | "putaway" | "pick" | "ship" | "stock" | "analytics";

export default function App() {
  const { user, ready, needsSetup, signIn, register, setup, signOut } = useAuth("warehouse");
  const refs = useRefs(Boolean(user));
  const [view, setView] = useLocalState<View>("wh.view", "receive");
  const [siteId, setSiteIdRaw] = useLocalState<string | null>("wh.site", null);
  const [stockFilter, setStockFilter] = useState("");
  const setSiteId = useCallback((id: string) => setSiteIdRaw(id), [setSiteIdRaw]);

  const activeSite = user && siteId ? siteId : null;
  const receipts = useApi<Receipt[]>(activeSite ? `/warehouse/receipts${qs({ siteId: activeSite, status: "open" })}` : null, {
    live: (e) => e.type.startsWith("receipt.") || e.type === "hu.received" || e.type === "dock.assigned",
  });
  const sortQueue = useApi<HandlingUnit[]>(activeSite ? `/warehouse/hus${qs({ siteId: activeSite, status: "received" })}` : null, {
    live: (e) => e.type === "hu.received" || e.type === "hu.sorted",
  });
  const putaway = useApi<PutawayTask[]>(activeSite ? `/warehouse/putaway${qs({ siteId: activeSite, status: "open" })}` : null, {
    live: (e) => e.type.startsWith("putaway.") || e.type === "hu.sorted",
  });
  const orders = useApi<Order[]>(activeSite ? `/outbound/orders${qs({ siteId: activeSite, status: "open,picking,picked" })}` : null, {
    live: (e) => e.type.startsWith("order.") || e.type === "pick.done",
  });
  const shipments = useApi<Shipment[]>(activeSite ? `/outbound/shipments${qs({ siteId: activeSite, status: "planning,loading,loaded" })}` : null, {
    live: (e) => e.type.startsWith("shipment.") || e.type === "hu.loaded" || e.type === "dock.assigned",
  });
  const summary = useApi<AnalyticsSummary>(activeSite ? `/analytics/summary${qs({ siteId: activeSite, days: 7 })}` : null, {
    intervalMs: 60_000,
    live: (e) =>
      e.type.startsWith("receipt.") ||
      e.type.startsWith("hu.") ||
      e.type.startsWith("putaway.") ||
      e.type.startsWith("order.") ||
      e.type.startsWith("shipment.") ||
      e.type === "pick.done" ||
      e.type.startsWith("dock."),
  });

  if (!ready) return null;
  if (!user) return <LoginPage onSubmit={signIn} onRegister={register} onSetup={setup} needsSetup={needsSetup} defaultRole="warehouse" />;

  const s = summary.data;
  const totalCap = s?.capacityByZone.reduce((acc, z) => acc + z.capacity, 0) ?? 0;
  const totalUsed = s?.capacityByZone.reduce((acc, z) => acc + z.used, 0) ?? 0;
  const rackOccupancyPct = totalCap > 0 ? Math.round((totalUsed / totalCap) * 100) : 0;
  const totalDocks = s?.docks.length ?? 0;
  const busyDocks = s?.docks.filter((d) => Boolean(d.activeSince)).length ?? 0;
  const fefoAlerts = (s?.risk.expiredCount ?? 0) + (s?.risk.expiringSoonCount ?? 0);

  return (
    <Shell
      mark="WH"
      title="CoreLogistics"
      role="Warehouse floor"
      tone="floor"
      onSwitchRole={() => void signOut()}
      center={
        <Tabs<View>
          value={view}
          onChange={setView}
          options={[
            { id: "receive", label: "Receive", badge: receipts.data?.length },
            { id: "sort", label: "Sort" },
            { id: "putaway", label: "Putaway", badge: putaway.data?.length },
            { id: "pick", label: "Pick & stage", badge: orders.data?.length },
            { id: "ship", label: "Load", badge: shipments.data?.length },
            { id: "stock", label: "Stock" },
            { id: "analytics", label: "Analytics" },
          ]}
        />
      }
      right={
        <>
          <SitePicker sites={refs.sites} value={siteId} onChange={setSiteId} kinds={["warehouse", "depot"]} />
          <ActorBadge placeholder="Worker name" />
        </>
      }
    >
      {siteId ? (
        <div className="wh wh-desk-shell">
          <NudgeBanner role="warehouse" siteId={siteId} />

          <div className="wh-command-strip">
            <div className="wh-cmd-kpi-row">
              <button
                type="button"
                className={`wh-cmd-kpi-card${view === "receive" || view === "sort" ? " is-active" : ""}`}
                onClick={() => setView((sortQueue.data?.length ?? 0) > 0 ? "sort" : "receive")}
              >
                <span className="wh-cmd-kpi-label">INBOUND &amp; SORT</span>
                <strong className="wh-cmd-kpi-val mono">
                  {receipts.data?.length ?? 0} rcv · {sortQueue.data?.length ?? 0} sort
                </strong>
                <span className="wh-cmd-kpi-sub">
                  {sortQueue.data?.length ? `${sortQueue.data.length} HUs waiting lane` : "Receiving bays"}
                </span>
              </button>

              <button
                type="button"
                className={`wh-cmd-kpi-card${view === "putaway" ? " is-active" : ""}`}
                onClick={() => setView("putaway")}
              >
                <span className="wh-cmd-kpi-label">PUTAWAY &amp; RACKS</span>
                <strong className="wh-cmd-kpi-val mono">
                  {putaway.data?.length ?? 0} tasks · {rackOccupancyPct}%
                </strong>
                <span className="wh-cmd-kpi-sub">
                  {totalCap > 0 ? `${totalUsed} / ${totalCap} bin slots used` : "Floor storage"}
                </span>
              </button>

              <button
                type="button"
                className={`wh-cmd-kpi-card${view === "pick" || view === "ship" ? " is-active" : ""}`}
                onClick={() => setView("pick")}
              >
                <span className="wh-cmd-kpi-label">PICK &amp; OUTBOUND</span>
                <strong className="wh-cmd-kpi-val mono">
                  {orders.data?.length ?? 0} ord · {shipments.data?.length ?? 0} shp
                </strong>
                <span className="wh-cmd-kpi-sub">
                  {s?.openWork.picks ? `${s.openWork.picks} open pick lines` : "Outbound queue"}
                </span>
              </button>

              <button
                type="button"
                className={`wh-cmd-kpi-card${fefoAlerts > 0 ? " is-alert" : ""}${view === "analytics" ? " is-active" : ""}`}
                onClick={() => setView("analytics")}
              >
                <span className="wh-cmd-kpi-label">DOCKS &amp; FEFO</span>
                <strong className="wh-cmd-kpi-val mono" style={fefoAlerts > 0 ? { color: "var(--danger)" } : undefined}>
                  {busyDocks}/{totalDocks} docks · {fefoAlerts} alert{fefoAlerts === 1 ? "" : "s"}
                </strong>
                <span className="wh-cmd-kpi-sub">
                  {s?.risk.expiredCount ? `${s.risk.expiredCount} expired · ${s.risk.expiringSoonCount} ≤14d` : "Cold-chain & expiry watch"}
                </span>
              </button>
            </div>

            <div className="wh-cmd-controls">
              <button
                type="button"
                className={`btn btn-sm ${view === "analytics" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setView(view === "analytics" ? "receive" : "analytics")}
              >
                <BarChart3 size={14} /> Floor Analytics
              </button>
            </div>
          </div>

          <div className="wh-stage-body">
            <Suspense fallback={<div className="page"><Empty>Loading…</Empty></div>}>
              {view === "receive" ? <ReceiveView siteId={siteId} refs={refs} onSort={() => setView("sort")} /> : null}
              {view === "sort" ? <SortView siteId={siteId} refs={refs} onPutaway={() => setView("putaway")} /> : null}
              {view === "putaway" ? <PutawayView siteId={siteId} canOverride={user.role === "tower"} /> : null}
              {view === "pick" ? <PickView siteId={siteId} refs={refs} canOverride={user.role === "tower"} /> : null}
              {view === "ship" ? <ShipView siteId={siteId} refs={refs} /> : null}
              {view === "stock" ? <StockView siteId={siteId} initialFilter={stockFilter} onClearInitialFilter={() => setStockFilter("")} /> : null}
              {view === "analytics" ? (
                <FloorAnalyticsView
                  siteId={siteId}
                  onSelectView={(next) => setView(next)}
                  onLocateStock={(q) => {
                    setStockFilter(q);
                    setView("stock");
                  }}
                />
              ) : null}
            </Suspense>
          </div>
        </div>
      ) : null}
    </Shell>
  );
}
