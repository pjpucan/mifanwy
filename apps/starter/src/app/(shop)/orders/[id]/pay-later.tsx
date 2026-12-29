"use client"
import { useState, useTransition } from "react"
import { payAnotherWay } from "../../../../lib/actions.ts"

/** For a shopper who left the payment page without paying. */
export function PayLater({ orderId, paymentUrl }: { orderId: string; paymentUrl: string | null }) {
  const [error, setError] = useState<string>()
  const [busy, start] = useTransition()
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {paymentUrl && <a href={paymentUrl} className="btn">Continue to payment</a>}
        <button className="btn btn-quiet" disabled={busy} onClick={() => start(async () => setError((await payAnotherWay(orderId))?.error))}>Pay another way</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
