import type { Page } from "@openstall/client"
import { getProducts } from "../lib/store.ts"
import { needsProducts, Sections } from "../sections/index.tsx"

export type Search = Promise<{ preview?: string | string[] }>
/** `?preview=` with the page's secret token shows its draft. */
export const tokenOf = async (search: Search) => [(await search).preview].flat()[0]

export async function ContentPage({ page }: { page: Page }) {
  return <Sections sections={page.sections} products={needsProducts(page.sections) ? await getProducts() : []} />
}
