import type { Metadata } from "next"
import type { ReactNode } from "react"
import { blankSite, Shell } from "../../components/shell.tsx"
import { getCart, getSite } from "../../lib/store.ts"

export async function generateMetadata(): Promise<Metadata> {
  const name = ((await getSite()) ?? blankSite).settings.name
  return { title: { default: name, template: `%s | ${name}` } }
}

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [site, cart] = await Promise.all([getSite(), getCart()])
  return <Shell site={site ?? blankSite} cartCount={cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0}>{children}</Shell>
}
