import { type FormEvent, useState } from "react"
import { Empty, Field, Loading, type Me, money, Page, parseMoney, Problem, useApi, useSend } from "../lib.tsx"

const kinds: Record<string, string> = { invoice: "Invoice", credit_note: "Credit note" }
const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` }

export function Invoices({ id, me }: { id: string | undefined; me: Me }) {
  return id === "settings" ? <InvoiceSettings me={me} /> : <InvoiceList />
}

function InvoiceList() {
  const [month, setMonth] = useState(now)
  const list = useApi(`/invoices?month=${month}`)
  const enabled = useApi("/invoice-settings").data?.settings.enabled
  const sum = (of: (i: any) => number) => list.data.invoices.reduce((all: number, i: any) => all + (i.kind === "credit_note" ? -1 : 1) * of(i), 0)
  const first = list.data?.invoices[0]
  return (
    <Page title="Invoices" actions={<a className="btn-quiet" href="#/invoices/settings">Settings</a>}>
      {enabled === false && <p className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">Invoices are turned off. The owner can turn them on in the settings.</p>}
      {list.data?.missing.length > 0 && (
        <section className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
          <h2 className="font-semibold">Orders that still need an invoice</h2>
          <p>{list.data.missing.map((o: any) => <a key={o.id} className="mr-3 underline" href={`#/orders/${o.id}`}>#{o.number}</a>)}</p>
        </section>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Month">{(id) => <input id={id} type="month" className="field" value={month} onChange={(e) => { if (/^20\d\d-\d\d$/.test(e.target.value)) setMonth(e.target.value) }} />}</Field>
        {first && <>
          <a className="btn-quiet" href={`/admin/invoices/export?month=${month}`}>Download for Excel</a>
          <a className="btn-quiet" href={`/admin/invoices/export?month=${month}&format=json`}>Download as JSON</a>
        </>}
      </div>
      <Loading of={list} />
      {list.data && (!first ? <Empty>No invoices in this month.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Number</th><th>Date</th><th>Order</th><th>Buyer</th><th className="text-right">Tax</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {list.data.invoices.map((i: any) => {
                const sign = i.kind === "credit_note" ? -1 : 1
                return (
                  <tr key={i.id}>
                    <td><a className="font-medium text-brand hover:underline" target="_blank" rel="noreferrer" href={`/admin/invoices/${i.id}`}>{kinds[i.kind]} {i.number}</a>{i.credited && <span className="text-soft"> (taken back)</span>}</td>
                    <td className="whitespace-nowrap">{i.issued_on}</td><td><a className="hover:underline" href={`#/orders/${i.order_id}`}>#{i.order_number}</a></td><td>{i.buyer.name || "Walk-in buyer"}</td>
                    <td className="text-right">{money(sign * (i.tax?.amount ?? 0), i.currency)}</td><td className="text-right">{money(sign * i.total, i.currency)}</td>
                  </tr>
                )
              })}
              <tr className="font-semibold"><td colSpan={4}>All of this month</td><td className="text-right">{money(sum((i) => i.tax?.amount ?? 0), first.currency)}</td><td className="text-right">{money(sum((i) => i.total), first.currency)}</td></tr>
            </tbody>
          </table>
        </div>
      ))}
    </Page>
  )
}

function InvoiceSettings({ me }: { me: Me }) {
  const found = useApi("/invoice-settings")
  return (
    <Page title="Invoice settings" back={["invoices", "invoices"]}>
      <Loading of={found} />
      {found.data && <SettingsForm found={found.data} mayEdit={me.staff.permissions.includes("settings")} />}
    </Page>
  )
}

function SettingsForm({ found, mayEdit }: { found: any; mayEdit: boolean }) {
  const [s, setS] = useState(found.settings)
  const [rate, setRate] = useState(String(found.settings.rate_bps / 100))
  const [numbers, setNumbers] = useState({ invoice: String(found.next_invoice), credit: String(found.next_credit_note), last: String(found.settings.last_number ?? "") })
  const [problem, setProblem] = useState<Error | null>(null)
  const send = useSend()
  const change = (part: object) => { send.reset(); setS({ ...s, ...part }) }
  const text = (name: string, label: string, hint?: string, long = false) => (
    <Field label={label} hint={hint}>{(id) => long
      ? <textarea id={id} rows={3} className="field" value={s[name]} onChange={(e) => change({ [name]: e.target.value })} />
      : <input id={id} className="field" value={s[name]} onChange={(e) => change({ [name]: e.target.value })} />}</Field>
  )
  const number = (name: "invoice" | "credit" | "last", label: string, hint?: string) => (
    <Field label={label} hint={hint}>{(id) => <input id={id} className="field" inputMode="numeric" value={numbers[name]} onChange={(e) => { send.reset(); setNumbers({ ...numbers, [name]: e.target.value }) }} />}</Field>
  )
  const check = (name: string, label: string) => (
    <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 size-4 accent-brand" checked={s[name]} onChange={(e) => change({ [name]: e.target.checked })} /> {label}</label>
  )
  const save = (e: FormEvent) => {
    e.preventDefault()
    const whole = (value: string) => /^[1-9]\d{0,8}$/.test(value)
    const bad = !/^\d{1,2}(\.\d{1,2})?$/.test(rate) ? "Write the rate as a number, such as 12"
      : !whole(numbers.invoice) || !whole(numbers.credit) || (numbers.last && !whole(numbers.last)) ? "Write invoice numbers with digits only" : null
    setProblem(bad ? new Error(bad) : null)
    if (bad) return
    // Numbers go along only when they were changed, because new invoices may have used some since this page opened.
    send.mutate({ method: "PUT", path: "/invoice-settings", body: {
      settings: { ...s, rate_bps: Math.round(Number(rate) * 100), last_number: numbers.last ? Number(numbers.last) : null },
      ...(Number(numbers.invoice) !== found.next_invoice && { next_invoice: Number(numbers.invoice) }),
      ...(Number(numbers.credit) !== found.next_credit_note && { next_credit_note: Number(numbers.credit) }),
    } })
  }
  const Group = "card space-y-4 p-4"
  return (
    <form onSubmit={save}>
      <fieldset disabled={!mayEdit} className="space-y-5">
        {!mayEdit && <p className="text-soft">Only the owner can change these settings.</p>}
        <section className={Group}>
          <h2 className="font-semibold">Your business</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {text("registered_name", "Registered name")}
            {text("trade_name", "Trade name (optional)")}
            {text("tax_id", "Tax number", found.tax_id_hint ?? undefined)}
          </div>
          {text("address", "Registered address", undefined, true)}
        </section>
        <section className={Group}>
          <h2 className="font-semibold">Tax</h2>
          {check("registered", `The shop is registered for ${s.tax_name || "this tax"}`)}
          {s.registered && <p className="text-soft">Your prices already include it. Invoices show how much of each total is {s.tax_name}.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {text("tax_name", "Name of the tax")}
            <Field label="Rate (%)">{(id) => <input id={id} className="field" inputMode="decimal" value={rate} onChange={(e) => { send.reset(); setRate(e.target.value) }} />}</Field>
          </div>
        </section>
        <section className={Group}>
          <h2 className="font-semibold">Issuing</h2>
          <Field label="Make the invoice">{(id) => (
            <select id={id} className="field md:w-1/2" value={s.issue_on} onChange={(e) => change({ issue_on: e.target.value })}>
              <option value="confirmed">When the order is confirmed</option>
              <option value="shipped">When the order ships</option>
              <option value="by_hand">Only when staff press the button</option>
            </select>
          )}</Field>
          {check("vendor_items", "Also invoice items that belong to other vendors on the store")}
          <div className="grid gap-4 md:grid-cols-3">
            {text("prefix", "Before the number (optional)")}
            {number("invoice", "Next invoice number")}
            {number("last", "Last approved number (optional)", "Invoices stop after this one.")}
            {text("credit_note_prefix", "Before credit note numbers")}
            {number("credit", "Next credit note number")}
          </div>
        </section>
        <section className={Group}>
          <h2 className="font-semibold">Wording</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {text("title", "Title")}
            {text("credit_note_title", "Title of a credit note")}
            {text("registered_label", "Before the tax number, when registered")}
            {text("unregistered_label", "Before the tax number, when not registered")}
            {text("unregistered_note", "Note when not registered")}
            {text("credit_note_note", "Note on credit notes")}
            {text("withholding_label", "Line for tax the buyer holds back", "Leave empty for no such line.")}
          </div>
          {text("permit", "Permit details, printed at the bottom", undefined, true)}
        </section>
        <section className={Group}>
          {check("enabled", "Turn invoices on")}
          {found.permit_needed && <p className="text-soft">{found.permit_needed}</p>}
          <Problem error={problem ?? send.error} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn" disabled={send.isPending}>Save</button>
            <a className="btn-quiet" target="_blank" rel="noreferrer" href="/admin/invoice-sample">See a sample</a>
            {send.isSuccess && <p role="status">Saved. The sample shows it now.</p>}
          </div>
        </section>
      </fieldset>
    </form>
  )
}

/** The invoices of one order, with a way to correct them. */
export function OrderInvoices({ orderId }: { orderId: string }) {
  const list = useApi(`/orders/${orderId}/invoices`)
  const order = useApi(`/orders/${orderId}`).data?.order
  const send = useSend()
  const [making, setMaking] = useState<{ name: string; tax_id: string; address: string; withheld: string } | null>(null)
  const [taking, setTaking] = useState<{ id: string; reason: string } | null>(null)
  if (!order || !list.data || (!list.data.enabled && !list.data.invoices.length)) return null
  const open = list.data.invoices.some((i: any) => i.kind === "invoice" && !i.credited)
  const may = list.data.enabled && !open && (order.status === "confirmed" || order.status === "shipped")
  const withheld = making?.withheld ? parseMoney(making.withheld, order.currency) : 0
  const start = () => {
    const last = list.data.invoices.findLast((i: any) => i.kind === "invoice")?.buyer
    setMaking({ name: last?.name ?? "", tax_id: last?.tax_id ?? "", address: last?.address ?? "", withheld: "" })
  }
  return (
    <section className="card overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <h2 className="font-semibold">Invoices</h2>
        {may && !making && <button className="btn-quiet" onClick={start}>Make an invoice</button>}
      </div>
      {send.error && <div className="px-4 pb-4"><Problem error={send.error} /></div>}
      {making && may && (
        <form className="grid gap-4 border-t border-line p-4 md:grid-cols-2" onSubmit={(e) => {
          e.preventDefault()
          const { withheld: _w, ...buyer } = making
          send.mutate({ path: `/orders/${orderId}/invoices`, body: { ...(buyer.name.trim() && { buyer }), withheld } }, { onSuccess: () => setMaking(null) })
        }}>
          <Field label="Buyer" hint="Leave empty to use the name and address on the order.">{(id) => <input id={id} className="field" value={making.name} onChange={(e) => setMaking({ ...making, name: e.target.value })} />}</Field>
          <Field label="Buyer's tax number (optional)">{(id) => <input id={id} className="field" disabled={!making.name.trim()} value={making.tax_id} onChange={(e) => setMaking({ ...making, tax_id: e.target.value })} />}</Field>
          <Field label="Buyer's address">{(id) => <textarea id={id} rows={2} className="field" disabled={!making.name.trim()} value={making.address} onChange={(e) => setMaking({ ...making, address: e.target.value })} />}</Field>
          <Field label="Tax the buyer holds back (optional)">{(id) => <input id={id} className="field" inputMode="decimal" value={making.withheld} onChange={(e) => setMaking({ ...making, withheld: e.target.value })} />}</Field>
          <div className="flex gap-2 md:col-span-2">
            <button className="btn" disabled={send.isPending || withheld === null}>Issue the invoice</button>
            <button type="button" className="btn-quiet" onClick={() => setMaking(null)}>Not now</button>
          </div>
        </form>
      )}
      {list.data.invoices.length > 0 && (
        <table className="table border-t border-line">
          <thead><tr><th>Number</th><th>Date</th><th className="text-right">Tax</th><th className="text-right">Total</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.data.invoices.map((i: any) => (
            <tr key={i.id}>
              <td className="font-medium">{kinds[i.kind]} {i.number}{i.credited && <span className="font-normal text-soft"> (taken back)</span>}</td>
              <td className="whitespace-nowrap">{i.issued_on}</td>
              <td className="text-right">{i.tax ? money(i.tax.amount, i.currency) : "None"}</td><td className="text-right">{money(i.total, i.currency)}</td>
              <td className="text-right whitespace-nowrap">
                <a className="btn-quiet py-1" target="_blank" rel="noreferrer" href={`/admin/invoices/${i.id}`}>View</a>
                {i.kind === "invoice" && !i.credited && list.data.enabled && <button className="btn-quiet ml-2 py-1" onClick={() => setTaking({ id: i.id, reason: "" })}>Take back</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {taking && open && (
        <form className="flex flex-wrap items-end gap-3 border-t border-line p-4" onSubmit={(e) => {
          e.preventDefault()
          send.mutate({ path: `/invoices/${taking.id}/credit`, body: { reason: taking.reason } }, { onSuccess: () => setTaking(null) })
        }}>
          <div className="grow"><Field label="Why take it back?" hint="This makes a credit note. You can then make a corrected invoice.">{(id) => <input id={id} className="field" value={taking.reason} onChange={(e) => setTaking({ ...taking, reason: e.target.value })} />}</Field></div>
          <button className="btn" disabled={send.isPending || taking.reason.trim().length < 3}>Make the credit note</button>
          <button type="button" className="btn-quiet" onClick={() => setTaking(null)}>Keep the invoice</button>
        </form>
      )}
    </section>
  )
}
