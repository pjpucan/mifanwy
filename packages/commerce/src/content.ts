import { CommerceError, type Kernel, newId, notFound } from "@commerce/framework"
import { asc, eq, sql } from "drizzle-orm"
import { z } from "zod"
import { pages } from "./schema.ts"

type Common = { label: string; hint?: string; required?: boolean }
type SimpleField = Common &
  (
    | { type: "text" | "long_text"; max?: number }
    | { type: "link" | "image" }
    | { type: "number"; min?: number; max?: number }
    | { type: "toggle" }
    | { type: "choice"; choices: { value: string; label: string }[] }
    /** Product handles. */
    | { type: "products"; max?: number }
  )
/** One setting a seller can edit. The admin draws the right input for each type. */
export type SectionField = SimpleField | (Common & { type: "list"; item_label: string; max?: number; fields: Record<string, SimpleField> })

/**
 * A kind of section sellers can add to a page. A developer defines it once here and draws
 * it once in the storefront. After that, sellers add, edit and reorder it without code.
 */
export type SectionType = { type: string; label: string; fields: Record<string, SectionField> }

/** A path inside the store or a full web address. Refuses `javascript:` and similar. */
const Link = z.string().max(500).regex(/^(\/(?!\/)|https?:\/\/)/, "Start with / or https://")

function fieldSchema(field: SectionField): z.ZodType {
  switch (field.type) {
    case "text":
    case "long_text": {
      const text = z.string().trim().max(field.max ?? (field.type === "text" ? 300 : 20_000))
      return field.required ? text.min(1, `${field.label} is empty`) : text.default("")
    }
    case "link":
    case "image":
      return field.required ? Link : z.union([z.literal(""), Link], { error: "Start with / or https://" }).default("")
    case "number": {
      const number = z.number().min(field.min ?? -1e9).max(field.max ?? 1e9)
      return field.required ? number : number.nullable().default(null)
    }
    case "toggle":
      return z.boolean().default(false)
    case "choice":
      return z.enum(field.choices.map((c) => c.value) as [string, ...string[]]).default(field.choices[0]!.value)
    case "products":
      return z.array(z.string().max(200)).min(field.required ? 1 : 0).max(field.max ?? 24).default([])
    case "list":
      return z.array(settingsSchema(field.fields)).min(field.required ? 1 : 0).max(field.max ?? 50).default([])
  }
}
const settingsSchema = (fields: Record<string, SectionField>) =>
  z.object(Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, fieldSchema(field)])))

export const builtInSections: SectionType[] = [
  {
    type: "hero", label: "Banner",
    fields: {
      heading: { type: "text", label: "Heading", required: true },
      text: { type: "long_text", label: "Text", max: 1000 },
      image: { type: "image", label: "Image address" },
      button_label: { type: "text", label: "Button text", max: 60 },
      button_link: { type: "link", label: "Button link" },
    },
  },
  {
    type: "text", label: "Text",
    fields: { heading: { type: "text", label: "Heading" }, body: { type: "long_text", label: "Text", required: true } },
  },
  {
    type: "image", label: "Image",
    fields: {
      image: { type: "image", label: "Image address", required: true },
      alt: { type: "text", label: "Describe the image", hint: "Read aloud to people who cannot see it" },
      width: { type: "choice", label: "Width", choices: [{ value: "content", label: "Same as text" }, { value: "full", label: "Full page" }] },
    },
  },
  {
    type: "products", label: "Products",
    fields: {
      heading: { type: "text", label: "Heading" },
      products: { type: "products", label: "Products", hint: "Leave empty to show the newest products" },
    },
  },
  {
    type: "faq", label: "Questions and answers",
    fields: {
      heading: { type: "text", label: "Heading" },
      items: {
        type: "list", label: "Questions", item_label: "question", required: true,
        fields: {
          question: { type: "text", label: "Question", required: true },
          answer: { type: "long_text", label: "Answer", required: true },
        },
      },
    },
  },
]

export type Section = { id: string; type: string; settings: Record<string, unknown> }
export type PageContent = { title: string; description: string; sections: Section[] }

export const SavePage = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(300).default(""),
  sections: z
    .array(z.object({ id: z.string().max(60).optional(), type: z.string(), settings: z.record(z.string(), z.unknown()) }))
    .max(100),
})
export const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")

export class Content {
  #kernel: Kernel
  readonly #types = new Map<string, { definition: SectionType; schema: z.ZodType }>()
  constructor(kernel: Kernel) {
    this.#kernel = kernel
    for (const section of builtInSections) this.registerSection(section)
  }

  /** Adds a section type, or replaces a built-in one with the same name. */
  registerSection(definition: SectionType) {
    this.#types.set(definition.type, { definition, schema: settingsSchema(definition.fields) })
  }

  sectionTypes() {
    return [...this.#types.values()].map((t) => t.definition)
  }

  #check(sections: z.output<typeof SavePage>["sections"]): Section[] {
    const ids = new Set<string>()
    return sections.map((section, i) => {
      const type = this.#types.get(section.type)
      if (!type) {
        throw new CommerceError("unknown_section", `Section ${i + 1} uses "${section.type}", which this store no longer has. Remove it to save.`)
      }
      const result = type.schema.safeParse(section.settings)
      if (!result.success) {
        const issue = result.error.issues[0]!
        const field = type.definition.fields[String(issue.path[0])]
        throw new CommerceError("invalid_section", `Section ${i + 1} (${type.definition.label}), ${field?.label ?? "settings"}: ${issue.message}`)
      }
      // Ids stay the same between saves, so an editor can point at a section.
      const id = section.id && !ids.has(section.id) ? section.id : newId("sec")
      ids.add(id)
      return { id, type: section.type, settings: result.data as Record<string, unknown> }
    })
  }

  async list() {
    return this.#kernel.db.select().from(pages).orderBy(asc(pages.slug))
  }

  async #find(slug: string) {
    const [page] = await this.#kernel.db.select().from(pages).where(eq(pages.slug, slug))
    if (!page) throw notFound("Page")
    return page
  }

  getForStaff(slug: string) {
    return this.#find(slug)
  }

  /** What shoppers see, or the draft for someone who has the page's preview token. */
  async getForStore(slug: string, preview?: string) {
    const page = await this.#find(slug)
    const content = preview !== undefined && preview === page.preview_token ? page.draft : page.published
    if (!content) throw notFound("Page")
    // A storefront should never receive a section type that was removed from the store.
    return { slug, ...content, sections: content.sections.filter((s) => this.#types.has(s.type)) }
  }

  /** Saves the draft. Shoppers keep seeing the published version. */
  async save(slug: string, input: z.output<typeof SavePage>) {
    const draft: PageContent = { ...input, sections: this.#check(input.sections) }
    const [page] = await this.#kernel.db
      .insert(pages)
      .values({ id: newId("page"), slug, draft, preview_token: newId("preview") })
      .onConflictDoUpdate({ target: pages.slug, set: { draft, updated_at: sql`now()` } })
      .returning()
    return page!
  }

  async setPublished(slug: string, published: boolean) {
    const page = await this.#find(slug)
    if (published) this.#check(page.draft.sections)
    const [saved] = await this.#kernel.db
      .update(pages)
      .set({ published: published ? sql`${pages.draft}` : null })
      .where(eq(pages.id, page.id))
      .returning()
    return saved!
  }

  async remove(slug: string) {
    const page = await this.#find(slug)
    await this.#kernel.db.delete(pages).where(eq(pages.id, page.id))
  }
}
