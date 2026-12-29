import { cashOnDelivery, diskStorage, type PaymentProvider, testPayments } from "@openstall/commerce"
import type { CommerceModule } from "@openstall/framework"
import { payMongo, payMongoMethods } from "@openstall/paymongo"
import { starterSections } from "@openstall/starter-sections"
import { warehouse } from "@openstall/warehouse"
import { z } from "zod"

const Env = z.object({
  DATABASE_URL: z.string().min(1, "Set DATABASE_URL to your PostgreSQL address"),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default("127.0.0.1"),
  CURRENCY: z.string().length(3).toLowerCase().default("usd"),
  STOREFRONT_ORIGINS: z.string().default("http://localhost:3000,http://localhost:4321"),
  STOREFRONT_URL: z.url().optional(),
  STOREFRONT_KEY: z.string().min(20).optional(),
  IMAGE_FOLDER: z.string().default("./uploads"),
  TEST_PAYMENTS: z.enum(["true", "false"]).default("false"),
  CASH_ON_DELIVERY: z.enum(["true", "false"]).default("false"),
  /** In the smallest unit, so 500000 is ₱5,000. */
  CASH_ON_DELIVERY_LIMIT: z.coerce.number().int().min(1).optional(),
  PAYMONGO_SECRET_KEY: z.string().regex(/^sk_(test|live)_/, "Must start with sk_test_ or sk_live_").optional(),
  PAYMONGO_WEBHOOK_SECRET: z.string().min(1).optional(),
  PAYMONGO_METHODS: z.string().default("gcash,paymaya,qrph,card")
    .transform((list) => list.split(",").map((m) => m.trim())).pipe(z.array(z.enum(payMongoMethods)).min(1)),
  SECURE_COOKIES: z.enum(["true", "false"]).default("true"),
  TRUST_PROXY: z.enum(["true", "false"]).default("false"),
  UNPAID_ORDER_MINUTES: z.coerce.number().int().min(10).default(60),
})
// A line such as `NAME=` in .env means "not set".
const parsed = Env.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== "")))
if (!parsed.success) {
  console.error(`Settings problem:\n${z.prettifyError(parsed.error)}`)
  process.exit(1)
}
export const env = parsed.data

// ---- Choose what your store is made of ----

/** Add-ons. Write your own with the same `CommerceModule` shape. */
export const modules: CommerceModule[] = [starterSections(), warehouse()]

/** Payment methods. Add a gateway by writing a `PaymentProvider`. Pay by invoice is built in. */
export const payments: PaymentProvider[] = [
  ...(env.PAYMONGO_SECRET_KEY
    ? [payMongo({ secretKey: env.PAYMONGO_SECRET_KEY, webhookSecret: env.PAYMONGO_WEBHOOK_SECRET, methods: env.PAYMONGO_METHODS })]
    : []),
  ...(env.CASH_ON_DELIVERY === "true" ? [cashOnDelivery({ max_subtotal: env.CASH_ON_DELIVERY_LIMIT })] : []),
  ...(env.TEST_PAYMENTS === "true" ? [testPayments] : []),
]

export const appOptions = {
  currency: env.CURRENCY,
  payments,
  modules,
  images: diskStorage(env.IMAGE_FOLDER),
  storefrontOrigins: env.STOREFRONT_ORIGINS.split(",").map((o) => o.trim()),
  storefrontUrl: env.STOREFRONT_URL ? new URL(env.STOREFRONT_URL).origin : null,
  storefrontKey: env.STOREFRONT_KEY,
  secureCookies: env.SECURE_COOKIES === "true",
  trustProxy: env.TRUST_PROXY === "true",
}
