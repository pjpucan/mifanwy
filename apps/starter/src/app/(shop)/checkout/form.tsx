"use client"
import { type Cart, type CheckoutOptions, formatMoney, type Tax, taxInside } from "@openstall/client"
import { type ReactNode, useId, useState, useTransition } from "react"
import { DiscountCode } from "../../../components/discount.tsx"
import { countries, locale } from "../../../config.ts"
import { placeOrder } from "../../../lib/actions.ts"

function Input({ label, name, optional = false, ...rest }: { label: string; name: string; optional?: boolean; type?: string; autoComplete?: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}{optional && " (optional)"}</label>
      <input id={id} name={name} className="field" required={!optional} maxLength={200} {...rest} />
    </div>
  )
}
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="space-y-4"><legend className="mb-4 text-xl font-semibold">{title}</legend>{children}</fieldset>
)
const Choice = ({ children, ...rest }: { children: ReactNode; name: string; value: string; checked?: boolean; defaultChecked?: boolean; onChange?: () => void }) => (
  <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-theme border border-line px-4 py-3 has-checked:border-ink">
    <input type="radio" className="size-4 accent-ink" required {...rest} />{children}
  </label>
)

export function CheckoutForm({ cart, options, tax }: { cart: Cart; options: CheckoutOptions; tax: Tax | null }) {
  const [shippingId, setShippingId] = useState(options.shipping[0]?.id)
  const [error, setError] = useState<string>()
  const [busy, start] = useTransition()
  const shipping = options.shipping.find((s) => s.id === shippingId)
  const total = cart.items_total + (shipping?.amount ?? 0)
  const money = (amount: number) => formatMoney(amount, cart.currency, locale)
  const names = new Intl.DisplayNames(locale, { type: "region" })
  return (
    <form className="grid gap-10 md:grid-cols-[1fr_20rem]" onSubmit={(e) => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      start(async () => setError((await placeOrder(total, form))?.error))
    }}>
      <div className="space-y-10">
        <Group title="Where to send it">
          <Input label="Email" name="email" type="email" autoComplete="email" />
          <Input label="Full name" name="name" autoComplete="name" />
          <Input label="Phone" name="phone" type="tel" autoComplete="tel" />
          <Input label="Address" name="line1" autoComplete="address-line1" />
          <Input label="Apartment, barangay or landmark" name="line2" autoComplete="address-line2" optional />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="City" name="city" autoComplete="address-level2" />
            <Input label="Province" name="region" autoComplete="address-level1" optional />
            <Input label="Postal code" name="postal_code" autoComplete="postal-code" />
          </div>
          {countries.length > 1 ? (
            <label className="block"><span className="mb-1.5 block font-medium">Country</span>
              <select name="country" className="field">{countries.map((c) => <option key={c} value={c}>{names.of(c)}</option>)}</select>
            </label>
          ) : <input type="hidden" name="country" value={countries[0]} />}
        </Group>
        <Group title="Delivery">
          {options.shipping.length === 0 && <p>This store has no delivery options yet.</p>}
          {options.shipping.map((s) => (
            <Choice key={s.id} name="shipping" value={s.id} checked={s.id === shippingId} onChange={() => setShippingId(s.id)}>
              <span className="grow"><span className="font-medium">{s.name}</span><br /><span className="text-soft">{s.description}</span></span>{s.amount ? money(s.amount) : "Free"}
            </Choice>
          ))}
        </Group>
        <Group title="Payment">
          {options.payment.length === 0 && <p>This store has no way to pay yet.</p>}
          {options.payment.map((p, i) => <Choice key={p.code} name="payment" value={p.code} defaultChecked={i === 0}>{p.name}</Choice>)}
        </Group>
      </div>
      <aside className="h-fit space-y-4 rounded-theme bg-tint p-5 md:sticky md:top-6">
        <h2 className="text-xl font-semibold">Your order</h2>
        <ul className="space-y-2">{cart.lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3"><span>{l.quantity} x {l.title} <span className="text-soft">{Object.values(l.options).join(", ")}</span></span><span className="tabular-nums">{money(l.total)}</span></li>
        ))}</ul>
        <div className="border-t border-line pt-3"><DiscountCode cart={cart} /></div>
        <dl className="space-y-1 border-t border-line pt-3">
          {!!cart.discount?.amount && <div className="flex justify-between"><dt>Discount</dt><dd>-{money(cart.discount.amount)}</dd></div>}
          <div className="flex justify-between"><dt>Delivery</dt><dd>{shipping?.amount ? money(shipping.amount) : "Free"}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{money(total)}</dd></div>
          {tax && <div className="flex justify-between text-soft"><dt>{tax.name} included</dt><dd>{money(taxInside(total, tax))}</dd></div>}
        </dl>
        {error && <p role="alert" className="font-medium">{error}</p>}
        <button className="btn w-full" disabled={busy || !shipping || !options.payment.length}>{busy ? "Placing your order" : "Place order"}</button>
      </aside>
    </form>
  )
}
