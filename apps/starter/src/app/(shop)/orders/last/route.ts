import { redirect } from "next/navigation"
import { lastOrder, store } from "../../../../lib/store.ts"

/** Payment pages send shoppers here, because the order's address is not known before paying starts. */
export async function GET() {
  const id = await lastOrder()
  // The gateway's own message may still be on its way, so ask. If that fails, the page still opens.
  if (id) await store.orders.checkPayment(id).catch((error) => console.error("Could not check the payment:", error))
  redirect(id ? `/orders/${id}` : "/")
}
