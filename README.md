# Commerce framework (working title)

A headless, API-first commerce backend with its own admin. Build the storefront in
Next.js, Astro or anything else that can call an API.

| Folder | What it is |
| --- | --- |
| `packages/framework` | The kernel: modules, database, events, workflows that undo themselves |
| `packages/commerce` | Products, prices, stock, carts, checkout, orders, B2B, vendors, pages, staff |
| `packages/warehouse` | Bins, receiving and pick lists. An add-on, and an example of how to write one |
| `packages/client` | A small client for storefronts. It needs only `fetch` |
| `apps/server` | Puts the modules together and serves the API |
| `apps/admin` | The admin for staff |

## Run it

You need Node 22.18 or newer, pnpm 10 and PostgreSQL 15 or newer.

```bash
createdb commerce
pnpm install
pnpm build                                  # the admin
cp apps/server/.env.example apps/server/.env    # set DATABASE_URL
pnpm run setup --email you@example.com --password choose-a-password --sample
pnpm dev:server
```

- Admin: http://localhost:4000/dashboard/
- API docs: http://localhost:4000/docs

`pnpm dev` also starts the admin with live reload on port 5173.

## Use it from a storefront

```ts
import { createStoreClient, formatMoney } from "@commerce/client"

const store = createStoreClient("http://localhost:4000")
const tee = await store.products.get("everyday-tee")
const cart = await store.cart.create()
await store.cart.add(cart.id, [{ variant_id: tee.variants[0]!.id, quantity: 2 }])
```

A cart or order id is a secret: whoever has it can open that cart or order. Keep it in a
cookie, not in links you share. Amounts are whole numbers in the smallest unit, so 2195 is
$21.95.

## Pages sellers can edit

Sellers build pages from sections in the admin. A developer defines each kind of section
once, and the admin draws its form:

```ts
kernel.services.content.registerSection({
  type: "size_guide",
  label: "Size guide",
  fields: {
    heading: { type: "text", label: "Heading", required: true },
    note: { type: "long_text", label: "Note" },
  },
})
```

The storefront draws one component per section type:

```tsx
const page = await store.pages.get("home", previewToken)
page.sections.map((s) => { const Part = parts[s.type]; return Part && <Part key={s.id} {...s.settings} /> })
```

Edits stay in a draft until someone presses Publish. Show section text as text, not as HTML.

## Add a payment gateway

Write a `PaymentProvider` (`packages/commerce/src/payments.ts`) and list it in
`apps/server/src/config.ts`. Return `pending` with a `redirect_url`, and confirm the payment
in `webhook`, which must check the gateway's signature. Its address is
`/webhooks/payments/<code>`. An order nobody pays for is canceled after an hour.

## Write an add-on

An add-on is a `CommerceModule` with a name and, if needed, its own tables, services,
events and routes. `packages/warehouse` is a full example. To change what a cart line costs,
such as for a print design, register a `Customizer` with the pricing service.

## Tests

```bash
createdb commerce_test
TEST_DATABASE_URL=postgres://localhost:5432/commerce_test pnpm test   # erases that database
```

## Not built yet

Real payment gateways, tax, discount codes, shopper accounts, partial shipments, returns,
courier booking, emails, image uploads, product images, a visual page editor with live preview,
and many shops on one installation. The packages run as TypeScript source and are not on npm.
