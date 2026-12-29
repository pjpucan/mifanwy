import { type Block, blankSettings, type BlockType, type Section, type SectionType } from "@openstall/commerce/sections"
import { useState } from "react"

/** Everything the customizer edits: one page and the store-wide settings. */
export type Doc = { title: string; description: string; sections: Section[]; site: Section | null }

const freshId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`

export const newBlock = (type: BlockType): Block => ({ id: freshId("blk"), type: type.type, settings: blankSettings(type.fields) })
export const newSection = (type: SectionType): Section => ({
  id: freshId("sec"), type: type.type, settings: blankSettings(type.fields),
  blocks: (type.starts_with ?? []).flatMap((name) => {
    const block = type.blocks?.find((b) => b.type === name)
    return block ? [newBlock(block)] : []
  }),
})
export const copyBlock = (block: Block): Block => ({ ...structuredClone(block), id: freshId("blk") })
export const copySection = (section: Section): Section => ({ ...structuredClone(section), id: freshId("sec"), blocks: section.blocks.map(copyBlock) })

export function moved<T>(list: T[], from: number, to: number) {
  if (from < 0 || to < 0 || to >= list.length) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
/** Puts an item after the one with this id, or at the end. */
export function insertAfter<T extends { id: string }>(list: T[], id: string | undefined, item: T) {
  const at = list.findIndex((x) => x.id === id)
  return at < 0 ? [...list, item] : list.toSpliced(at + 1, 0, item)
}

type History = { past: Doc[]; now: Doc; future: Doc[]; key: string | null; at: number }

/** The document with undo. Quick edits with the same key, such as typing in one box, undo together. */
export function useHistory(start: Doc) {
  const [h, setH] = useState<History>({ past: [], now: start, future: [], key: null, at: 0 })
  return {
    doc: h.now,
    edit: (change: (doc: Doc) => Doc, key: string | null = null) =>
      setH((h) => {
        const now = change(h.now)
        if (now === h.now) return h
        const joins = key !== null && key === h.key && Date.now() - h.at < 1500
        return { past: joins ? h.past : [...h.past.slice(-99), h.now], now, future: [], key, at: Date.now() }
      }),
    undo: h.past.length
      ? () => setH((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], key: null, at: 0 } : h))
      : null,
    redo: h.future.length
      ? () => setH((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0]!, future: h.future.slice(1), key: null, at: 0 } : h))
      : null,
  }
}
