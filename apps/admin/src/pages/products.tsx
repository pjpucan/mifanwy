import { useState } from "react"
import { Empty, Field, go, Loading, type Me, money, Page, parseMoney, Problem, Status, toInput, UploadButton, useApi, useSend } from "../lib.tsx"

export function Products() {
  const list = useApi("/products")
  return (
    <Page title="Products" actions={<a className="btn" href="#/products/new">Add product</a>}>
      <Loading of={list} />
      {list.data && (list.data.products.length === 0 ? <Empty>No products yet. Add your first one.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Product</th><th>Brand</th><th>Status</th><th className="text-right">Price from</th></tr></thead>
            <tbody>
              {list.data.products.map((p: any) => (
                <tr key={p.id}>
                  <td><a className="font-medium text-brand hover:underline" href={`#/products/${p.id}`}>{p.title}</a></td>
                  <td className="text-soft">{p.brand}</td><td><Status value={p.status} /></td>
                  <td className="text-right">{p.price_from === null ? "No price" : money(p.price_from, p.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </Page>
  )
}

const slug = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

export function NewProduct({ me }: { me: Me }) {
  const send = useSend()
  const [f, setF] = useState({ title: "", brand: "", description: "", sku_prefix: "", price: "", stock: "0" })
  const [options, setOptions] = useState([{ name: "Colour", values: "" }, { name: "Size", values: "" }])
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value })
  const price = parseMoney(f.price, me.currency)
  const parsed = options
    .map((o) => ({ name: o.name.trim(), values: [...new Set(o.values.split(",").map((v) => v.trim()).filter(Boolean))].map((value) => ({ value })) }))
    .filter((o) => o.name && o.values.length)
  const count = parsed.reduce((n, o) => n * o.values.length, 1)
  const ready = f.title.trim() && f.sku_prefix.trim() && price !== null && /^\d+$/.test(f.stock)
  return (
    <Page title="Add product" back={["products", "products"]}>
      <form
        className="card max-w-2xl space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          send.mutate(
            { path: "/products", body: { ...f, handle: slug(f.title), brand: f.brand || undefined, price, stock: Number(f.stock), currency: me.currency, options: parsed } },
            { onSuccess: ({ product }) => go(`products/${product.id}`) }
          )
        }}
      >
        <Field label="Name">{(id) => <input id={id} className="field" value={f.title} onChange={set("title")} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand (optional)">{(id) => <input id={id} className="field" value={f.brand} onChange={set("brand")} />}</Field>
          <Field label="SKU starts with">{(id) => <input id={id} className="field" value={f.sku_prefix} onChange={set("sku_prefix")} />}</Field>
          <Field label={`Price (${me.currency.toUpperCase()})`}>{(id) => <input id={id} className="field" inputMode="decimal" value={f.price} onChange={set("price")} />}</Field>
          <Field label="Stock of each variant">{(id) => <input id={id} className="field" inputMode="numeric" value={f.stock} onChange={set("stock")} />}</Field>
        </div>
        <Field label="Description">{(id) => <textarea id={id} className="field" rows={3} value={f.description} onChange={set("description")} />}</Field>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Options, with values separated by commas</legend>
          {options.map((o, i) => {
            const change = (part: object) => setOptions(options.map((x, j) => (i === j ? { ...x, ...part } : x)))
            return (
              <div key={i} className="flex gap-2">
                <input aria-label={`Option ${i + 1} name`} className="field max-w-36" value={o.name} onChange={(e) => change({ name: e.target.value })} />
                <input aria-label={`${o.name || `Option ${i + 1}`} values`} className="field" placeholder={i ? "S, M, L" : "Black, White"} value={o.values} onChange={(e) => change({ values: e.target.value })} />
              </div>
            )
          })}
        </fieldset>
        <Problem error={send.error} />
        <button className="btn" disabled={!ready || send.isPending}>Add as draft with {count} {count === 1 ? "variant" : "variants"}</button>
      </form>
    </Page>
  )
}

function StockCell({ variant }: { variant: any }) {
  const send = useSend()
  const [text, setText] = useState(String(variant.stocked))
  const changed = /^\d+$/.test(text) && Number(text) !== variant.stocked
  return (
    <form className="flex items-center justify-end gap-2" onSubmit={(e) => { e.preventDefault(); if (changed) send.mutate({ method: "PUT", path: `/variants/${variant.id}/stock`, body: { stocked: Number(text) } }) }}>
      {send.error && <span role="alert" className="text-sm text-red-800">{send.error.message}</span>}
      {changed && <button className="btn-quiet py-1" disabled={send.isPending}>Save</button>}
      <input aria-label={`Stock of ${variant.sku}`} inputMode="numeric" className="field w-20 py-1 text-right" value={text} onChange={(e) => setText(e.target.value)} />
    </form>
  )
}

export function ProductDetail({ id, me }: { id: string; me: Me }) {
  const found = useApi(`/products/${id}`)
  const send = useSend()
  const [price, setPrice] = useState<string | null>(null)
  const [quantity, setQuantity] = useState("1")
  const p = found.data?.product
  if (!p) return <Page title="Product" back={["products", "products"]}><Loading of={found} /></Page>
  const rules: any[] = p.variants[0]?.prices ?? []
  const text = price ?? (rules[0] ? toInput(rules[0].amount, me.currency) : "")
  const amount = parseMoney(text, me.currency)
  const live = p.status === "published"
  return (
    <Page
      title={p.title} back={["products", "products"]}
      actions={<><Status value={p.status} /><button className={live ? "btn-quiet" : "btn"} disabled={send.isPending} onClick={() => send.mutate({ method: "PATCH", path: `/products/${id}`, body: { status: live ? "draft" : "published" } })}>{live ? "Take off sale" : "Publish"}</button></>}
    >
      <Problem error={send.error} />
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Pictures</h2>
        {p.images.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {p.images.map((url: string, i: number) => {
              const change = (images: string[]) => send.mutate({ method: "PATCH", path: `/products/${id}`, body: { images } })
              const rest = p.images.filter((x: string) => x !== url)
              return (
                <li key={url} className="w-32 space-y-1">
                  <img src={url} alt={`Picture ${i + 1}`} className="aspect-square w-full rounded-md border border-line object-cover" />
                  {i > 0 && <button className="btn-quiet w-full py-1" disabled={send.isPending} onClick={() => change([url, ...rest])}>Make main</button>}
                  <button className="btn-quiet w-full py-1" disabled={send.isPending} onClick={() => change(rest)}>Remove</button>
                </li>
              )
            })}
          </ul>
        )}
        <UploadButton label="Add picture" onDone={(url) => send.mutate({ method: "PATCH", path: `/products/${id}`, body: { images: [...p.images, url] } })} />
      </section>
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Prices</h2>
        <ul className="space-y-1">
          {rules.map((r) => <li key={r.min_quantity}>{money(r.amount, me.currency)} each {r.min_quantity > 1 ? `from ${r.min_quantity} units` : ""}</li>)}
        </ul>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); send.mutate({ method: "PUT", path: `/products/${id}/price`, body: { currency: me.currency, amount, min_quantity: Number(quantity) } }, { onSuccess: () => { setPrice(null); setQuantity("1") } }) }}>
          <Field label="Price each">{(fid) => <input id={fid} className="field w-32" inputMode="decimal" value={text} onChange={(e) => setPrice(e.target.value)} />}</Field>
          <Field label="From quantity">{(fid) => <input id={fid} className="field w-32" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} />}</Field>
          <button className="btn-quiet" disabled={amount === null || !/^[1-9]\d*$/.test(quantity) || send.isPending}>Save for all variants</button>
        </form>
        <p className="text-sm text-soft">Volume prices count every colour and size of this product in the cart.</p>
      </section>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Variant</th><th>SKU</th><th className="text-right">Held by orders</th><th className="text-right">In stock</th></tr></thead>
          <tbody>
            {p.variants.map((v: any) => (
              <tr key={v.id}>
                <td className="font-medium">{Object.values(v.options).join(", ") || "Only one"}</td><td className="text-soft">{v.sku}</td>
                <td className="text-right">{v.reserved}</td><td><StockCell key={v.stocked} variant={v} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  )
}
