"use client"
import type { Cart } from "@openstall/client"
import { useState, useTransition } from "react"
import { setDiscount } from "../lib/actions.ts"

/** The box for a discount code, or the code in use. It is not a form, so it can sit inside the checkout form. */
export function DiscountCode({ cart }: { cart: Cart }) {
  const [code, setCode] = useState("")
  const [error, setError] = useState<string>()
  const [busy, start] = useTransition()
  const save = (next: string | null) => start(async () => {
    const result = await setDiscount(next)
    setError(result?.error)
    if (!result) setCode("")
  })
  const used = cart.discount
  return (
    <div className="w-full space-y-2">
      {cart.discount_problem && <p role="alert" className="font-medium">{cart.discount_problem}. The total does not include it.</p>}
      {used || cart.discount_problem ? (
        <p>{used && <>Code <strong>{used.code}</strong> is applied. </>}<button type="button" className="cursor-pointer py-1 underline" disabled={busy} onClick={() => save(null)}>Remove the code</button></p>
      ) : (
        <div className="flex gap-2">
          <input aria-label="Discount code" placeholder="Discount code" className="field min-w-0 uppercase placeholder:normal-case" maxLength={30} autoComplete="off" value={code}
            onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (code.trim()) save(code) } }} />
          <button type="button" className="btn btn-quiet px-4!" disabled={busy || !code.trim()} onClick={() => save(code)}>Apply</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
