import { humanize, ZONE_META, type HandlingUnit, type InventoryRow, type SiteBoard } from "@corelogistics/contracts";
import { api, Empty, ErrorNote, MapLegend, Panel, Pill, Progress, qs, ScanButton, SiteMap, useApi, useFitMapCells, useNow, type MapLens } from "@corelogistics/ui";
import { lazy, Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";

const SiteMap3D = lazy(() => import("@corelogistics/ui").then((m) => ({ default: m.SiteMap3D })));

export function StockView({
  siteId,
  initialFilter = "",
  onClearInitialFilter,
}: {
  siteId: string;
  initialFilter?: string;
  onClearInitialFilter?: () => void;
}) {
  const inventory = useApi<InventoryRow[]>(`/warehouse/inventory${qs({ siteId })}`, {
    live: (e) => e.type.startsWith("hu.") || e.type.startsWith("putaway.") || e.type === "pick.done",
  });
  const board = useApi<SiteBoard>(`/sites/${siteId}/board`, {
    live: (e) => e.type.startsWith("hu.") || e.type.startsWith("putaway.") || e.type === "pick.done" || e.type === "layout.saved",
  });
  const [filter, setFilter] = useState(initialFilter);
  const [scan, setScan] = useState("");
  const [found, setFound] = useState<HandlingUnit | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lens, setLens] = useState<MapLens>("standard");
  const [view3D, setView3D] = useState(false);
  const now = useNow(30_000);

  useEffect(() => {
    if (initialFilter) {
      setFilter(initialFilter);
      onClearInitialFilter?.();
    }
  }, [initialFilter, onClearInitialFilter]);

  const totals = useMemo(() => {
    const m = new Map<string, { skuCode: string; skuName: string; zone: InventoryRow["zone"]; qty: number; bins: number }>();
    for (const r of inventory.data ?? []) {
      const t = m.get(r.skuId) ?? { skuCode: r.skuCode, skuName: r.skuName, zone: r.zone, qty: 0, bins: 0 };
      t.qty += r.qty;
      t.bins += 1;
      m.set(r.skuId, t);
    }
    return [...m.values()].sort((a, b) => a.skuCode.localeCompare(b.skuCode));
  }, [inventory.data]);

  const zoneSummary = useMemo(() => {
    const map = new Map<"A" | "B" | "C" | "H", { used: number; cap: number }>();
    for (const loc of board.data?.locations ?? []) {
      if (loc.kind !== "rack" || !loc.active || !loc.zone) continue;
      const cur = map.get(loc.zone) ?? { used: 0, cap: 0 };
      cur.used += loc.occupied;
      cur.cap += loc.capacity;
      map.set(loc.zone, cur);
    }
    return (["A", "B", "C", "H"] as const)
      .map((z) => ({ zone: z, ...(map.get(z) ?? { used: 0, cap: 0 }) }))
      .filter((z) => z.cap > 0);
  }, [board.data?.locations]);

  const f = filter.toLowerCase();
  const rows = (inventory.data ?? []).filter((r) => !f || `${r.skuCode} ${r.skuName} ${r.locationCode}`.toLowerCase().includes(f));
  const highlight = useMemo(() => (f ? rows.map((r) => r.locationId) : found?.locationId ? [found.locationId] : []), [f, rows, found]);

  const layout = board.data?.layout;
  const { ref: mapRef, cell } = useFitMapCells(layout?.cols ?? 0, layout?.rows ?? 0);

  return (
    <div className="three" style={{ "--three-cols": "360px minmax(0, 1fr) 380px" } as CSSProperties}>
      <div className="stack wh-stock-summary">
        <Panel title="Find a unit">
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setFound(await api.get<HandlingUnit>(`/warehouse/scan/${encodeURIComponent(scan)}`));
                setScanError(null);
              } catch (err) {
                setFound(null);
                setScanError((err as Error).message);
              }
            }}
          >
            <div style={{ display: "flex", gap: 6, flex: 1 }}>
              <input
                className="input scan-input"
                style={{ flex: 1 }}
                placeholder="HU-…"
                value={scan}
                onChange={(e) => setScan(e.target.value.toUpperCase())}
              />
              <ScanButton
                title="Scan handling unit barcode"
                onScan={async (code) => {
                  setScan(code.toUpperCase());
                  try {
                    setFound(await api.get<HandlingUnit>(`/warehouse/scan/${encodeURIComponent(code.toUpperCase())}`));
                    setScanError(null);
                  } catch (err) {
                    setFound(null);
                    setScanError((err as Error).message);
                  }
                }}
              />
            </div>
          </form>
          {scanError ? <p className="error-note">{scanError}</p> : null}
          {found ? (
            <dl className="kv" style={{ marginTop: 10 }}>
              <dt>Unit</dt>
              <dd className="mono">{found.code}</dd>
              <dt>Contents</dt>
              <dd>
                {found.qty} × {found.skuCode} {found.skuName}
              </dd>
              {found.lotNumber ? (
                <>
                  <dt>Lot / Batch</dt>
                  <dd className="mono">{found.lotNumber}</dd>
                </>
              ) : null}
              {found.expiryDate ? (
                <>
                  <dt>Expiry date</dt>
                  <dd>{found.expiryDate}</dd>
                </>
              ) : null}
              <dt>Status</dt>
              <dd>
                <Pill value={found.status} />
              </dd>
              <dt>Location</dt>
              <dd className="mono">{found.locationCode ?? "—"}</dd>
            </dl>
          ) : null}
        </Panel>

        {zoneSummary.length ? (
          <Panel title="Zone occupancy">
            <div className="wh-stock-zone-grid">
              {zoneSummary.map((z) => {
                const pct = z.cap > 0 ? Math.round((z.used / z.cap) * 100) : 0;
                return (
                  <div key={z.zone} className="wh-stock-zone-card">
                    <div className="row-between small">
                      <span className="strong">
                        <span className="zone-dot" style={{ background: ZONE_META[z.zone].color }} />
                        Zone {z.zone}
                      </span>
                      <span className="mono muted">{pct}%</span>
                    </div>
                    <Progress value={z.used} max={z.cap} tone={pct >= 90 ? "danger" : pct >= 75 ? "warn" : undefined} />
                    <span className="muted" style={{ fontSize: 10.5 }}>
                      {z.used}/{z.cap} HUs
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        ) : null}

        <Panel title="Stock by SKU" scroll className="grow">
          <ErrorNote error={inventory.error} />
          <div className="table-wrap">
            <table className="table">
              <tbody>
                {totals.map((t) => (
                  <tr key={t.skuCode} className="is-clickable" onClick={() => setFilter(t.skuCode)}>
                    <td>
                      {t.zone ? <span className="zone-dot" style={{ background: ZONE_META[t.zone].color }} /> : null}
                      <span className="strong">{t.skuCode}</span>
                      <div className="muted small">{t.skuName}</div>
                    </td>
                    <td className="right strong">{t.qty}</td>
                    <td className="right muted small">{t.bins} {t.bins === 1 ? "bin" : "bins"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel
        title="Occupancy"
        actions={
          <div className="wh-map-toolbar">
            <div className="segmented" role="tablist" aria-label="Occupancy map lens">
              {(["standard", "heat", "flow"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={!view3D && lens === m ? "is-on" : ""}
                  onClick={() => {
                    setView3D(false);
                    setLens(m);
                  }}
                >
                  {humanize(m)}
                </button>
              ))}
              <button type="button" className={view3D ? "is-on" : ""} onClick={() => setView3D((v) => !v)}>
                3D
              </button>
            </div>
            {!view3D ? <MapLegend kinds={["sort_lane", "staging", "rack"]} /> : null}
          </div>
        }
      >
        <ErrorNote error={board.error} />
        {board.data ? (
          view3D ? (
            <div className="map-wrap wh-map-wrap" style={{ position: "relative" }}>
              <Suspense fallback={<Empty>Loading 3D Occupancy Twin…</Empty>}>
                <SiteMap3D
                  layout={board.data.layout}
                  locations={board.data.locations}
                  lens={lens}
                  now={now}
                  highlight={highlight}
                  onCellClick={(_, locs) => {
                    const code = locs[0]?.code.replace(/-\d+$/, "");
                    if (code) setFilter(code);
                  }}
                />
              </Suspense>
            </div>
          ) : (
            <div className="map-wrap wh-map-wrap" ref={mapRef}>
              <SiteMap
                layout={board.data.layout}
                locations={board.data.locations}
                lens={lens}
                now={now}
                highlight={highlight}
                cellWidth={cell.w}
                cellHeight={cell.h}
                onCellClick={(_, locs) => {
                  const code = locs[0]?.code.replace(/-\d+$/, "");
                  if (code) setFilter(code);
                }}
              />
            </div>
          )
        ) : null}
      </Panel>

      <Panel
        title="Bin contents"
        scroll
        actions={
          <input className="input" style={{ width: 170, minHeight: 34 }} placeholder="Filter SKU or bin" value={filter} onChange={(e) => setFilter(e.target.value)} />
        }
      >
        {rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Bin</th>
                  <th>SKU</th>
                  <th className="right">Qty</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.locationId}-${r.skuId}`}>
                    <td className="mono strong">{r.locationCode}</td>
                    <td>
                      {r.skuCode} <span className="muted small">{r.skuName}</span>
                      {r.earliestExpiry ? (
                        <div className="muted small">Exp: {r.earliestExpiry}</div>
                      ) : null}
                    </td>
                    <td className="right">
                      <span>{r.qty}</span>
                      {r.expiredQty ? (
                        <div className="pill tone-bad" style={{ fontSize: 10, marginTop: 2, display: "inline-block" }}>{r.expiredQty} exp</div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No stock matches</Empty>
        )}
      </Panel>
    </div>
  );
}
