import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type ReactNode, useEffect, useId, useState } from "react"

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/admin${path}`, {
    method,
    ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error?.message ?? "The server did not answer. Try again.")
  return data
}

export const useApi = <T = any,>(path: string) => useQuery({ queryKey: [path], queryFn: () => api<T>("GET", path) })

/** Sends a change, then refreshes everything on screen. */
export function useSend() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ method = "POST", path, body }: { method?: string; path: string; body?: unknown }) => api(method, path, body),
    onSuccess: () => client.invalidateQueries(),
  })
}

export function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "") || "orders"
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const change = () => { setRoute(read()); scrollTo(0, 0) }
    addEventListener("hashchange", change)
    return () => removeEventListener("hashchange", change)
  }, [])
  return route.split("/")
}
export const go = (path: string) => { location.hash = `/${path}` }

const digits = (currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 10 ** digits(currency))
/** "21.95" to 2195, or null if it is not an amount. */
export function parseMoney(text: string, currency: string) {
  const places = digits(currency)
  const ok = new RegExp(`^\\d{1,9}${places ? `(\\.\\d{1,${places}})?` : ""}$`).test(text.trim())
  return ok ? Math.round(Number(text) * 10 ** places) : null
}
export const toInput = (amount: number, currency: string) => (amount / 10 ** digits(currency)).toFixed(digits(currency))

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {children(id)}
      {hint && <p className="mt-1 text-sm text-soft">{hint}</p>}
    </div>
  )
}

export const Problem = ({ error }: { error: Error | null | undefined }) =>
  error ? <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-800">{error.message}</p> : null

export function Page({ title, back, actions, children }: { title: string; back?: [string, string]; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | Store admin` }, [title])
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 md:px-8 md:py-8">
      {back && <a href={`#/${back[0]}`} className="text-sm text-soft hover:underline">Back to {back[1]}</a>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      {children}
    </div>
  )
}

export function Loading({ of }: { of: { isPending: boolean; error: Error | null } }) {
  if (of.error) return <Problem error={of.error} />
  return of.isPending ? <p className="text-soft">Loading</p> : null
}

const tones: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-900", "not started": "bg-sky-50 text-sky-900",
  confirmed: "bg-emerald-50 text-emerald-900", paid: "bg-emerald-50 text-emerald-900", published: "bg-emerald-50 text-emerald-900",
  sent: "bg-emerald-50 text-emerald-900", waiting: "bg-amber-100 text-amber-900", failed: "bg-red-50 text-red-800",
  picked: "bg-emerald-50 text-emerald-900", shipped: "bg-sky-50 text-sky-900", on_terms: "bg-sky-50 text-sky-900", on_delivery: "bg-sky-50 text-sky-900",
  unsaved: "bg-amber-100 text-amber-900", "unpublished changes": "bg-amber-100 text-amber-900",
  pending: "bg-amber-100 text-amber-900", unpaid: "bg-amber-100 text-amber-900", open: "bg-amber-100 text-amber-900",
}
const words: Record<string, string> = { on_terms: "invoice open", on_delivery: "cash on delivery", returned: "came back", pending: "waiting for payment" }
export const Status = ({ value }: { value: string }) => (
  <span className={`inline-block self-center rounded px-2 py-0.5 text-sm font-medium ${tones[value] ?? "bg-stone-100 text-stone-700"}`}>
    {words[value] ?? value}
  </span>
)
export const Empty = ({ children }: { children: ReactNode }) => <p className="card px-4 py-8 text-center text-soft">{children}</p>
export type Me = {
  staff: { email: string; role: string; permissions: string[] }
  currency: string
  /** Where the store runs. Null when the server has no STOREFRONT_URL. */
  storefront_url: string | null
}

/** Sends the picture and returns its address. */
export async function uploadImage(file: File): Promise<string> {
  const res = await fetch("/admin/images", { method: "POST", headers: { "content-type": file.type }, body: file })
  const data = await res.json().catch(() => null)
  if (res.status === 413) throw new Error("This picture is too large. The limit is 15 MB.")
  if (res.status === 415) throw new Error("Use a JPG, PNG, WebP or AVIF picture.")
  if (!res.ok) throw new Error(data?.error?.message ?? "The picture did not upload. Try again.")
  return data.url
}

/** A button that opens the file picker and uploads what was chosen. */
export function UploadButton({ label, onDone }: { label: string; onDone: (url: string) => void }) {
  const send = useMutation({ mutationFn: uploadImage, onSuccess: onDone })
  return (
    <div className="space-y-2">
      <label className="btn-quiet has-focus-visible:outline-2 has-focus-visible:outline-brand">
        {send.isPending ? "Uploading" : label}
        <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/avif" disabled={send.isPending}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) send.mutate(file) }} />
      </label>
      <Problem error={send.error} />
    </div>
  )
}
