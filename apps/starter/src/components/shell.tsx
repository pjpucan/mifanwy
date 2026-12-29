import { imageUrl } from "@openstall/client"
import { site as siteType, type SiteData } from "@openstall/starter-sections"
import { blankSettings } from "@openstall/commerce/sections"
import Link from "next/link"
import type { ReactNode } from "react"
import { apiUrl } from "../config.ts"
import { theme } from "../lib/theme.ts"

/** Used until someone publishes the store settings. */
export const blankSite: SiteData = { id: "site", type: "site", settings: blankSettings(siteType.fields) as SiteData["settings"], blocks: [] }

/** Header, footer and colours around every page. `data-section` and `data-block` let the customizer find things. */
export function Shell({ site, cartCount, children }: { site: SiteData; cartCount: number; children: ReactNode }) {
  const { name, logo, announcement, footer } = site.settings
  return (
    <div style={theme(site.settings)} className="flex min-h-screen flex-col bg-paper text-ink">
      <header data-section={site.id}>
        {announcement && <p className="bg-accent px-5 py-2 text-center text-sm font-medium text-on-accent">{announcement}</p>}
        <div className="border-b border-line">
          <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-1 py-3">
            <Link href="/" className="mr-auto py-1.5 text-xl font-bold">
              {logo ? <img src={imageUrl(apiUrl, logo)} alt={name} className="h-9 w-auto" /> : name}
            </Link>
            <nav aria-label="Main" className="order-last flex w-full gap-6 overflow-x-auto md:order-none md:w-auto">
              {site.blocks.map((b) => <Link key={b.id} data-block={b.id} href={b.settings.link || "/"} className="shrink-0 py-2 hover:underline">{b.settings.label}</Link>)}
            </nav>
            <Link href="/cart" className="py-2 font-medium hover:underline">Cart{cartCount > 0 && ` (${cartCount})`}</Link>
          </div>
        </div>
      </header>
      <main className="grow">{children}</main>
      <footer data-section={site.id} className="mt-auto border-t border-line">
        <div className="wrap flex flex-wrap justify-between gap-4 py-8 text-sm text-soft">
          <p className="max-w-prose whitespace-pre-line">{footer || name}</p>
        </div>
      </footer>
    </div>
  )
}
