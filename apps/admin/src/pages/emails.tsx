import { Problem, Status, useApi, useSend } from "../lib.tsx"

const names: Record<string, string> = {
  confirmed: "Order confirmed", shipped: "Order shipped", canceled: "Order canceled",
  shop_new_order: "New order, to the shop", shop_refund_needed: "Refund needed, to the shop",
}

/** The messages sent about one order. Shows nothing when the server has no email add-on. */
export function OrderEmails({ orderId }: { orderId: string }) {
  const list = useApi(`/orders/${orderId}/emails`)
  const send = useSend()
  if (!list.data?.emails.length) return null
  return (
    <section className="card overflow-x-auto">
      <h2 className="px-4 pt-4 font-semibold">Emails</h2>
      <Problem error={send.error} />
      <table className="table">
        <thead><tr><th>Message</th><th>To</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{list.data.emails.map((m: any) => (
          <tr key={m.id}>
            <td className="font-medium">{names[m.kind] ?? m.kind}</td>
            <td>{m.to}</td>
            <td><Status value={m.status} />{m.status !== "sent" && m.last_error && <p className="mt-1 max-w-sm text-sm text-soft">{m.last_error}</p>}</td>
            <td className="text-right whitespace-nowrap">
              <a className="btn-quiet mr-2 py-1" target="_blank" rel="noreferrer" href={`/admin/orders/${orderId}/emails/${m.kind}/preview`}>View</a>
              <button className="btn-quiet py-1" disabled={send.isPending || (m.status === "waiting" && !m.last_error)} onClick={() => send.mutate({ path: `/orders/${orderId}/emails/${m.kind}/resend` })}>Send again</button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  )
}
