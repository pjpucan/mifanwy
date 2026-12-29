import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, Field, go, Loading, Page, Problem, Status, useApi, useSend } from "../lib.tsx"

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const pageStatus = (p: any) => (!p?.published ? "draft" : same(p.published, p.draft) ? "published" : "unpublished changes")

export function Pages() {
  const list = useApi("/pages")
  const [slug, setSlug] = useState("")
  const ok = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
  return (
    <Page title="Pages">
      <Loading of={list} />
      {list.data && (list.data.pages.length === 0 ? <Empty>No pages yet. Start with one named home.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Page</th><th>Address</th><th>Status</th></tr></thead>
            <tbody>{list.data.pages.map((p: any) => (
              <tr key={p.id}><td><a className="font-medium text-brand hover:underline" href={`#/pages/${p.slug}`}>{p.draft.title}</a></td><td className="text-soft">{p.slug}</td><td><Status value={pageStatus(p)} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); go(`pages/${slug}`) }}>
        <Field label="New page address" hint="Lowercase letters, numbers and dashes">{(id) => <input id={id} className="field" placeholder="about-us" value={slug} onChange={(e) => setSlug(e.target.value)} />}</Field>
        <button className="btn mb-6" disabled={!ok}>Add page</button>
      </form>
    </Page>
  )
}

/** The starting value of each kind of setting. */
const blank = (field: any): unknown =>
  field.type === "toggle" ? false
  : field.type === "number" ? null
  : field.type === "choice" ? field.choices[0].value
  : field.type === "products" ? []
  : field.type === "list" ? (field.required ? [blanks(field.fields)] : [])
  : ""
const blanks = (fields: Record<string, any>) => Object.fromEntries(Object.entries(fields).map(([key, f]) => [key, blank(f)]))

/** Draws the form for any section from the fields its developer defined. */
function Settings({ fields, value, change }: { fields: Record<string, any>; value: any; change: (next: any) => void }) {
  return Object.entries(fields).map(([key, field]) => (
    <Setting key={key} field={field} value={value[key] ?? blank(field)} change={(next) => change({ ...value, [key]: next })} />
  ))
}

function Setting({ field, value, change }: { field: any; value: any; change: (next: any) => void }) {
  if (field.type === "toggle") {
    return (
      <label className="flex items-center gap-2">
        <input type="checkbox" className="size-4 accent-brand" checked={value} onChange={(e) => change(e.target.checked)} /> {field.label}
      </label>
    )
  }
  if (field.type === "list") {
    return (
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">{field.label}</legend>
        {value.map((item: any, i: number) => (
          <div key={i} className="space-y-3 rounded-md bg-wash p-3">
            <Settings fields={field.fields} value={item} change={(next) => change(value.map((x: any, j: number) => (i === j ? next : x)))} />
            <button type="button" className="btn-quiet py-1" onClick={() => change(value.filter((_: any, j: number) => j !== i))}>Remove {field.item_label}</button>
          </div>
        ))}
        <button type="button" className="btn-quiet" onClick={() => change([...value, blanks(field.fields)])}>Add {field.item_label}</button>
      </fieldset>
    )
  }
  const label = field.required ? field.label : `${field.label} (optional)`
  if (field.type === "products") return <ProductPicker label={field.label} hint={field.hint} value={value} change={change} />
  return (
    <Field label={field.type === "choice" ? field.label : label} hint={field.hint ?? (field.type === "image" || field.type === "link" ? "Starts with / or https://" : undefined)}>
      {(id) =>
        field.type === "long_text" ? <textarea id={id} className="field" rows={4} value={value} onChange={(e) => change(e.target.value)} />
        : field.type === "choice" ? (
          <select id={id} className="field" value={value} onChange={(e) => change(e.target.value)}>
            {field.choices.map((c: any) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        )
        : field.type === "number" ? <input id={id} type="number" step="any" className="field" min={field.min} max={field.max} value={value ?? ""} onChange={(e) => change(e.target.value === "" ? null : Number(e.target.value))} />
        : <input id={id} className="field" value={value} onChange={(e) => change(e.target.value)} />
      }
    </Field>
  )
}

function ProductPicker({ label, hint, value, change }: { label: string; hint?: string; value: string[]; change: (next: string[]) => void }) {
  // The public list, so people who only edit pages can use it too.
  const list = useQuery({ queryKey: ["store products"], queryFn: async () => (await fetch("/store/products")).json() })
  const products: any[] = list.data?.products ?? []
  return (
    <div className="space-y-2">
      <Field label={label} hint={hint}>{(id) => (
        <select id={id} className="field" value="" onChange={(e) => e.target.value && change([...value, e.target.value])}>
          <option value="">Add a product</option>
          {products.filter((p) => !value.includes(p.handle)).map((p) => <option key={p.id} value={p.handle}>{p.title}</option>)}
        </select>
      )}</Field>
      {value.map((handle) => (
        <div key={handle} className="flex items-center justify-between rounded-md bg-wash px-3 py-1.5">
          {products.find((p) => p.handle === handle)?.title ?? `${handle} (not on sale)`}
          <button type="button" className="btn-quiet py-1" onClick={() => change(value.filter((h) => h !== handle))}>Remove</button>
        </div>
      ))}
    </div>
  )
}

export function PageEditor({ slug }: { slug: string }) {
  const list = useApi("/pages")
  const types = useApi("/section-types")
  if (!list.data || !types.data) return <Page title="Page" back={["pages", "pages"]}><Loading of={list.data ? types : list} /></Page>
  const saved = list.data.pages.find((p: any) => p.slug === slug)
  return <Editor key={slug} slug={slug} saved={saved} types={types.data.section_types} />
}

let nextKey = 0
type Row = { key: number; section: { id?: string; type: string; settings: any } }
function Editor({ slug, saved, types }: { slug: string; saved: any; types: any[] }) {
  const send = useSend()
  const [title, setTitle] = useState(saved?.draft.title ?? slug)
  const [description, setDescription] = useState(saved?.draft.description ?? "")
  const [rows, setRows] = useState<Row[]>(() => (saved?.draft.sections ?? []).map((section: any) => ({ key: nextKey++, section })))
  const [dirty, setDirty] = useState(!saved)
  const edit = (next: Row[]) => { setRows(next); setDirty(true) }
  const move = (i: number, by: number) => { const next = [...rows]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; edit(next) }
  const status = dirty && saved ? "unsaved" : pageStatus(saved)

  const save = () =>
    send.mutateAsync({ method: "PUT", path: `/pages/${slug}`, body: { title, description, sections: rows.map((r) => r.section) } }).then(({ page }) => {
      // New sections get their ids from the server.
      setRows(rows.map((r, i) => ({ key: r.key, section: page.draft.sections[i] })))
      setDirty(false)
    })
  const publish = (published: boolean) => send.mutateAsync({ path: `/pages/${slug}/publish`, body: { published } })
  // Problems are shown through send.error.
  const run = (work: () => Promise<unknown>) => void work().catch(() => {})

  return (
    <Page title={title || slug} back={["pages", "pages"]} actions={<>
      <Status value={status} />
      {saved?.published && <button className="btn-quiet" disabled={send.isPending} onClick={() => run(() => publish(false))}>Unpublish</button>}
      <button className="btn-quiet" disabled={!dirty || send.isPending} onClick={() => run(save)}>Save draft</button>
      <button className="btn" disabled={send.isPending || status === "published"} onClick={() => run(async () => { if (dirty) await save(); await publish(true) })}>Publish</button>
    </>}>
      <Problem error={send.error} />
      <section className="card space-y-3 p-4">
        <Field label="Title">{(id) => <input id={id} className="field" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true) }} />}</Field>
        <Field label="Description for search results (optional)">{(id) => <input id={id} className="field" maxLength={300} value={description} onChange={(e) => { setDescription(e.target.value); setDirty(true) }} />}</Field>
      </section>
      {rows.map(({ key, section }, i) => {
        const type = types.find((t) => t.type === section.type)
        return (
          <section key={key} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="grow font-semibold">{type?.label ?? section.type}</h2>
              <button className="btn-quiet py-1" disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
              <button className="btn-quiet py-1" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>Move down</button>
              <button className="btn-quiet py-1" onClick={() => edit(rows.filter((r) => r.key !== key))}>Remove</button>
            </div>
            {type ? (
              <Settings fields={type.fields} value={section.settings} change={(settings) => edit(rows.map((r) => (r.key === key ? { key, section: { ...section, settings } } : r)))} />
            ) : <p className="text-soft">This store no longer has this kind of section. Remove it to save the page.</p>}
          </section>
        )
      })}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-soft">Add a section:</span>
        {types.map((t) => (
          <button key={t.type} className="btn-quiet" onClick={() => edit([...rows, { key: nextKey++, section: { type: t.type, settings: blanks(t.fields) } }])}>{t.label}</button>
        ))}
      </div>
    </Page>
  )
}
