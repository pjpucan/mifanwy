"use client"
import type { ProductSummary } from "@openstall/client"
import type { FromPreview, ToPreview } from "@openstall/commerce/sections"
import type { SiteData } from "@openstall/starter-sections"
import { useEffect, useState } from "react"
import { blankSite, Shell } from "../../components/shell.tsx"
import { Sections } from "../../sections/index.tsx"

type Command = FromPreview extends infer M ? (M extends { source: string } ? Omit<M, "source"> : never) : never

export function Preview({ products, origins }: { products: ProductSummary[]; origins: string[] }) {
  const [shown, setShown] = useState<ToPreview | null>(null)
  const [admin, setAdmin] = useState<string | null>(null)
  const [spot, setSpot] = useState<{ top: number; index: number } | null>(null)

  useEffect(() => {
    const receive = (event: MessageEvent<ToPreview>) => {
      if (event.source !== window.parent || !origins.includes(event.origin) || event.data?.source !== "customizer") return
      setAdmin(event.origin)
      setShown(event.data)
    }
    addEventListener("message", receive)
    // The admin's address is not known yet. This message says nothing secret.
    window.parent.postMessage({ source: "store-preview", type: "ready" } satisfies FromPreview, "*")
    return () => removeEventListener("message", receive)
  }, [origins])

  const send = (command: Command) => admin && window.parent.postMessage({ source: "store-preview", ...command }, admin)
  const selected = shown?.selected
  const [sectionId, blockId] = selected?.split("/") ?? []
  const sections = shown?.page.sections ?? []

  // Brings the selected part into view when the seller picks it in the list.
  useEffect(() => {
    if (!sectionId) return
    const part = document.querySelector(blockId ? `[data-block="${CSS.escape(blockId)}"]` : `[data-section="${CSS.escape(sectionId)}"]`)
    if (!part) return
    const { top, bottom } = part.getBoundingClientRect()
    if (top < 0 || top > innerHeight - 80 || (bottom > innerHeight && bottom - top < innerHeight)) part.scrollIntoView({ block: bottom - top < innerHeight ? "center" : "start" })
  }, [sectionId, blockId])

  // Keeps the small toolbar on the selected section while the page changes height.
  useEffect(() => {
    const place = () => {
      const index = sections.findIndex((s) => s.id === sectionId)
      const part = index < 0 ? null : document.querySelector(`main [data-section="${CSS.escape(sections[index]!.id)}"]`)
      setSpot(part ? { index, top: part.getBoundingClientRect().top + scrollY } : null)
    }
    place()
    const watcher = new ResizeObserver(place)
    watcher.observe(document.body)
    return () => watcher.disconnect()
  }, [shown, sectionId])

  if (!shown) return <p className="p-8 text-center">This page shows your changes inside the customizer.</p>
  const outline = (id: string, style: string) => `[data-section="${CSS.escape(id)}"]${style}`
  return (
    <div
      onClickCapture={(event) => {
        const target = event.target as HTMLElement
        if (target.closest("[data-toolbar]")) return
        event.preventDefault()
        event.stopPropagation()
        const section = target.closest<HTMLElement>("[data-section]")?.dataset.section
        if (section) send({ type: "select", section, block: target.closest<HTMLElement>("[data-block]")?.dataset.block })
      }}
      onSubmitCapture={(event) => event.preventDefault()}
    >
      <style>{`
        [data-section], [data-block] { cursor: pointer; }
        [data-section]:hover { outline: 2px solid #2563eb80; outline-offset: -2px; }
        ${sectionId ? outline(sectionId, "{ outline: 2px solid #2563eb; outline-offset: -2px; }") : ""}
        ${blockId ? `[data-block="${CSS.escape(blockId)}"] { outline: 2px dashed #2563eb; outline-offset: 4px; }` : ""}
      `}</style>
      {spot && sectionId && (
        <div data-toolbar className="absolute right-3 z-50 flex overflow-hidden rounded-md bg-[#2563eb] font-sans text-sm font-medium text-white shadow-lg" style={{ top: spot.top + 10 }}>
          <button className="cursor-pointer px-3 py-2 hover:bg-white/20 disabled:opacity-40" disabled={spot.index === 0} onClick={() => send({ type: "move", section: sectionId, by: -1 })}>Move up</button>
          <button className="cursor-pointer px-3 py-2 hover:bg-white/20 disabled:opacity-40" disabled={spot.index === sections.length - 1} onClick={() => send({ type: "move", section: sectionId, by: 1 })}>Move down</button>
          <button className="cursor-pointer px-3 py-2 hover:bg-white/20" onClick={() => send({ type: "remove", section: sectionId })}>Remove</button>
        </div>
      )}
      <Shell site={(shown.site as SiteData | null) ?? blankSite} cartCount={0}>
        {sections.length ? <Sections sections={sections} products={products} /> : <p className="wrap py-24 text-center text-soft">This page is empty. Add a section to start.</p>}
      </Shell>
    </div>
  )
}
