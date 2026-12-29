/**
 * A small client for the store API. It only needs `fetch`, so the same code works in
 * Next.js, Astro, a plain web page or a mobile app.
 */
export type Price = { amount: number; min_quantity: number }
export type Variant = { id: string; sku: string; options: Record<string, string>; available: number; prices: Price[] }
export type ProductSummary = {
  id: string; handle: string; title: string; brand: string | null; description: string
  /** Pass each one through `imageUrl`. The first is the main picture. */
  images: string[]
  options: { name: string; values: { value: string; swatch?: string }[] }[]
  price_from: number | null; currency: string
}
export type Product = Omit<ProductSummary, "price_from"> & {
  vendor: { id: string; name: string } | null
  variants: Variant[]
}
export type Item = { variant_id: string; quantity: number }
export type Customization = { type: string; ref: string }
type PricedLine = {
  variant_id: string; quantity: number; unit_price: number
  customization_unit_price: number; customization_summary: string | null; total: number
}
export type Quote = { currency: string; subtotal: number; lines: PricedLine[] }
export type Cart = {
  id: string; currency: string; status: "open" | "completed"; subtotal: number
  company: { id: string; name: string; payment_terms_days: number | null } | null
  lines: (PricedLine & {
    id: string; product_id: string; handle: string; title: string; image: string | null; for_sale: boolean
    sku: string; options: Record<string, string>; customization: Customization | null
  })[]
}
export type Address = {
  name: string; phone?: string; line1: string; line2?: string; city: string
  region?: string; postal_code: string; country: string
}
export type CheckoutOptions = {
  shipping: { id: string; name: string; description: string; amount: number }[]
  payment: { code: string; name: string }[]
}
export type CheckoutInput = {
  email: string; shipping_address: Address; shipping_option_id: string; payment_method: string
  /** Subtotal plus shipping, as shown to the shopper. */
  expected_total: number
  return_url?: string
}
export type Order = {
  id: string; number: number; email: string | null; currency: string
  status: "pending" | "confirmed" | "shipped" | "canceled" | "returned"
  payment_status: "unpaid" | "on_terms" | "on_delivery" | "paid" | "refunded"
  /** Where to finish paying, while the order waits for it. */
  payment_url: string | null
  subtotal: number; shipping: number; total: number; shipping_name: string | null; shipping_address: Address | null
  tracking: string | null; due_at: string | null; created_at: string
  lines: (Omit<PricedLine, "variant_id"> & { id: string; title: string; sku: string; options: Record<string, string> })[]
}
/** Draw one component per `type`. `settings` has the fields that the section type defines. */
export type Block = { id: string; type: string; settings: Record<string, any> }
export type Section = Block & { blocks: Block[] }
export type Page = { slug: string; title: string; description: string; sections: Section[] }

export class StoreError extends Error {
  readonly code: string
  readonly status: number
  constructor(status: number, code: string, message: string) {
    super(message)
    this.code = code
    this.status = status
  }
}

export type ClientOptions = {
  fetcher?: typeof fetch
  /** Sent with every request. A storefront's server puts `x-storefront-key` here. */
  headers?: Record<string, string>
}

export function createStoreClient(baseUrl: string, { fetcher = fetch, headers = {} }: ClientOptions = {}) {
  const root = baseUrl.replace(/\/$/, "")
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetcher(`${root}/store${path}`, {
      method,
      headers: { ...headers, ...(body !== undefined && { "content-type": "application/json" }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
    const data: any = await res.json().catch(() => null)
    if (!res.ok) {
      throw new StoreError(res.status, data?.error?.code ?? "unreachable", data?.error?.message ?? "The store did not answer")
    }
    return data as T
  }
  const id = encodeURIComponent
  const cartOf = (r: { cart: Cart }) => r.cart
  const orderOf = (r: { order: Order }) => r.order

  return {
    products: {
      list: () => call<{ products: ProductSummary[] }>("GET", "/products").then((r) => r.products),
      get: (handle: string) => call<{ product: Product }>("GET", `/products/${id(handle)}`).then((r) => r.product),
      /** Live prices for a product page, before anything is in a cart. */
      quote: (items: Item[], customization?: { type: string; ref?: string; spec?: unknown }) =>
        call<Quote>("POST", "/quote", { items, customization }),
    },
    cart: {
      create: () => call<{ cart: Cart }>("POST", "/carts").then(cartOf),
      get: (cartId: string) => call<{ cart: Cart }>("GET", `/carts/${id(cartId)}`).then(cartOf),
      add: (cartId: string, items: Item[], customization?: Customization) =>
        call<{ cart: Cart }>("POST", `/carts/${id(cartId)}/lines`, { items, customization }).then(cartOf),
      setQuantity: (cartId: string, lineId: string, quantity: number) =>
        call<{ cart: Cart }>("PATCH", `/carts/${id(cartId)}/lines/${id(lineId)}`, { quantity }).then(cartOf),
      checkoutOptions: (cartId: string) => call<CheckoutOptions>("GET", `/carts/${id(cartId)}/checkout-options`),
      checkout: (cartId: string, input: CheckoutInput) =>
        call<{ order: Order; redirect_url: string | null }>("POST", `/carts/${id(cartId)}/checkout`, input),
    },
    orders: {
      get: (orderId: string) => call<{ order: Order }>("GET", `/orders/${id(orderId)}`).then(orderOf),
      /** Asks the gateway. Call it when a shopper returns from a payment page. */
      checkPayment: (orderId: string) => call<{ order: Order }>("POST", `/orders/${id(orderId)}/check-payment`, {}).then(orderOf),
      /** Cancels an order that was not paid and opens its cart again. */
      abandon: (orderId: string) => call<{ order: Order }>("POST", `/orders/${id(orderId)}/abandon`, {}).then(orderOf),
    },
    /** Store-wide settings such as the name, colours and menu. Null until someone publishes them. */
    site: () => call<{ site: Section | null }>("GET", "/site").then((r) => r.site),
    pages: {
      /** Pass the page's preview token to get the draft. */
      get: (slug: string, preview?: string) =>
        call<{ page: Page }>("GET", `/pages/${id(slug)}${preview ? `?preview=${id(preview)}` : ""}`).then((r) => r.page),
    },
  }
}

/** Uploaded images have paths such as /images/abc.webp on the API. Other addresses are left alone. */
export const imageUrl = (baseUrl: string, path: string) =>
  path.startsWith("/images/") ? baseUrl.replace(/\/$/, "") + path : path

/** Shows an amount such as 2195 as $21.95. Handles currencies without cents, such as the yen. */
export function formatMoney(amount: number, currency: string, locale?: string) {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency })
  return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2))
}
