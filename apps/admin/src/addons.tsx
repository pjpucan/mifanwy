import type { ReactNode } from "react"
import type { Me } from "./lib.tsx"
import { OrderEmails } from "./pages/emails.tsx"
import { Invoices, OrderInvoices } from "./pages/invoices.tsx"
import { Warehouse } from "./pages/warehouse.tsx"

/** Admin pages that belong to add-ons. Add or remove a line to match the server's module list. */
export const addonPages: { path: string; label: string; permission: string; page: (id: string | undefined, me: Me) => ReactNode }[] = [
  { path: "invoices", label: "Invoices", permission: "orders", page: (id, me) => <Invoices id={id} me={me} /> },
  { path: "warehouse", label: "Warehouse", permission: "production", page: () => <Warehouse /> },
]

/** Parts that add-ons show at the bottom of an order. */
export const orderPanels: ((props: { orderId: string }) => ReactNode)[] = [OrderInvoices, OrderEmails]
