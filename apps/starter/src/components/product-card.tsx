import { formatMoney, imageUrl, type ProductSummary } from "@openstall/client"
import Link from "next/link"
import { apiUrl, locale } from "../config.ts"

export function Picture({ src, alt, className = "" }: { src: string | null | undefined; alt: string; className?: string }) {
  return src
    ? <img src={imageUrl(apiUrl, src)} alt={alt} loading="lazy" className={`rounded-theme bg-tint object-cover ${className}`} />
    : <div aria-hidden className={`rounded-theme bg-tint ${className}`} />
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/products/${p.handle}`} className="group block">
            <Picture src={p.images[0]} alt="" className="aspect-square w-full" />
            <h3 className="mt-3 font-medium group-hover:underline">{p.title}</h3>
            {p.price_from !== null && <p className="opacity-75">{formatMoney(p.price_from, p.currency, locale)}</p>}
          </Link>
        </li>
      ))}
    </ul>
  )
}
