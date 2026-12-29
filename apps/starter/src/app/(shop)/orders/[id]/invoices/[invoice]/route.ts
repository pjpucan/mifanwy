import { StoreError } from "@openstall/client"
import { store } from "../../../../../../lib/store.ts"

/** Passes the invoice page on, so shoppers never need the address of the API. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; invoice: string }> }) {
  const { id, invoice } = await params
  try {
    return new Response(await store.orders.invoicePage(id, invoice), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
        "cache-control": "private, no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex",
      },
    })
  } catch (error) {
    if (error instanceof StoreError && error.status === 404) return new Response("This invoice was not found.", { status: 404 })
    throw error
  }
}
