import { connection } from "next/server"
import { getProducts } from "../../lib/store.ts"
import { Preview } from "./preview.tsx"

export const metadata = { title: "Preview", robots: { index: false } }

/** The customizer in the admin shows this page and sends it the draft while the seller edits. */
export default async function PreviewPage() {
  await connection()
  const origins = (process.env.ADMIN_ORIGINS ?? "http://localhost:4000,http://localhost:5173").split(",").map((o) => o.trim())
  return <Preview products={await getProducts()} origins={origins} />
}
