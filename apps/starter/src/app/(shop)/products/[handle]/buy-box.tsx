"use client"
import { formatMoney, type Product } from "@openstall/client"
import Link from "next/link"
import { useState, useTransition } from "react"
import { locale } from "../../../../config.ts"
import { addToCart } from "../../../../lib/actions.ts"

export function BuyBox({ product }: { product: Product }) {
  const { variants, options, currency } = product
  const [chosen, setChosen] = useState<Record<string, string>>((variants.find((v) => v.available > 0) ?? variants[0])?.options ?? {})
  const [quantity, setQuantity] = useState(1)
  const [result, setResult] = useState<{ error?: string } | null>(null)
  const [busy, start] = useTransition()

  const variant = variants.find((v) => options.every((o) => v.options[o.name] === chosen[o.name]))
  const prices = variant?.prices ?? []
  const price = prices.findLast((p) => p.min_quantity <= quantity)
  const left = variant?.available ?? 0
  return (
    <form className="space-y-6" onSubmit={(e) => {
      e.preventDefault()
      if (variant) start(async () => setResult((await addToCart(variant.id, quantity)) ?? {}))
    }}>
      <div>
        {price && <p className="text-2xl font-semibold">{formatMoney(price.amount, currency, locale)}</p>}
        {prices.filter((p) => p.min_quantity > 1).map((p) => <p key={p.min_quantity} className="text-soft">{formatMoney(p.amount, currency, locale)} each from {p.min_quantity}</p>)}
      </div>
      {options.map((o) => (
        <fieldset key={o.name}>
          <legend className="mb-2 font-medium">{o.name}: <span className="font-normal">{chosen[o.name]}</span></legend>
          <div className="flex flex-wrap gap-2">
            {o.values.map(({ value, swatch }) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-theme border border-line px-4 has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-2">
                <input type="radio" name={o.name} className="sr-only" checked={chosen[o.name] === value} onChange={() => { setChosen({ ...chosen, [o.name]: value }); setResult(null) }} />
                {swatch && <span aria-hidden className="size-4 rounded-full border border-line" style={{ background: swatch }} />}{value}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex gap-3">
        <input aria-label="Quantity" type="number" min={1} max={Math.max(left, 1)} className="field w-20 shrink-0 text-center" value={quantity || ""} onChange={(e) => setQuantity(Math.max(0, Math.floor(Number(e.target.value))))} />
        <button className="btn grow" disabled={busy || !price || quantity < 1 || quantity > left}>{left === 0 ? "Sold out" : quantity > left ? `Only ${left} left` : busy ? "Adding" : "Add to cart"}</button>
      </div>
      <p role="status">{result?.error ?? (result && <>Added. <Link href="/cart" className="font-medium underline">Go to your cart</Link></>)}</p>
    </form>
  )
}
