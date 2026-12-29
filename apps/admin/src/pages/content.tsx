import { useState } from "react"
import { Empty, Field, go, Loading, Page, Status, useApi } from "../lib.tsx"

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export const pageStatus = (p: any) => (!p?.published ? "draft" : same(p.published, p.draft) ? "published" : "unpublished changes")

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
