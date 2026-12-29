"use server"
import { type Address, StoreError } from "@openstall/client"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { getCart, rememberCart, rememberOrder, store } from "./store.ts"

export type Result = { error: string } | null
const problem = (error: unknown): Result => {
  if (error instanceof StoreError) return { error: error.message }
  console.error(error)
  return { error: "The store did not answer. Try again in a moment." }
}

export async function addToCart(variantId: string, quantity: number): Promise<Result> {
  try {
    const cart = (await getCart()) ?? (await store.cart.create())
    await store.cart.add(cart.id, [{ variant_id: variantId, quantity }])
    await rememberCart(cart.id)
  } catch (error) {
    return problem(error)
  }
  revalidatePath("/", "layout")
  return null
}

export async function setQuantity(lineId: string, quantity: number): Promise<Result> {
  try {
    const cart = await getCart()
    if (cart) await store.cart.setQuantity(cart.id, lineId, quantity)
  } catch (error) {
    return problem(error)
  }
  revalidatePath("/", "layout")
  return null
}

export async function setDiscount(code: string | null): Promise<Result> {
  try {
    const cart = await getCart()
    if (cart) await store.cart.setDiscount(cart.id, code)
  } catch (error) {
    return problem(error)
  }
  revalidatePath("/", "layout")
  return null
}

export async function placeOrder(expectedTotal: number, form: FormData): Promise<Result> {
  const text = (name: string) => String(form.get(name) ?? "").trim()
  const optional = (name: string) => text(name) || undefined
  const shipping_address: Address = {
    name: text("name"), phone: optional("phone"), line1: text("line1"), line2: optional("line2"),
    city: text("city"), region: optional("region"), postal_code: text("postal_code"), country: text("country"),
  }
  let next: string
  try {
    const cart = await getCart()
    if (!cart) return { error: "Your cart is empty" }
    const { order, redirect_url } = await store.cart.checkout(cart.id, {
      email: text("email"), shipping_address, shipping_option_id: text("shipping"), payment_method: text("payment"),
      expected_total: expectedTotal, return_url: `${process.env.SITE_URL ?? "http://localhost:3000"}/orders/last`,
    })
    await rememberOrder(order.id)
    next = redirect_url ?? `/orders/${order.id}`
  } catch (error) {
    // Shows the new amounts when prices or delivery changed in the meantime.
    revalidatePath("/checkout")
    return problem(error)
  }
  redirect(next)
}

/** The shopper wants another way to pay. Their cart opens again. */
export async function payAnotherWay(orderId: string): Promise<Result> {
  try {
    await store.orders.abandon(orderId)
  } catch (error) {
    revalidatePath(`/orders/${orderId}`)
    return problem(error)
  }
  redirect("/checkout")
}
