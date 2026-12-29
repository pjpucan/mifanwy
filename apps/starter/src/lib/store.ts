import "server-only"
import { createStoreClient, StoreError } from "@openstall/client"
import type { SiteData } from "@openstall/starter-sections"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { cache } from "react"

const key = process.env.STOREFRONT_KEY
/** Nothing is cached between visits, so a change shows as soon as a seller publishes it. */
export const store = createStoreClient(process.env.API_URL ?? "http://localhost:4000", {
  headers: key ? { "x-storefront-key": key } : {},
})

const missing = (error: unknown) => {
  if (error instanceof StoreError && error.status === 404) return null
  throw error
}
export const orNotFound = <T>(found: T | null): T => found ?? notFound()

export const getSite = cache(async () => (await store.site()) as SiteData | null)
export const getPage = cache((slug: string, preview?: string) => store.pages.get(slug, preview).catch(missing))
export const getProduct = cache((handle: string) => store.products.get(handle).catch(missing))
export const getProducts = cache(() => store.products.list())
export const getOrder = cache((id: string) => store.orders.get(id).catch(missing))
/** Both stay empty in a store without the invoice add-on. */
export const getTax = cache(() => store.tax().catch(missing))
export const getInvoices = async (orderId: string) => (await store.orders.invoices(orderId).catch(missing)) ?? []

const CART = "cart"
/** The shopper's open cart, or null. An ordered cart counts as gone. */
export const getCart = cache(async () => {
  const id = (await cookies()).get(CART)?.value
  const cart = id ? await store.cart.get(id).catch(missing) : null
  return cart?.status === "open" ? cart : null
})

const cookie = { httpOnly: true, sameSite: "lax", secure: process.env.SITE_URL?.startsWith("https:") ?? false, path: "/", maxAge: 60 * 60 * 24 * 60 } as const
/** Only a server action can call these. */
export const rememberCart = async (id: string) => (await cookies()).set(CART, id, cookie)
export const rememberOrder = async (id: string) => (await cookies()).set("last_order", id, cookie)
export const lastOrder = async () => (await cookies()).get("last_order")?.value
