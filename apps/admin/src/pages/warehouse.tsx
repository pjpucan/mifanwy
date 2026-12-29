import { useState } from "react"
import { Field, Loading, Page, Problem, Status, useApi, useSend } from "../lib.tsx"

/** The admin page of the warehouse add-on. */
export function Warehouse() {
  const found = useApi("/warehouse")
  const send = useSend()
  const [code, setCode] = useState("")
  const [f, setF] = useState({ bin_id: "", sku: "", quantity: "" })
  const w = found.data
  const post = (path: string, body: unknown, onSuccess?: () => void) => send.mutate({ path: `/warehouse${path}`, body }, { onSuccess })
  return (
    <Page title="Warehouse">
      <Loading of={found} />
      <Problem error={send.error} />
      {w && <>
        {w.waiting.length > 0 && (
          <section className="card p-4">
            <h2 className="mb-2 font-semibold">Waiting for a pick list</h2>
            {w.waiting.map((o: any) => (
              <div key={o.id} className="flex items-center justify-between py-1.5">
                <span>Order #{o.number}, {o.units} {o.units === 1 ? "unit" : "units"}</span>
                <button className="btn-quiet" disabled={send.isPending} onClick={() => post("/pick-lists", { order_id: o.id })}>Make pick list</button>
              </div>
            ))}
          </section>
        )}
        <section className="card">
          <h2 className="border-b border-line px-4 py-3 font-semibold">Pick lists</h2>
          {w.pick_lists.length === 0 && <p className="px-4 py-6 text-soft">None yet. One is made for each confirmed order when the bins have enough.</p>}
          {w.pick_lists.map((list: any) => (
            <div key={list.id} className="border-b border-line px-4 py-3 last:border-0">
              <div className="mb-1 flex items-center gap-2 font-medium">Order #{list.order_number} <Status value={list.status} /></div>
              {list.lines.map((l: any) => (
                <div key={l.id} className="flex items-center gap-3 py-1">
                  <span className="min-w-16 font-semibold">{l.bin_code}</span>
                  <span className="grow">{l.quantity} × {l.title} <span className="text-soft">{l.sku}</span></span>
                  {l.picked ? <Status value="picked" /> : list.status === "open" && (
                    <button className="btn" disabled={send.isPending} onClick={() => post(`/pick-lines/${l.id}/pick`, {})}>Pick</button>
                  )}
                </div>
              ))}
            </div>
          ))}
        </section>
        <form className="card grid items-end gap-3 p-4 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); post("/receive", { ...f, quantity: Number(f.quantity) }, () => setF({ ...f, quantity: "" })) }}>
          <h2 className="font-semibold sm:col-span-4">Receive stock</h2>
          <Field label="Bin">{(id) => (
            <select id={id} className="field" value={f.bin_id} onChange={(e) => setF({ ...f, bin_id: e.target.value })}>
              <option value="">Choose a bin</option>
              {w.bins.map((b: any) => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
          )}</Field>
          <Field label="SKU">{(id) => <input id={id} className="field" value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} />}</Field>
          <Field label="Quantity">{(id) => <input id={id} className="field" inputMode="numeric" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />}</Field>
          <button className="btn" disabled={!f.bin_id || !f.sku.trim() || !/^[1-9]\d*$/.test(f.quantity) || send.isPending}>Receive</button>
        </form>
        <section className="card overflow-x-auto">
          <form className="flex flex-wrap items-center gap-2 px-4 py-3" onSubmit={(e) => { e.preventDefault(); post("/bins", { code }, () => setCode("")) }}>
            <h2 className="grow font-semibold">Bins</h2>
            <input aria-label="New bin code" className="field w-40" placeholder="New bin, e.g. A-01" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn-quiet" disabled={!code.trim() || send.isPending}>Add bin</button>
          </form>
          {w.bins.length > 0 && (
            <table className="table border-t border-line">
              <thead><tr><th>Bin</th><th>SKU</th><th className="text-right">In bin</th><th className="text-right">Promised to orders</th></tr></thead>
              <tbody>
                {w.bins.flatMap((b: any) => (b.stock.length ? b.stock : [null]).map((s: any) => (
                  <tr key={b.id + s?.sku}><td className="font-semibold">{b.code}</td><td>{s?.sku ?? "Empty"}</td><td className="text-right">{s?.quantity ?? 0}</td><td className="text-right">{s?.allocated ?? 0}</td></tr>
                )))}
              </tbody>
            </table>
          )}
        </section>
      </>}
    </Page>
  )
}
