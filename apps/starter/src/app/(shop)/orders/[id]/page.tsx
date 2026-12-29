import { formatMoney } from "@openstall/client"
import { locale } from "../../../../config.ts"
import { PayLater } from "./pay-later.tsx"
import { getInvoices, getOrder, orNotFound } from "../../../../lib/store.ts"

// The address is a secret, so it must not reach search engines or other sites.
export const metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" as const }

const news = {
  pending: "We are waiting for your payment.",
  confirmed: "Thank you. Your order is confirmed.",
  shipped: "Your order is on its way.",
  canceled: "This order was canceled.",
  returned: "This parcel came back to us.",
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = orNotFound(await getOrder((await params).id))
  const invoices = await getInvoices(order.id)
  const money = (amount: number) => formatMoney(amount, order.currency, locale)
  const a = order.shipping_address
  return (
    <div className="wrap max-w-3xl! space-y-8 py-12">
      <div><h1 className="text-3xl font-bold">Order {order.number}</h1><p className="mt-2 text-lg">{news[order.status]}</p>{order.payment_status === "on_delivery" && <p>Please have {money(order.total)} in cash ready for the courier.</p>}{order.tracking && <p>Tracking number: {order.tracking}</p>}</div>
      {order.status === "pending" && <PayLater orderId={order.id} paymentUrl={order.payment_url} />}
      <ul className="divide-y divide-line border-y border-line">{order.lines.map((l) => (
        <li key={l.id} className="flex justify-between gap-4 py-4"><span>{l.quantity} x {l.title} <span className="text-soft">{Object.values(l.options).join(", ")}</span></span><span className="tabular-nums">{money(l.total)}</span></li>
      ))}</ul>
      <div className="flex flex-wrap justify-between gap-6">
        {a && <address className="not-italic leading-relaxed">{a.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{a.city} {a.region} {a.postal_code}</address>}
        <p className="text-right">{order.discount > 0 && <>Discount {order.discount_code} -{money(order.discount)}<br /></>}Delivery {order.shipping ? money(order.shipping) : "Free"}<br /><span className="text-xl font-semibold">Total {money(order.total)}</span></p>
      </div>
      {invoices.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Invoices</h2>
          <ul className="space-y-1">{invoices.map((i) => (
            <li key={i.id}>
              <a className="underline" target="_blank" href={`/orders/${order.id}/invoices/${i.id}`}>{i.kind === "invoice" ? "Invoice" : "Credit note"} {i.number}</a>
              {i.credited && <span className="text-soft"> (taken back)</span>}
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}
