/**
 * One component for each kind of section. The definitions, which decide what a seller can
 * edit, are in `packages/starter-sections`. TypeScript complains here until every
 * definition has a component.
 */
import type { ProductSummary, Section } from "@openstall/client"
import type { SectionData, SectionName } from "@openstall/starter-sections"
import type { ReactNode } from "react"
import { Picture, ProductGrid } from "../components/product-card.tsx"
import { Band, SectionTitle, Words } from "./parts.tsx"

type Props<N extends SectionName> = SectionData<N> & { products: ProductSummary[] }

function Hero({ settings, blocks }: Props<"hero">) {
  const { image, layout, height, background } = settings
  if (image && layout === "behind") {
    const heights = { small: "min-h-72", medium: "min-h-[28rem]", tall: "min-h-[40rem]" }
    return (
      <div className={`relative flex items-end ${heights[height]}`}>
        <Picture src={image} alt="" className="absolute inset-0 size-full rounded-none!" />
        <div className="absolute inset-0 bg-black/50" />
        <div className="wrap relative py-12 text-white"><Words blocks={blocks} large /></div>
      </div>
    )
  }
  const heights = { small: "md:h-72", medium: "md:h-[26rem]", tall: "md:h-[36rem]" }
  return (
    <Band background={background}>
      <div className={image ? "grid items-center gap-8 md:grid-cols-2 md:gap-14" : ""}>
        <Words blocks={blocks} large />
        {image && <Picture src={image} alt="" className={`h-72 w-full ${heights[height]}`} />}
      </div>
    </Band>
  )
}

const RichText = ({ settings, blocks }: Props<"rich_text">) => (
  <Band background={settings.background}><Words blocks={blocks} center={settings.align === "center"} /></Band>
)

const ImageText = ({ settings, blocks }: Props<"image_text">) => (
  <Band background={settings.background}>
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
      <Picture src={settings.image} alt={settings.alt} className={`aspect-4/3 w-full ${settings.side === "right" ? "md:order-last" : ""}`} />
      <Words blocks={blocks} />
    </div>
  </Band>
)

function Products({ settings, products }: Props<"products">) {
  const chosen = settings.products.flatMap((handle) => products.find((p) => p.handle === handle) ?? [])
  const shown = settings.products.length ? chosen : products.slice(0, settings.count ?? 4)
  return (
    <Band background={settings.background}>
      <SectionTitle>{settings.heading}</SectionTitle>
      {shown.length ? <ProductGrid products={shown} /> : <p>No products are on sale yet.</p>}
    </Band>
  )
}

const Columns = ({ settings, blocks }: Props<"columns">) => (
  <Band background={settings.background}>
    <SectionTitle>{settings.heading}</SectionTitle>
    <div className="grid gap-8 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
      {blocks.map((b) => (
        <div key={b.id} data-block={b.id}>
          {b.settings.image && <Picture src={b.settings.image} alt="" className="mb-4 aspect-4/3 w-full" />}
          <h3 className="text-lg font-semibold">{b.settings.title}</h3>
          <p className="mt-1.5 whitespace-pre-line leading-relaxed opacity-80">{b.settings.text}</p>
        </div>
      ))}
    </div>
  </Band>
)

const Faq = ({ settings, blocks }: Props<"faq">) => (
  <Band background={settings.background}>
    <SectionTitle>{settings.heading}</SectionTitle>
    <div className="max-w-3xl divide-y divide-current/20 border-y border-current/20">
      {blocks.map((b) => (
        <details key={b.id} data-block={b.id} className="group py-4">
          <summary className="flex cursor-pointer list-none justify-between gap-4 font-semibold">
            {b.settings.question}<span aria-hidden className="group-open:rotate-45">+</span>
          </summary>
          <p className="mt-2 whitespace-pre-line leading-relaxed opacity-80">{b.settings.answer}</p>
        </details>
      ))}
    </div>
  </Band>
)

const parts: { [N in SectionName]: (props: Props<N>) => ReactNode } = {
  hero: Hero, rich_text: RichText, image_text: ImageText, products: Products, columns: Columns, faq: Faq,
}

export function Sections({ sections, products }: { sections: Section[]; products: ProductSummary[] }) {
  return sections.map((section) => {
    // The API only sends sections and settings that match the definitions.
    const Part = parts[section.type as SectionName] as ((props: Section & { products: ProductSummary[] }) => ReactNode) | undefined
    return Part && <section key={section.id} data-section={section.id}><Part {...section} products={products} /></section>
  })
}
export const needsProducts = (sections: Section[]) => sections.some((s) => s.type === "products")
