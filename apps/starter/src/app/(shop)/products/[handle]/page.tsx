import type { Metadata } from "next"
import { Picture } from "../../../../components/product-card.tsx"
import { getProduct, orNotFound } from "../../../../lib/store.ts"
import { BuyBox } from "./buy-box.tsx"

type Props = { params: Promise<{ handle: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).handle)
  return { title: product?.title, description: product?.description.slice(0, 160) }
}

export default async function ProductPage({ params }: Props) {
  const product = orNotFound(await getProduct((await params).handle))
  const [main, ...more] = product.images
  return (
    <div className="wrap grid gap-8 py-8 md:grid-cols-2 md:gap-14 md:py-12">
      <div className="space-y-4">
        <Picture src={main} alt={product.title} className="aspect-square w-full" />
        {more.length > 0 && <div className="grid grid-cols-3 gap-4">{more.map((src, i) => <Picture key={src} src={src} alt={`${product.title}, picture ${i + 2}`} className="aspect-square w-full" />)}</div>}
      </div>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">{product.title}</h1>
          {(product.vendor || product.brand) && <p className="mt-1 text-soft">{product.vendor ? `Sold by ${product.vendor.name}` : product.brand}</p>}
        </div>
        <BuyBox product={product} />
        {product.description && <p className="max-w-prose whitespace-pre-line leading-relaxed">{product.description}</p>}
      </div>
    </div>
  )
}
