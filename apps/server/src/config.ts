import { type PaymentProvider, testPayments } from "@commerce/commerce"
import type { CommerceModule } from "@commerce/framework"
import { warehouse } from "@commerce/warehouse"
import { z } from "zod"

const Env = z.object({
  DATABASE_URL: z.string().min(1, "Set DATABASE_URL to your PostgreSQL address"),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default("127.0.0.1"),
  CURRENCY: z.string().length(3).toLowerCase().default("usd"),
  STOREFRONT_ORIGINS: z.string().default("http://localhost:3000,http://localhost:4321"),
  TEST_PAYMENTS: z.enum(["true", "false"]).default("false"),
  SECURE_COOKIES: z.enum(["true", "false"]).default("true"),
  TRUST_PROXY: z.enum(["true", "false"]).default("false"),
  UNPAID_ORDER_MINUTES: z.coerce.number().int().min(10).default(60),
})
const parsed = Env.safeParse(process.env)
if (!parsed.success) {
  console.error(`Settings problem:\n${z.prettifyError(parsed.error)}`)
  process.exit(1)
}
export const env = parsed.data

// ---- Choose what your store is made of ----

/** Add-ons. Write your own with the same `CommerceModule` shape. */
export const modules: CommerceModule[] = [warehouse()]

/** Payment methods. Add a gateway by writing a `PaymentProvider`. Pay by invoice is built in. */
export const payments: PaymentProvider[] = [...(env.TEST_PAYMENTS === "true" ? [testPayments] : [])]
