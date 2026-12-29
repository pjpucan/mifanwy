import type { ReactNode } from "react"
import { Warehouse } from "./pages/warehouse.tsx"

/** Admin pages that belong to add-ons. Add or remove a line to match the server's module list. */
export const addonPages: { path: string; label: string; permission: string; page: () => ReactNode }[] = [
  { path: "warehouse", label: "Warehouse", permission: "production", page: () => <Warehouse /> },
]
