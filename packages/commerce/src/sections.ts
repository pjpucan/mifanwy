/** Shared by the server, the admin and storefronts, so it must not import anything from Node. */

type Common = { label: string; hint?: string; required?: boolean }
/** One setting a seller can edit. The customizer draws the right input for each type. */
export type Field = Common &
  (
    | { type: "text" | "long_text"; max?: number; default?: string }
    | { type: "link" | "image" }
    /** Written as #rrggbb. */
    | { type: "color"; default: string }
    | { type: "number"; min?: number; max?: number; default?: number }
    | { type: "toggle"; default?: boolean }
    | { type: "choice"; choices: { value: string; label: string }[]; default?: string }
    /** Product handles. */
    | { type: "products"; max?: number }
  )
export type Fields = Record<string, Field>

/** A piece inside a section, such as a heading or a button. Sellers can add, move and remove them. */
export type BlockType = { type: string; label: string; fields: Fields; max?: number }

/**
 * A kind of section. A developer defines it once here and draws it once in the storefront.
 * After that, sellers use it on any page without code.
 */
export type SectionType = {
  type: string
  label: string
  fields: Fields
  blocks?: BlockType[]
  max_blocks?: number
  /** Blocks a new section starts with, by type. */
  starts_with?: string[]
}

export type Block = { id: string; type: string; settings: Record<string, unknown> }
export type Section = Block & { blocks: Block[] }
export type PageContent = { title: string; description: string; sections: Section[] }

export function blankSettings(fields: Fields): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, f]) => {
      if (f.type === "products") return [key, []]
      if (f.type === "toggle") return [key, f.default ?? false]
      if (f.type === "number") return [key, f.default ?? null]
      if (f.type === "choice") return [key, f.default ?? f.choices[0]!.value]
      return [key, ("default" in f && f.default) || ""]
    })
  )
}

/** Messages between the customizer and the store shown inside it. */
export type ToPreview = { source: "customizer"; page: PageContent; site: Section | null; selected: string | null }
export type FromPreview =
  | { source: "store-preview"; type: "ready" }
  | { source: "store-preview"; type: "select"; section: string; block?: string }
  | { source: "store-preview"; type: "move"; section: string; by: 1 | -1 }
  | { source: "store-preview"; type: "remove"; section: string }
