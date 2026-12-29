import { useState } from "react"
import { Empty, Field, Loading, type Me, money, Page, parseMoney, Problem, Status, useApi, useSend } from "../lib.tsx"

const blank = { code: "", kind: "percent", value: "", min: "", starts: "", ends: "", limit: "", once: false }
const day = (date: string) => new Date(date).toLocaleDateString()

export function Discounts({ me }: { me: Me }) {
  const list = useApi("/discounts")
  const send = useSend()
  const [f, setF] = useState(blank)
  const set = (key: "code" | "kind" | "value" | "min" | "starts" | "ends" | "limit") => (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value })
  const value = f.kind === "free_shipping" ? 0 : f.kind === "percent" ? (/^\d{1,3}(\.\d{1,2})?$/.test(f.value) ? Math.round(Number(f.value) * 100) : null) : parseMoney(f.value, me.currency)
  const min = f.min ? parseMoney(f.min, me.currency) : undefined
  const ready = f.code.trim() && value !== null && min !== null && /^\d*$/.test(f.limit)
  const gives = (d: any) => (d.kind === "percent" ? `${d.value / 100}% off` : d.kind === "amount" ? `${money(d.value, d.currency)} off` : "Free delivery")
  const state = (d: any) => {
    const now = new Date()
    if (!d.active) return "turned off"
    if (d.ends_at && new Date(d.ends_at) <= now) return "ended"
    if (d.usage_limit && d.uses >= d.usage_limit) return "used up"
    return d.starts_at && new Date(d.starts_at) > now ? "not started" : "active"
  }
  const rules = (d: any) => [
    d.min_subtotal && `From ${money(d.min_subtotal, d.currency)}`, d.once_per_buyer && "Once per buyer",
    d.starts_at && `Starts ${day(d.starts_at)}`, d.ends_at && `Ends ${day(d.ends_at)}`,
  ].filter(Boolean).join(". ")
  return (
    <Page title="Discount codes">
      <Problem error={send.error} />
      <Loading of={list} />
      {list.data && (list.data.discounts.length === 0 ? <Empty>No codes yet. Make your first one below.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Code</th><th>Gives</th><th>Status</th><th className="text-right">Used</th><th className="text-right">Discount given</th><th className="text-right">Sales with it</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{list.data.discounts.map((d: any) => (
              <tr key={d.id}>
                <td className="font-medium">{d.code}</td>
                <td>{gives(d)}{rules(d) && <div className="text-sm text-soft">{rules(d)}</div>}</td>
                <td><Status value={state(d)} /></td>
                <td className="text-right whitespace-nowrap">{d.uses}{d.usage_limit && ` of ${d.usage_limit}`}</td>
                <td className="text-right">{money(d.given, d.currency)}</td><td className="text-right">{money(d.sales, d.currency)}</td>
                <td className="text-right whitespace-nowrap"><button className="btn-quiet py-1" aria-label={`Turn ${d.active ? "off" : "on"} ${d.code}`} disabled={send.isPending} onClick={() => send.mutate({ method: "PATCH", path: `/discounts/${d.id}`, body: { active: !d.active } })}>{d.active ? "Turn off" : "Turn on"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      <form className="card space-y-4 p-4" onSubmit={(e) => {
        e.preventDefault()
        // Dates are whole days where the seller is, so a code still works on its last day.
        const at = (date: string, time: string) => (date ? new Date(`${date}T${time}`).toISOString() : undefined)
        send.mutate({ path: "/discounts", body: {
          code: f.code, kind: f.kind, value, min_subtotal: min, starts_at: at(f.starts, "00:00:00"), ends_at: at(f.ends, "23:59:59"),
          usage_limit: f.limit ? Number(f.limit) : undefined, once_per_buyer: f.once,
        } }, { onSuccess: () => setF(blank) })
      }}>
        <h2 className="font-semibold">Make a code</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Code" hint="Letters, numbers and dashes.">{(id) => <input id={id} className="field uppercase" maxLength={30} autoComplete="off" value={f.code} onChange={set("code")} />}</Field>
          <Field label="What it gives">{(id) => (
            <select id={id} className="field" value={f.kind} onChange={set("kind")}>
              <option value="percent">A percentage off</option><option value="amount">An amount off</option><option value="free_shipping">Free delivery</option>
            </select>
          )}</Field>
          {f.kind !== "free_shipping" && <Field label={f.kind === "percent" ? "Percent off" : `Amount off (${me.currency.toUpperCase()})`}>{(id) => <input id={id} className="field" inputMode="decimal" value={f.value} onChange={set("value")} />}</Field>}
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Smallest order (optional)">{(id) => <input id={id} className="field" inputMode="decimal" value={f.min} onChange={set("min")} />}</Field>
          <Field label="First day (optional)">{(id) => <input id={id} type="date" className="field" value={f.starts} onChange={set("starts")} />}</Field>
          <Field label="Last day (optional)">{(id) => <input id={id} type="date" className="field" value={f.ends} onChange={set("ends")} />}</Field>
          <Field label="Total uses (optional)">{(id) => <input id={id} className="field" inputMode="numeric" value={f.limit} onChange={set("limit")} />}</Field>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={f.once} onChange={(e) => setF({ ...f, once: e.target.checked })} /> Each buyer can use it once, checked by email</label>
        <p className="text-soft">Codes do not work together with company prices. Vendors are still paid their share of the full price.</p>
        <button className="btn" disabled={!ready || send.isPending}>Make the code</button>
      </form>
    </Page>
  )
}
