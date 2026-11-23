import type { Location, Order, PickTask, ReleaseResult, ScanEntryMethod } from "@corelogistics/contracts";
import {
  api,
  classifyConfirmError,
  Empty,
  ErrorNote,
  Field,
  fmtDateTime,
  fromLocalInput,
  fromNow,
  Modal,
  newConfirmRequestId,
  Panel,
  Pill,
  Progress,
  qs,
  ScanButton,
  toLocalInput,
  useAction,
  useApi,
  type ConfirmFailure,
  type Refs,
} from "@corelogistics/ui";
import { useEffect, useState, type CSSProperties } from "react";

export function PickView({ siteId, refs, canOverride = false }: { siteId: string; refs: Refs; canOverride?: boolean }) {
  const orders = useApi<Order[]>(`/outbound/orders${qs({ siteId, status: "open,picking,picked,staged" })}`, {
    live: (e) => e.type.startsWith("order.") || e.type === "pick.done",
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const order = orders.data?.find((o) => o.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId && orders.data?.length) setSelectedId((orders.data.find((o) => o.status !== "staged") ?? orders.data[0]!).id);
  }, [orders.data, selectedId]);

  return (
    <div className="split" style={{ "--split-cols": "340px minmax(0, 1fr)" } as CSSProperties}>
      <Panel title="Orders" scroll actions={<button className="btn btn-ghost btn-sm" onClick={() => setCreating(true)}>New order</button>}>
        <ErrorNote error={orders.error} />
        {orders.data?.length ? (
          <div className="list">
            {orders.data.map((o) => {
              const total = o.lines.reduce((n, l) => n + l.qty, 0);
              const picked = o.lines.reduce((n, l) => n + l.pickedQty, 0);
              const late = Date.parse(o.dueAt) < Date.now() && o.status !== "staged";
              return (
                <button key={o.id} className={`item${o.id === selectedId ? " is-selected" : ""}${late ? " is-alert" : ""}`} onClick={() => setSelectedId(o.id)}>
                  <div className="row-between">
                    <span className="item-title">{o.code}</span>
                    <Pill value={o.status} />
                  </div>
                  <div className="item-meta">
                    {refs.siteName(o.customerSiteId)} · due {fromNow(o.dueAt)}
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <Progress value={picked} max={total} tone={picked >= total ? "ok" : undefined} />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <Empty>No orders to work</Empty>
        )}
      </Panel>
      {order ? <OrderPanel key={order.id} order={order} refs={refs} canOverride={canOverride} /> : <Panel title="Order"><Empty>Select an order</Empty></Panel>}
      {creating ? (
        <NewOrder
          siteId={siteId}
          refs={refs}
          onClose={() => setCreating(false)}
          onCreated={(o) => {
            setCreating(false);
            setSelectedId(o.id);
            void orders.reload();
          }}
        />
      ) : null}
    </div>
  );
}

function OrderPanel({ order, refs, canOverride }: { order: Order; refs: Refs; canOverride: boolean }) {
  const picks = useApi<PickTask[]>(`/outbound/picks${qs({ orderId: order.id })}`, {
    live: (e) => e.type.startsWith("order.") || e.type === "pick.done",
  });
  const staging = useApi<Location[]>(`/sites/${order.siteId}/locations${qs({ kind: "staging" })}`, { live: false });
  const { busy, run } = useAction();
  const [shortages, setShortages] = useState<ReleaseResult["shortages"]>([]);
  const [stageAt, setStageAt] = useState("");
  const open = (picks.data ?? []).filter((p) => p.status === "open");
  const done = (picks.data ?? []).filter((p) => p.status === "done");
  const totalOrdered = order.lines.reduce((n, l) => n + l.qty, 0);
  const totalPicked = order.lines.reduce((n, l) => n + l.pickedQty, 0);
  const fulfillmentPct = totalOrdered > 0 ? Math.min(100, Math.round((totalPicked / totalOrdered) * 100)) : 0;

  return (
    <div className="stack wh-detail-stack">
      <Panel title={`${order.code} → ${refs.siteName(order.customerSiteId)}`} actions={<Pill value={order.status} />}>
        <div className="stack">
          <div className="wh-kpi-strip">
            <div className="wh-kpi-item">
              <span className="wh-kpi-label">Ordered</span>
              <span className="wh-kpi-val">{totalOrdered}</span>
              <span className="wh-kpi-unit">units</span>
            </div>
            <div className="wh-kpi-item">
              <span className="wh-kpi-label">Picked</span>
              <span className="wh-kpi-val" style={{ color: totalPicked >= totalOrdered && totalOrdered > 0 ? "var(--ok)" : undefined }}>
                {totalPicked}
              </span>
              <span className="wh-kpi-unit">units</span>
            </div>
            <div className="wh-kpi-item">
              <span className="wh-kpi-label">Open Picks</span>
              <span className="wh-kpi-val">{open.length}</span>
              <span className="wh-kpi-unit">tasks left</span>
            </div>
            <div className="wh-kpi-item">
              <span className="wh-kpi-label">Fulfillment</span>
              <span className="wh-kpi-val">{fulfillmentPct}%</span>
              <span className="wh-kpi-unit">complete</span>
            </div>
          </div>
          <p className="muted small">Due {fmtDateTime(order.dueAt)}</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="right">Ordered</th>
                  <th className="right">Picked</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="strong">{l.skuCode}</span> <span className="muted small">{l.skuName}</span>
                    </td>
                    <td className="right">{l.qty}</td>
                    <td className={`right ${l.pickedQty >= l.qty ? "" : "warn-text"}`}>{l.pickedQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shortages.length ? (
            <div className="callout tone-warn">
              Short on stock: {shortages.map((s) => `${s.skuCode} (${s.missing} missing)`).join(", ")}. Picks were created for what is available.
            </div>
          ) : null}
          {order.status === "open" ? (
            <button
              className="btn btn-primary btn-lg"
              disabled={busy}
              onClick={async () => {
                const r = await run(() => api.post<ReleaseResult>(`/outbound/orders/${order.id}/release`), (x) => `${x.tasks.length} pick tasks created`);
                if (r) setShortages(r.shortages);
              }}
            >
              Release to floor (allocate FEFO / FIFO)
            </button>
          ) : null}
          {order.status === "picked" ? (
            <div className="row">
              <select className="select grow" value={stageAt} onChange={(e) => setStageAt(e.target.value)}>
                <option value="">First free staging lane</option>
                {(staging.data ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-primary btn-lg"
                disabled={busy}
                onClick={() => run(() => api.post<Order>(`/outbound/orders/${order.id}/stage`, { locationId: stageAt || undefined }), `${order.code} staged`)}
              >
                Stage {order.huCount} units
              </button>
            </div>
          ) : null}
          {order.status === "staged" ? <p className="small">Staged and waiting for a shipment. Build one on the Load tab.</p> : null}
        </div>
      </Panel>

      {open.length ? (
        <Panel title={`Pick list (${open.length})`}>
          <div className="list">
            {open.map((p) => (
              <PickRow key={p.id} task={p} busy={busy} run={run} canOverride={canOverride} />
            ))}
          </div>
        </Panel>
      ) : null}

      {done.length ? (
        <Panel title={`Done (${done.length})`}>
          <div className="table-wrap">
            <table className="table">
              <tbody>
                {done.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.fromLocationCode}</td>
                    <td>
                      {p.qty} × {p.skuCode}
                    </td>
                    <td className="muted small">
                      {p.actor ?? ""} {fromNow(p.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

function PickRow({
  task,
  busy,
  run,
  canOverride,
}: {
  task: PickTask;
  busy: boolean;
  run: ReturnType<typeof useAction>["run"];
  canOverride: boolean;
}) {
  const [code, setCode] = useState("");
  const [method, setMethod] = useState<ScanEntryMethod>("keyboard");
  const [detected, setDetected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [requestId, setRequestId] = useState(newConfirmRequestId);
  const [failure, setFailure] = useState<ConfirmFailure | null>(null);

  const submit = (override: boolean) =>
    run(async () => {
      try {
        const result = await api.post(`/outbound/picks/${task.id}/confirm`, {
          mode: override ? "override" : "match",
          requestId,
          entryMethod: method,
          huBarcode: code.trim() || undefined,
          ...(override ? { reason: reason.trim() } : {}),
        });
        setCode("");
        setDetected(null);
        setReason("");
        setFailure(null);
        setRequestId(newConfirmRequestId());
        return result;
      } catch (err) {
        setFailure(classifyConfirmError(err));
        throw err;
      }
    }, `Stock confirmed: ${task.qty} × ${task.skuCode}`);

  return (
    <div className="item">
      <div className="row-between">
        <div>
          <span className="mono strong" style={{ fontSize: 22 }}>{task.fromLocationCode}</span>
          <div className="item-meta">
            Take <strong>{task.qty}</strong> × {task.skuCode} {task.skuName} from <span className="mono">{task.fromHuCode}</span>
          </div>
          {(task.lotNumber || task.expiryDate) ? (
            <div className="row gap-sm" style={{ marginTop: 4 }}>
              {task.lotNumber ? <span className="pill">Lot: {task.lotNumber}</span> : null}
              {task.expiryDate ? <span className="pill tone-warn">Exp: {task.expiryDate}</span> : null}
            </div>
          ) : null}
        </div>
      </div>
      <label className="small" htmlFor={`pick-${task.id}`} style={{ display: "block", marginTop: 8 }}>
        Pallet barcode
      </label>
      <div className="row" style={{ marginTop: 4 }}>
        <input
          id={`pick-${task.id}`}
          className="input scan-input grow"
          value={code}
          autoComplete="off"
          onChange={(event) => {
            setCode(event.target.value);
            setMethod("keyboard");
            setDetected(null);
          }}
        />
        <ScanButton
          title="Scan pallet barcode"
          onScan={(scanned, via) => {
            setCode(scanned);
            setMethod(via === "manual" ? "manual" : "camera");
            setDetected(scanned);
          }}
        />
        <button className="btn btn-primary" disabled={busy || !code.trim()} onClick={() => void submit(false)}>
          Confirm pick
        </button>
      </div>
      {detected ? <p className="small">Code detected: <span className="mono">{detected}</span>. Stock is not confirmed until you submit.</p> : null}
      {failure ? (
        <div className="error-note" role="alert" style={{ marginTop: 8 }}>
          <strong>{failure.title}.</strong> {failure.message}
          {failure.retry ? (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} disabled={busy} onClick={() => void submit(false)}>
              Retry same request
            </button>
          ) : null}
        </div>
      ) : null}
      {canOverride ? (
        <div className="row" style={{ marginTop: 8 }}>
          <input className="input grow" placeholder="Tower reason for bypassing the label" value={reason} onChange={(event) => setReason(event.target.value)} />
          <button className="btn btn-ghost" disabled={busy || reason.trim().length < 3} onClick={() => void submit(true)}>
            Tower review
          </button>
        </div>
      ) : null}
    </div>
  );
}

function NewOrder({ siteId, refs, onClose, onCreated }: { siteId: string; refs: Refs; onClose: () => void; onCreated: (o: Order) => void }) {
  const { busy, run } = useAction();
  const customers = (refs.sites ?? []).filter((s) => s.kind === "customer");
  const [customer, setCustomer] = useState(customers[0]?.id ?? "");
  const [due, setDue] = useState(toLocalInput(Date.now() + 6 * 3600_000));
  const [lines, setLines] = useState<Array<{ skuId: string; qty: number }>>([{ skuId: refs.skus?.[0]?.id ?? "", qty: 1 }]);

  return (
    <Modal title="New order" onClose={onClose}>
      <div className="form">
        <div className="form-2">
          <Field label="Customer">
            <select className="select" value={customer} onChange={(e) => setCustomer(e.target.value)}>
              {customers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due">
            <input className="input" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>
        {lines.map((l, i) => (
          <div key={i} className="row">
            <select className="select grow" value={l.skuId} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, skuId: e.target.value } : x)))}>
              {(refs.skus ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
            <input
              className="input"
              style={{ width: 90 }}
              type="number"
              min={1}
              value={l.qty}
              onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))}
            />
            <button className="btn btn-ghost btn-sm" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
              Remove
            </button>
          </div>
        ))}
        <button className="btn btn-ghost btn-sm" onClick={() => setLines([...lines, { skuId: refs.skus?.[0]?.id ?? "", qty: 1 }])}>
          Add line
        </button>
        <button
          className="btn btn-primary"
          disabled={busy || !customer || lines.some((l) => !l.skuId)}
          onClick={async () => {
            const o = await run(
              () => api.post<Order>("/outbound/orders", { siteId, customerSiteId: customer, dueAt: fromLocalInput(due), lines }),
              (x) => `${x.code} created`,
            );
            if (o) onCreated(o);
          }}
        >
          Create order
        </button>
      </div>
    </Modal>
  );
}
