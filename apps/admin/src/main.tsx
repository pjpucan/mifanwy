import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { createRoot } from "react-dom/client"
import { addonPages } from "./addons.tsx"
import { api, Field, type Me, Problem, useApi, useRoute } from "./lib.tsx"
import { Customizer } from "./customizer/index.tsx"
import { Pages } from "./pages/content.tsx"
import { Discounts } from "./pages/discounts.tsx"
import { OrderDetail, Orders } from "./pages/orders.tsx"
import { Partners } from "./pages/partners.tsx"
import { NewProduct, ProductDetail, Products } from "./pages/products.tsx"
import "./style.css"

type Section = {
  path: string; label: string; permission: string
  /** Hides the menu while one item is open. */
  fullScreen?: boolean
  page: (id: string | undefined, me: Me) => ReactNode
}
const sections: Section[] = [
  { path: "orders", label: "Orders", permission: "orders", page: (id) => (id ? <OrderDetail key={id} id={id} /> : <Orders />) },
  {
    path: "products", label: "Products", permission: "catalog",
    page: (id, me) => (id === "new" ? <NewProduct me={me} /> : id ? <ProductDetail key={id} id={id} me={me} /> : <Products />),
  },
  { path: "discounts", label: "Discount codes", permission: "catalog", page: (_id, me) => <Discounts me={me} /> },
  { path: "pages", label: "Pages", permission: "content", fullScreen: true, page: (id, me) => (id ? <Customizer key={id} slug={id} me={me} /> : <Pages />) },
  { path: "partners", label: "Companies and vendors", permission: "partners", page: (_id, me) => <Partners me={me} /> },
  ...addonPages,
]

function SignIn() {
  const client = useQueryClient()
  const [f, setF] = useState({ email: "", password: "" })
  const [error, setError] = useState<Error | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form className="card w-full max-w-sm space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
          await api("POST", "/sign-in", f)
          await client.resetQueries()
        } catch (problem) {
          setError(problem as Error)
        }
        setBusy(false)
      }}>
        <h1 className="text-xl font-semibold">Sign in to your store</h1>
        <Field label="Email">{(id) => <input id={id} type="email" autoComplete="username" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        <Field label="Password">{(id) => <input id={id} type="password" autoComplete="current-password" className="field" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />}</Field>
        <Problem error={error} />
        <button className="btn w-full" disabled={busy || !f.email || !f.password}>Sign in</button>
      </form>
    </main>
  )
}

function App() {
  const me = useApi<Me>("/me")
  const client = useQueryClient()
  const [path, id] = useRoute()
  if (me.isPending) return null
  if (me.error) return <SignIn />
  const allowed = sections.filter((s) => me.data.staff.permissions.includes(s.permission))
  const current = allowed.find((s) => s.path === path) ?? allowed[0]!
  if (current.fullScreen && id) return current.page(id, me.data)
  return (
    <div className="md:flex">
      <nav aria-label="Admin" className="on-dark flex flex-wrap gap-1 bg-brand p-3 text-wash md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:flex-col md:flex-nowrap md:p-4">
        {allowed.map((s) => (
          <a key={s.path} href={`#/${s.path}`} aria-current={s === current ? "page" : undefined}
            className={`rounded-md px-3 py-2 ${s === current ? "bg-mango font-medium text-ink" : "hover:bg-brand-dark"}`}>{s.label}</a>
        ))}
        <div className="flex items-center gap-2 md:mt-auto md:block">
          <p className="hidden truncate px-3 text-sm text-wash/80 md:block">{me.data.staff.email}</p>
          <button className="cursor-pointer rounded-md px-3 py-2 text-left hover:bg-brand-dark" onClick={async () => { await api("POST", "/sign-out", {}); client.clear(); location.reload() }}>Sign out</button>
        </div>
      </nav>
      <main className="min-w-0 grow">{current.page(id, me.data)}</main>
    </div>
  )
}

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={client}><App /></QueryClientProvider>)
