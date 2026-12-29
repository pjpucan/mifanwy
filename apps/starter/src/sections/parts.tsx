import type { SectionData } from "@openstall/starter-sections"
import Link from "next/link"
import type { ReactNode } from "react"

const bands = { plain: "", tint: "bg-tint", accent: "on-accent bg-accent text-on-accent" }
export const Band = ({ background, children }: { background: keyof typeof bands; children: ReactNode }) => (
  <div className={`${bands[background]} py-12 md:py-16`}><div className="wrap">{children}</div></div>
)
export const SectionTitle = ({ children }: { children: string }) =>
  children ? <h2 className="mb-7 text-2xl font-bold md:text-3xl">{children}</h2> : null

/** Heading, text and button blocks in the order the seller chose. */
export function Words({ blocks, large = false, center = false }: { blocks: SectionData<"hero">["blocks"]; large?: boolean; center?: boolean }) {
  const Heading = large ? "h1" : "h2"
  const size = large ? "text-4xl md:text-5xl" : "text-2xl md:text-3xl"
  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-4 ${center ? "justify-center text-center" : ""}`}>
      {blocks.map((b) => {
        if (b.type === "heading") return <Heading key={b.id} data-block={b.id} className={`w-full font-bold leading-tight ${size}`}>{b.settings.text}</Heading>
        if (b.type === "text") return <p key={b.id} data-block={b.id} className={`max-w-prose basis-full whitespace-pre-line leading-relaxed ${large ? "text-lg" : ""}`}>{b.settings.text}</p>
        return <Link key={b.id} data-block={b.id} href={b.settings.link || "/"} className={`btn ${b.settings.quiet ? "btn-quiet" : ""}`}>{b.settings.label}</Link>
      })}
    </div>
  )
}
