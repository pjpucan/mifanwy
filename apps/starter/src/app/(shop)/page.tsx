import type { Metadata } from "next"
import { ContentPage, type Search, tokenOf } from "../../components/content-page.tsx"
import { ProductGrid } from "../../components/product-card.tsx"
import { getPage, getProducts } from "../../lib/store.ts"

export async function generateMetadata(): Promise<Metadata> {
  return { description: (await getPage("home"))?.description || undefined }
}

export default async function Home({ searchParams }: { searchParams: Search }) {
  const page = await getPage("home", await tokenOf(searchParams))
  if (page) return <ContentPage page={page} />
  // Until a page named "home" is published, the front page lists the products.
  return <div className="wrap py-12"><h1 className="mb-7 text-3xl font-bold">Products</h1><ProductGrid products={await getProducts()} /></div>
}
