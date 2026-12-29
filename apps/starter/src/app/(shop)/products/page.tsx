import { ProductGrid } from "../../../components/product-card.tsx"
import { getProducts } from "../../../lib/store.ts"

export const metadata = { title: "Products" }

export default async function ProductsPage() {
  const products = await getProducts()
  return (
    <div className="wrap py-12">
      <h1 className="mb-7 text-3xl font-bold">Products</h1>
      {products.length ? <ProductGrid products={products} /> : <p>No products are on sale yet.</p>}
    </div>
  )
}
