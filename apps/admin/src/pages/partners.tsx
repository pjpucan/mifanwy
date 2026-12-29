import { useState } from "react"
import { Field, Loading, type Me, money, Page, Problem, useApi, useSend } from "../lib.tsx"

export function Partners({ me }: { me: Me }) {
  const companies = useApi("/companies")
  const groups = useApi("/price-groups")
  const vendors = useApi("/vendors")
  const send = useSend()
  const [c, setC] = useState({ name: "", group: "", terms: "" })
  const [v, setV] = useState({ name: "", percent: "" })
  const groupName = (id: string | null) => groups.data?.price_groups.find((g: any) => g.id === id)?.name ?? "Public prices"
  const percent = /^\d{1,3}(\.\d{1,2})?$/.test(v.percent) ? Number(v.percent) : null
  return (
    <Page title="Companies and vendors">
      <Problem error={send.error} />
      <section className="card overflow-x-auto">
        <h2 className="px-4 py-3 font-semibold">Companies that buy from you</h2>
        <Loading of={companies} />
        {companies.data?.companies.length > 0 && (
          <table className="table border-t border-line">
            <thead><tr><th>Company</th><th>Prices</th><th>Payment</th></tr></thead>
            <tbody>{companies.data.companies.map((x: any) => (
              <tr key={x.id}><td className="font-medium">{x.name}</td><td>{groupName(x.price_group_id)}</td><td>{x.payment_terms_days ? `Invoice, ${x.payment_terms_days} days` : "At checkout"}</td></tr>
            ))}</tbody>
          </table>
        )}
        <form className="grid items-end gap-3 border-t border-line p-4 sm:grid-cols-4" onSubmit={(e) => {
          e.preventDefault()
          send.mutate({ path: "/companies", body: { name: c.name, price_group_id: c.group || undefined, payment_terms_days: c.terms ? Number(c.terms) : undefined } }, { onSuccess: () => setC({ name: "", group: "", terms: "" }) })
        }}>
          <Field label="Name">{(id) => <input id={id} className="field" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />}</Field>
          <Field label="Prices">{(id) => (
            <select id={id} className="field" value={c.group} onChange={(e) => setC({ ...c, group: e.target.value })}>
              <option value="">Public prices</option>
              {groups.data?.price_groups.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}</Field>
          <Field label="Days to pay (optional)">{(id) => <input id={id} className="field" inputMode="numeric" value={c.terms} onChange={(e) => setC({ ...c, terms: e.target.value })} />}</Field>
          <button className="btn" disabled={!c.name.trim() || !/^\d*$/.test(c.terms) || send.isPending}>Add company</button>
        </form>
      </section>
      <section className="card overflow-x-auto">
        <h2 className="px-4 py-3 font-semibold">Vendors that sell on your store</h2>
        <Loading of={vendors} />
        {vendors.data?.vendors.length > 0 && (
          <table className="table border-t border-line">
            <thead><tr><th>Vendor</th><th className="text-right">Your share</th><th className="text-right">Sold</th><th className="text-right">Owed to vendor</th></tr></thead>
            <tbody>{vendors.data.vendors.map((x: any) => <VendorRow key={x.id} vendor={x} currency={me.currency} />)}</tbody>
          </table>
        )}
        <form className="grid items-end gap-3 border-t border-line p-4 sm:grid-cols-4" onSubmit={(e) => {
          e.preventDefault()
          const handle = v.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
          send.mutate({ path: "/vendors", body: { name: v.name, handle, commission_bps: Math.round(percent! * 100) } }, { onSuccess: () => setV({ name: "", percent: "" }) })
        }}>
          <Field label="Name">{(id) => <input id={id} className="field" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
          <Field label="Your share of sales (%)">{(id) => <input id={id} className="field" inputMode="decimal" value={v.percent} onChange={(e) => setV({ ...v, percent: e.target.value })} />}</Field>
          <button className="btn" disabled={!v.name.trim() || percent === null || percent > 100 || send.isPending}>Add vendor</button>
        </form>
      </section>
    </Page>
  )
}

function VendorRow({ vendor, currency }: { vendor: any; currency: string }) {
  const sales = useApi(`/vendors/${vendor.id}/sales`).data?.sales.find((s: any) => s.currency === currency)
  return (
    <tr>
      <td className="font-medium">{vendor.name}</td><td className="text-right">{vendor.commission_bps / 100}%</td>
      <td className="text-right">{money(sales?.sales ?? 0, currency)}</td><td className="text-right">{money(sales?.owed ?? 0, currency)}</td>
    </tr>
  )
}
