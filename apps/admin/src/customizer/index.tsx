import { type Block, blankSettings, type FromPreview, type PageContent, type Section, type SectionType, withDefaults } from "@openstall/commerce/sections"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useRef, useState } from "react"
import { api, Field, go, Loading, type Me, Page, Problem, Status, useApi } from "../lib.tsx"
import { pageStatus, same } from "../pages/content.tsx"
import { copyBlock, copySection, type Doc, insertAfter, moved, useHistory } from "./document.ts"
import { Settings } from "./fields.tsx"
import { BlockList, SectionList } from "./outline.tsx"
import { PreviewFrame } from "./preview.tsx"

type SavedPage = { slug: string; draft: PageContent; published: PageContent | null }
type SavedSite = { draft: Section | null; published: Section | null }
type Definitions = { section_types: SectionType[]; site_type: SectionType | null }

export function Customizer({ slug, me }: { slug: string; me: Me }) {
  const pages = useApi<{ pages: SavedPage[] }>("/pages")
  const types = useApi<Definitions>("/section-types")
  const site = useApi<{ site: SavedSite }>("/site")
  if (!pages.data || !types.data || !site.data) {
    return <Page title="Page" back={["pages", "pages"]}><Loading of={[pages, types, site].find((q) => q.error) ?? pages} /></Page>
  }
  return <Editor slug={slug} me={me} pages={pages.data.pages} site={site.data.site} {...types.data} />
}

const PAGE = "page"
const button = "btn-quiet px-3 py-1.5"

function Editor({ slug, me, pages, site: savedSite, section_types: types, site_type: siteType }: { slug: string; me: Me; pages: SavedPage[]; site: SavedSite } & Definitions) {
  const client = useQueryClient()
  const typeOf = (section: Section) => types.find((t) => t.type === section.type)
  const page = pages.find((p) => p.slug === slug)

  const [start] = useState<Doc>(() => ({
    title: page?.draft.title ?? slug, description: page?.draft.description ?? "",
    sections: (page?.draft.sections ?? []).map((s) => { const type = typeOf(s); return type ? withDefaults(s, type) : s }),
    site: siteType && (savedSite.draft ? withDefaults(savedSite.draft, siteType) : { id: "site", type: siteType.type, settings: blankSettings(siteType.fields), blocks: [] }),
  }))
  const { doc, edit, undo, redo } = useHistory(start)
  /** What the server has. A page that was never saved counts as changed. */
  const [saved, setSaved] = useState<Doc | null>(page ? start : null)
  /** "page", a section id, or "section id/block id". */
  const [selected, setSelected] = useState<string | null>(null)
  const [phone, setPhone] = useState(false)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const dirty = !same(doc, saved)
  const pageOf = (d: Doc): PageContent => ({ title: d.title, description: d.description, sections: d.sections })

  const write = async (d: Doc) => {
    if (!saved || !same(pageOf(d), pageOf(saved))) await api("PUT", `/pages/${slug}`, pageOf(d))
    if (d.site && (!savedSite.draft || !same(d.site, saved?.site))) await api("PUT", "/site", d.site)
    setSaved(d)
  }
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
      await client.invalidateQueries()
      return true
    } catch (problem) {
      setError(problem as Error)
      return false
    } finally {
      setBusy(false)
    }
  }
  const save = () => run(() => write(doc))
  const publish = () => run(async () => {
    await write(doc)
    await api("POST", `/pages/${slug}/publish`, { published: true })
    if (doc.site) await api("POST", "/site/publish")
  })

  useEffect(() => { document.title = `${doc.title || slug} | Customize` }, [doc.title, slug])

  // The keyboard shortcuts and the leave warning always see the latest state through this.
  const live = useRef({ dirty, save, undo, redo })
  live.current = { dirty, save, undo, redo }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (live.current.dirty) e.preventDefault() }
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const key = e.key.toLowerCase()
      const act = key === "s" ? live.current.save : key === "z" ? (e.shiftKey ? live.current.redo : live.current.undo) : key === "y" ? live.current.redo : undefined
      if (act === undefined) return
      e.preventDefault()
      act?.()
    }
    addEventListener("beforeunload", warn)
    addEventListener("keydown", keys)
    return () => { removeEventListener("beforeunload", warn); removeEventListener("keydown", keys) }
  }, [])
  const leave = (to: string) => (dirty ? setLeaving(to) : go(to))

  // ---- Changes ----
  const [sectionId, blockId] = selected?.split("/") ?? []
  const isSite = !!doc.site && sectionId === doc.site.id
  const section = isSite ? doc.site : doc.sections.find((s) => s.id === sectionId)
  const type = section && (isSite ? siteType : typeOf(section))
  const block = section?.blocks.find((b) => b.id === blockId)
  const blockType = block && type?.blocks?.find((t) => t.type === block.type)

  const changeSections = (change: (sections: Section[]) => Section[]) => edit((d) => ({ ...d, sections: change(d.sections) }))
  const changeSection = (id: string, change: (section: Section) => Section, key?: string) =>
    edit((d) => (d.site?.id === id ? { ...d, site: change(d.site) } : { ...d, sections: d.sections.map((s) => (s.id === id ? change(s) : s)) }), key)
  const changeBlocks = (id: string, change: (blocks: Block[]) => Block[], key?: string) =>
    changeSection(id, (s) => ({ ...s, blocks: change(s.blocks) }), key)
  const moveSection = (id: string, by: number) =>
    changeSections((list) => { const i = list.findIndex((s) => s.id === id); return moved(list, i, i + by) })
  const removeSection = (id: string) => { changeSections((list) => list.filter((s) => s.id !== id)); setSelected(null) }

  const command = (c: FromPreview) => {
    if (c.type === "select") setSelected(c.block ? `${c.section}/${c.block}` : c.section)
    if (c.type === "move") moveSection(c.section, c.by)
    if (c.type === "remove") removeSection(c.section)
  }

  const blocksOf = (s: Section, t: SectionType | null | undefined) => t?.blocks && (
    <BlockList section={s} type={t} selected={s.id === sectionId ? (blockId ?? null) : null} select={(b) => setSelected(`${s.id}/${b.id}`)}
      move={(from, to) => changeBlocks(s.id, (list) => moved(list, from, to))}
      add={(b) => { changeBlocks(s.id, (list) => insertAfter(list, blockId, b)); setSelected(`${s.id}/${b.id}`) }} />
  )

  // Sending a new object only when something changed keeps the preview calm.
  const content = useMemo(() => ({ page: pageOf(doc), site: doc.site, selected }), [doc, selected])

  const status = dirty ? "unsaved" : pageStatus(page)
  const siteWaiting = !dirty && !!savedSite.draft && !same(savedSite.draft, savedSite.published)
  const canPublish = dirty || siteWaiting || status !== "published"
  const others = pages.some((p) => p.slug === slug) ? pages : [...pages, { slug, draft: { title: doc.title }, published: null } as unknown as SavedPage]
  const menuItem = (id: string, label: string) => (
    <button aria-current={selected === id} className={`w-full cursor-pointer rounded-md px-3 py-2 text-left font-medium ${selected === id ? "bg-brand text-white" : "hover:bg-wash"}`} onClick={() => setSelected(id)}>{label}</button>
  )

  const list = section?.blocks ?? []
  const place = block ? list.indexOf(block) : section ? doc.sections.indexOf(section) : -1
  const last = (block ? list : doc.sections).length - 1

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2">
        <button className={button} onClick={() => leave("pages")}>Exit</button>
        <select aria-label="Page" className="field w-auto max-w-44 py-1.5" value={slug} onChange={(e) => leave(`pages/${e.target.value}`)}>
          {others.map((p) => <option key={p.slug} value={p.slug}>{p.draft.title}</option>)}
        </select>
        <Status value={siteWaiting && status === "published" ? "unpublished changes" : status} />
        <div className="ml-auto flex flex-wrap gap-2">
          <div className="hidden gap-2 lg:flex" role="group" aria-label="Preview size">
            {[false, true].map((p) => <button key={String(p)} aria-pressed={phone === p} className={`${button} ${phone === p ? "border-brand! text-brand" : ""}`} onClick={() => setPhone(p)}>{p ? "Phone" : "Desktop"}</button>)}
          </div>
          <button className={button} disabled={!undo} onClick={() => undo?.()}>Undo</button>
          <button className={button} disabled={!redo} onClick={() => redo?.()}>Redo</button>
          <button className={button} disabled={!dirty || busy} onClick={save}>Save draft</button>
          <button className="btn py-1.5" disabled={!canPublish || busy} onClick={publish}>Publish</button>
        </div>
      </header>
      {leaving && (
        <div role="alert" className="flex flex-wrap items-center gap-2 bg-amber-100 px-4 py-2 text-amber-900">
          <p className="mr-auto">Some changes are not saved.</p>
          <button className={button} onClick={() => setLeaving(null)}>Keep editing</button>
          <button className={button} onClick={() => go(leaving)}>Leave without saving</button>
          <button className="btn py-1.5" disabled={busy} onClick={async () => { if (await save()) go(leaving); else setLeaving(null) }}>Save draft and leave</button>
        </div>
      )}
      <Problem error={error} />
      <div className="flex min-h-0 grow flex-col lg:flex-row">
        <div className="order-1 flex h-[42vh] min-w-0 shrink-0 bg-stone-200 lg:order-2 lg:h-auto lg:shrink lg:grow lg:p-3">
          {me.storefront_url
            ? <PreviewFrame storefront={me.storefront_url} content={content} phone={phone} onCommand={command} />
            : <p className="m-auto max-w-sm p-4 text-center text-soft">Set STOREFRONT_URL on the server to see the store here while you edit.</p>}
        </div>
        <nav aria-label="Page outline" className={`order-2 w-full grow space-y-1 overflow-y-auto bg-white p-2 lg:order-1 lg:block lg:w-72 lg:shrink-0 lg:grow-0 lg:border-r lg:border-line ${selected ? "hidden" : ""}`}>
          {menuItem(PAGE, "Page settings")}
          {doc.site && siteType && menuItem(doc.site.id, siteType.label)}
          {isSite && blocksOf(doc.site!, siteType)}
          <h2 className="px-3 pt-3 pb-1 text-sm text-soft">Sections</h2>
          <SectionList sections={doc.sections} types={types} selected={selected} select={(s) => setSelected(s.id)}
            move={(from, to) => changeSections((l) => moved(l, from, to))}
            add={(s) => { changeSections((l) => insertAfter(l, sectionId, s)); setSelected(s.id) }}
            blocksOf={(s) => blocksOf(s, typeOf(s))} />
        </nav>
        <section aria-label="Settings" className={`order-3 w-full grow space-y-4 overflow-y-auto bg-white p-4 lg:block lg:w-80 lg:shrink-0 lg:grow-0 lg:border-l lg:border-line ${selected ? "" : "hidden"}`}>
          <button className={`${button} lg:hidden`} onClick={() => setSelected(blockId ? sectionId! : null)}>Back</button>
          {selected === PAGE ? (
            <>
              <h2 className="text-lg font-semibold">Page settings</h2>
              <Field label="Title">{(id) => <input id={id} className="field" maxLength={200} value={doc.title} onChange={(e) => edit((d) => ({ ...d, title: e.target.value }), "title")} />}</Field>
              <Field label="Description" hint="Search engines show this under the title">{(id) => <textarea id={id} className="field" rows={4} maxLength={300} value={doc.description} onChange={(e) => edit((d) => ({ ...d, description: e.target.value }), "description")} />}</Field>
              {page?.published && <button className={button} disabled={busy} onClick={() => run(() => api("POST", `/pages/${slug}/publish`, { published: false }))}>Take this page off the store</button>}
            </>
          ) : section ? (
            <>
              <h2 className="text-lg font-semibold">{block ? (blockType?.label ?? block.type) : (type?.label ?? section.type)}</h2>
              {(block ? blockType : type) ? (
                <Settings key={selected} fields={(block ? blockType : type)!.fields} values={(block ?? section).settings}
                  change={(name, value) => {
                    const set = <T extends Block>(part: T): T => ({ ...part, settings: { ...part.settings, [name]: value } })
                    const key = `${selected}.${name}`
                    if (block) changeBlocks(section.id, (l) => l.map((b) => (b.id === block.id ? set(b) : b)), key)
                    else changeSection(section.id, set, key)
                  }} />
              ) : <p className="text-soft">This store no longer has this kind of {block ? "block" : "section"}. Remove it to save the page.</p>}
              {/* On small screens the outline is hidden, so blocks are listed here too. */}
              {!block && <div className="lg:hidden">{blocksOf(section, type)}</div>}
              {(block || !isSite) && (
                <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
                  <button className={button} disabled={place <= 0} onClick={() => (block ? changeBlocks(section.id, (l) => moved(l, place, place - 1)) : moveSection(section.id, -1))}>Move up</button>
                  <button className={button} disabled={place === last} onClick={() => (block ? changeBlocks(section.id, (l) => moved(l, place, place + 1)) : moveSection(section.id, 1))}>Move down</button>
                  <button className={button} onClick={() => {
                    if (block) { const copy = copyBlock(block); changeBlocks(section.id, (l) => insertAfter(l, block.id, copy)); setSelected(`${section.id}/${copy.id}`) }
                    else { const copy = copySection(section); changeSections((l) => insertAfter(l, section.id, copy)); setSelected(copy.id) }
                  }}>Duplicate</button>
                  <button className={button} onClick={() => {
                    if (block) { changeBlocks(section.id, (l) => l.filter((b) => b.id !== block.id)); setSelected(section.id) }
                    else removeSection(section.id)
                  }}>Remove</button>
                </div>
              )}
            </>
          ) : <p className="text-soft">Pick a section in the list, or click it in the preview, to change it.</p>}
        </section>
      </div>
    </div>
  )
}
