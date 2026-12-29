import { redirect } from "next/navigation"
import { getCart, store } from "../../../lib/store.ts"
import { CheckoutForm } from "./form.tsx"

export const metadata = { title: "Checkout", robots: { index: false } }

export default async function CheckoutPage() {
  const cart = await getCart()
  if (!cart?.lines.length) redirect("/cart")
  return (
    <div className="wrap max-w-5xl! py-12">
      <h1 className="mb-8 text-3xl font-bold">Checkout</h1>
      <CheckoutForm cart={cart} options={await store.cart.checkoutOptions(cart.id)} />
    </div>
  )
}
