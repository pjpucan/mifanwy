import { useState } from "react"
import { orderPanels } from "../addons.tsx"
import { Empty, Loading, money, Page, Problem, Status, useApi, useSend } from "../lib.tsx"

export function Orders() {
  const list = useApi("/orders")
  return (
    <Page title="Orders">
      <Loading of={list} />
      {list.data && (list.data.orders.length === 0 ? <Empty>No orders yet. They appear here as soon as a shopper checks out.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Order</th><th>Buyer</th><th>Status</th><th>Payment</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {list.data.orders.map((o: any) => (
                <tr key={o.id}>
                  <td><a className="font-medium link" href={`#/orders/${o.id}`}>#{o.number}</a></td>
                  <td>{o.email ?? "Walk-in buyer"}</td><td><Status value={o.status} /></td><td><Status value={o.payment_status} /></td>
                  <td className="text-right">{money(o.total, o.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </Page>
  )
}

export function OrderDetail({ id }: { id: string }) {
  const found = useApi(`/orders/${id}`)
  const send = useSend()
  const [tracking, setTracking] = useState("")
  const [asking, setAsking] = useState(false)
  const [restock, setRestock] = useState(true)
  const o = found.data?.order
  if (!o) return <Page title="Order" back={["orders", "orders"]}><Loading of={found} /></Page>
  const a = o.shipping_address
  const act = (what: string, body?: unknown) => send.mutate({ path: `/orders/${id}/${what}`, body }, { onSettled: () => setAsking(false) })
  const refundDue = o.status === "canceled" && o.payment_status === "paid"
  return (
    <Page title={`Order #${o.number}`} back={["orders", "orders"]} actions={<><Status value={o.status} /><Status value={o.payment_status} /></>}>
      <Problem error={send.error} />
      {refundDue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-100 px-4 py-3 text-amber-900">
          <p>This order was canceled but it is paid. The buyer needs a refund.</p>
          <button className="btn" disabled={send.isPending} onClick={() => act("cancel")}>Refund {money(o.total, o.currency)}</button>
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Item</th><th>SKU</th><th className="text-right">Quantity</th><th className="text-right">Each</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {o.lines.map((l: any) => (
              <tr key={l.id}>
                <td>
                  <span className="font-medium">{l.title}</span> <span className="text-soft">{Object.values(l.options).join(", ")}</span>
                  {l.customization_summary && <div className="text-sm text-soft">{l.customization_summary}</div>}
                </td>
                <td className="text-soft">{l.sku}</td><td className="text-right">{l.quantity}</td>
                <td className="text-right">{money(l.unit_price + l.customization_unit_price, o.currency)}</td>
                <td className="text-right">{money(l.total, o.currency)}</td>
              </tr>
            ))}
            {o.discount_code && <tr><td colSpan={4} className="text-right text-soft">Discount code {o.discount_code}</td><td className="text-right">{o.discount ? `-${money(o.discount, o.currency)}` : "Free delivery"}</td></tr>}
            <tr><td colSpan={4} className="text-right text-soft">{o.shipping_name ? `${o.shipping_name} delivery` : "No delivery"}</td><td className="text-right">{money(o.shipping, o.currency)}</td></tr>
            <tr className="font-semibold"><td colSpan={4} className="text-right">Total</td><td className="text-right">{money(o.total, o.currency)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-2 font-semibold">{a ? "Deliver to" : "Taken at the counter"}</h2>
          {a && <address className="not-italic leading-relaxed">
            {a.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{a.city} {a.region} {a.postal_code}<br />{a.country}<br />
            {a.phone && <>{a.phone}<br /></>}{o.email}
          </address>}
          <p className="mt-2 text-soft">Sold through {o.channel}{o.external_reference && `, order ${o.external_reference}`}</p>
          {o.tracking && <p className="mt-2">Tracking: {o.tracking}</p>}
        </section>
        {(o.status === "confirmed" || o.status === "pending" || o.payment_status === "on_terms" || o.payment_status === "on_delivery") && o.status !== "canceled" && (
          <section className="card space-y-3 p-4">
            <h2 className="font-semibold">Next step</h2>
            {o.payment_status === "on_terms" && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>Invoice due {new Date(o.due_at).toLocaleDateString()}</p>
                <button className="btn-quiet" disabled={send.isPending} onClick={() => act("paid")}>Invoice was paid</button>
              </div>
            )}
            {o.payment_status === "on_delivery" && o.status === "confirmed" && <p>The courier collects {money(o.total, o.currency)} in cash.</p>}
            {o.payment_status === "on_delivery" && o.status === "shipped" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>Did the courier hand over {money(o.total, o.currency)}?</p>
                  <button className="btn" disabled={send.isPending} onClick={() => act("paid")}>Cash received</button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Put the items back in stock</label>
                  <button className="btn-quiet" disabled={send.isPending} onClick={() => act("returned", { restock })}>Buyer refused, parcel is back</button>
                </div>
              </>
            )}
            {o.status === "confirmed" && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act("ship", { tracking: tracking || null }) }}>
                <input className="field" aria-label="Tracking number" placeholder="Tracking number (optional)" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                <button className="btn shrink-0" disabled={send.isPending}>Mark as shipped</button>
              </form>
            )}
            {o.status !== "shipped" && (asking ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="grow">{o.payment_status === "paid" ? `Refund ${money(o.total, o.currency)} and cancel?` : "Cancel this order?"}</p>
                <button className="btn" disabled={send.isPending} onClick={() => act("cancel")}>Yes, cancel it</button>
                <button className="btn-quiet" onClick={() => setAsking(false)}>Keep it</button>
              </div>
            ) : <button className="btn-quiet" onClick={() => setAsking(true)}>Cancel order</button>)}
          </section>
        )}
      </div>
      {orderPanels.map((Panel, i) => <Panel key={i} orderId={id} />)}
    </Page>
  )
}
