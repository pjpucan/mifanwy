import { redirect } from "next/navigation"
import { lastOrder } from "../../../../lib/store.ts"

/** Payment pages send shoppers here, because the order's address is not known before paying starts. */
export async function GET() {
  const id = await lastOrder()
  redirect(id ? `/orders/${id}` : "/")
}
