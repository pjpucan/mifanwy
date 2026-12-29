/** Makes the tables, the first owner and, with --sample, a few things to try. Safe to run again. */
import { schema } from "@commerce/commerce"
import { connect, newId } from "@commerce/framework"
import { sql } from "drizzle-orm"
import { parseArgs } from "node:util"
import { createApp } from "./app.ts"
import { env, modules, payments } from "./config.ts"

const { values } = parseArgs({
  options: { email: { type: "string" }, password: { type: "string" }, sample: { type: "boolean", default: false } },
})
const { db, close } = connect(env.DATABASE_URL)
const { kernel } = await createApp(db, { currency: env.CURRENCY, payments, modules, storefrontOrigins: [], secureCookies: true })
const { auth, catalog, content, partners } = kernel.services

try {
  await kernel.migrate()
  console.log("Tables are ready.")

  const [people] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.staff)
  if (people!.n === 0) {
    if (!values.email || !values.password) {
      throw new Error("Add the first owner: pnpm run setup --email you@example.com --password choose-a-password")
    }
    await auth.createStaff(values.email, values.password, "owner")
    console.log(`Owner ${values.email} can sign in.`)
  }

  const [have] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products)
  if (values.sample && have!.n === 0) {
    const tee = await catalog.createProduct({
      handle: "everyday-tee", title: "Everyday Tee", brand: "Sample Goods", status: "published",
      description: "A mid-weight cotton T-shirt.", sku_prefix: "TEE", currency: env.CURRENCY, price: 2000, stock: 40,
      options: [
        { name: "Colour", values: [{ value: "Black", swatch: "#1c1c1e" }, { value: "White", swatch: "#f5f5f2" }, { value: "Forest", swatch: "#24523b" }] },
        { name: "Size", values: ["S", "M", "L", "XL"].map((value) => ({ value })) },
      ],
    })
    await catalog.setProductPrice(tee.id, { currency: env.CURRENCY, amount: 1700, min_quantity: 25, price_group_id: null })
    const mug = await catalog.createProduct({
      handle: "studio-mug", title: "Studio Mug", brand: "Sample Goods", status: "published",
      description: "A 350 ml stoneware mug.", sku_prefix: "MUG", currency: env.CURRENCY, price: 1400, stock: 60, options: [],
    })
    const vendor = await partners.createVendor({ name: "Kiln Street", handle: "kiln-street", commission_bps: 1200 })
    await partners.setProductVendor(mug.id, vendor.id)
    const group = await partners.createPriceGroup("Wholesale")
    await catalog.setProductPrice(tee.id, { currency: env.CURRENCY, amount: 1300, min_quantity: 1, price_group_id: group.id })
    await partners.createCompany({ name: "Northside School", price_group_id: group.id, payment_terms_days: 30 })
    await db.insert(schema.shippingOptions).values([
      { id: newId("ship"), name: "Standard", description: "3 to 5 business days", currency: env.CURRENCY, amount: 600, free_from: 10000 },
      { id: newId("ship"), name: "Express", description: "1 to 2 business days", currency: env.CURRENCY, amount: 1500 },
    ])
    await content.save("home", {
      title: "Home", description: "",
      sections: [
        { type: "hero", settings: { heading: "Good basics, made well", text: "Edit this page in the admin.", button_label: "Shop tees", button_link: "/products/everyday-tee" } },
        { type: "products", settings: { heading: "New in" } },
      ],
    })
    await content.setPublished("home", true)
    console.log("Sample products, delivery options and a home page are in place.")
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await close()
}
