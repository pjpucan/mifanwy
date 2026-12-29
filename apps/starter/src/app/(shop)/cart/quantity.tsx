"use client"
import { useState, useTransition } from "react"
import { type Result, setQuantity } from "../../../lib/actions.ts"

export function Quantity({ lineId, title, quantity }: { lineId: string; title: string; quantity: number }) {
  const [text, setText] = useState(String(quantity))
  const [result, setResult] = useState<Result>(null)
  const [busy, start] = useTransition()
  const save = (next: number) => start(async () => setResult(await setQuantity(lineId, next)))
  const changed = () => {
    if (!/^[1-9]\d{0,3}$/.test(text)) setText(String(quantity))
    else if (Number(text) !== quantity) save(Number(text))
  }
  return (
    <div className="text-center">
      <input aria-label={`Quantity of ${title}`} inputMode="numeric" className="field w-16 text-center" disabled={busy} value={text}
        onChange={(e) => setText(e.target.value)} onBlur={changed} onKeyDown={(e) => { if (e.key === "Enter") changed() }} />
      <button className="mt-1 block w-full cursor-pointer py-1 text-sm underline" disabled={busy} onClick={() => save(0)}>Remove<span className="sr-only"> {title}</span></button>
      {result && <p role="alert" className="text-sm">{result.error}</p>}
    </div>
  )
}
