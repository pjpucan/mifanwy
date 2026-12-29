import type { Field as FieldType, Fields } from "@openstall/commerce/sections"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Field, UploadButton } from "../lib.tsx"

type Change = (key: string, value: unknown) => void

/** Draws the form for any section or block from the fields its developer defined. */
export function Settings({ fields, values, change }: { fields: Fields; values: Record<string, unknown>; change: Change }) {
  return Object.entries(fields).map(([key, field]) => (
    <Setting key={key} field={field} value={values[key]} change={(next) => change(key, next)} />
  ))
}

function Setting({ field, value, change }: { field: FieldType; value: any; change: (next: unknown) => void }) {
  const wrap = { label: field.label, hint: field.hint }
  switch (field.type) {
    case "toggle":
      return (
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-brand" checked={value} onChange={(e) => change(e.target.checked)} /> {field.label}
        </label>
      )
    case "long_text":
      return <Field {...wrap}>{(id) => <textarea id={id} className="field" rows={5} maxLength={field.max} value={value} onChange={(e) => change(e.target.value)} />}</Field>
    case "choice":
      return (
        <Field {...wrap}>{(id) => (
          <select id={id} className="field" value={value} onChange={(e) => change(e.target.value)}>
            {field.choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        )}</Field>
      )
    case "number":
      return <Field {...wrap}>{(id) => <input id={id} type="number" step="any" className="field" min={field.min} max={field.max} value={value ?? ""} onChange={(e) => change(e.target.value === "" ? null : Number(e.target.value))} />}</Field>
    case "color":
      return <Color {...wrap} value={value} change={change} />
    case "image":
      return (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">{field.label}</legend>
          {value && <img src={value} alt="" className="max-h-40 w-full rounded-md border border-line bg-wash object-contain" />}
          <div className="flex flex-wrap items-start gap-2">
            <UploadButton label={value ? "Replace picture" : "Upload picture"} onDone={change} />
            {value && <button type="button" className="btn-quiet" onClick={() => change("")}>Remove</button>}
          </div>
          {field.hint && <p className="text-sm text-soft">{field.hint}</p>}
        </fieldset>
      )
    case "products":
      return <ProductPicker {...wrap} value={value} max={field.max ?? 24} change={change} />
    case "link":
      return <LinkField {...wrap} value={value} change={change} />
    case "text":
      return <Field {...wrap}>{(id) => <input id={id} className="field" maxLength={field.max ?? 300} value={value} onChange={(e) => change(e.target.value)} />}</Field>
  }
}

function LinkField({ label, hint, value, change }: { label: string; hint?: string; value: string; change: (next: string) => void }) {
  const bad = value !== "" && !/^(\/(?![/\\])|https?:\/\/)/.test(value)
  return (
    <Field label={label} hint={bad ? "Start with / for a page of this store, or https:// for another site" : hint ?? "For example /products or https://example.com"}>
      {(id) => <input id={id} className="field" aria-invalid={bad} value={value} onChange={(e) => change(e.target.value)} />}
    </Field>
  )
}

function Color({ label, hint, value, change }: { label: string; hint?: string; value: string; change: (next: string) => void }) {
  // Holds a colour code that is only half typed. The store only gets complete ones.
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <Field label={label} hint={hint}>{(id) => (
      <div className="flex gap-2">
        <input type="color" aria-label={`Pick ${label.toLowerCase()}`} className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-line bg-white p-1" value={value} onChange={(e) => { setTyped(null); change(e.target.value) }} />
        <input id={id} className="field" maxLength={7} value={typed ?? value} onBlur={() => setTyped(null)}
          onChange={(e) => { setTyped(e.target.value); if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) change(e.target.value) }} />
      </div>
    )}</Field>
  )
}

function ProductPicker({ label, hint, value, max, change }: { label: string; hint?: string; value: string[]; max: number; change: (next: string[]) => void }) {
  // The public list, so people who only edit pages can use it too.
  const list = useQuery({ queryKey: ["store products"], queryFn: async () => (await fetch("/store/products")).json() })
  const products: { id: string; handle: string; title: string }[] = list.data?.products ?? []
  return (
    <div className="space-y-2">
      <Field label={label} hint={hint}>{(id) => (
        <select id={id} className="field" value="" disabled={value.length >= max} onChange={(e) => e.target.value && change([...value, e.target.value])}>
          <option value="">Add a product</option>
          {products.filter((p) => !value.includes(p.handle)).map((p) => <option key={p.id} value={p.handle}>{p.title}</option>)}
        </select>
      )}</Field>
      {value.map((handle) => (
        <div key={handle} className="flex items-center justify-between gap-2 rounded-md bg-wash px-3 py-1.5">
          {products.find((p) => p.handle === handle)?.title ?? `${handle} (not on sale)`}
          <button type="button" className="btn-quiet py-1" onClick={() => change(value.filter((h) => h !== handle))}>Remove</button>
        </div>
      ))}
    </div>
  )
}
