import { formatMoney } from "@openstall/client"
import Link from "next/link"
import { Picture } from "../../../components/product-card.tsx"
import { DiscountCode } from "../../../components/discount.tsx"
import { locale } from "../../../config.ts"
import { getCart } from "../../../lib/store.ts"
import { Quantity } from "./quantity.tsx"

export const metadata = { title: "Cart", robots: { index: false } }

export default async function CartPage() {
  const cart = await getCart()
  if (!cart?.lines.length) {
    return <div className="wrap space-y-6 py-16"><h1 className="text-3xl font-bold">Your cart is empty</h1><Link href="/products" className="btn">See the products</Link></div>
  }
  return (
    <div className="wrap max-w-4xl! py-12">
      <h1 className="mb-6 text-3xl font-bold">Your cart</h1>
      <ul className="divide-y divide-line border-y border-line">
        {cart.lines.map((l) => (
          <li key={l.id} className="flex gap-4 py-5">
            <Picture src={l.image} alt="" className="size-20 shrink-0" />
            <div className="flex grow flex-wrap items-start justify-between gap-3">
              <div>
                <Link href={`/products/${l.handle}`} className="font-medium hover:underline">{l.title}</Link>
                <p className="text-soft">{Object.values(l.options).join(", ")}</p>
                {l.customization_summary && <p className="text-soft">{l.customization_summary}</p>}
                {!l.for_sale && <p className="font-medium">No longer for sale. Remove it to check out.</p>}
              </div>
              <div className="flex items-start gap-5">
                <Quantity key={l.quantity} lineId={l.id} title={l.title} quantity={l.quantity} />
                <p className="min-w-24 pt-2.5 text-right tabular-nums">{formatMoney(l.total, cart.currency, locale)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col items-end gap-4">
        <div className="w-full sm:max-w-sm"><DiscountCode cart={cart} /></div>
        {!!cart.discount?.amount && <p>Discount -{formatMoney(cart.discount.amount, cart.currency, locale)}</p>}
        {cart.discount?.free_shipping && <p>Free delivery</p>}
        <p className="text-xl font-semibold">Subtotal {formatMoney(cart.items_total, cart.currency, locale)}</p>
        <Link href="/checkout" className="btn w-full sm:w-auto">Go to checkout</Link>
      </div>
    </div>
  )
}
