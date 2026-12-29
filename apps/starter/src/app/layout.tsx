import type { ReactNode } from "react"
import { locale } from "../config.ts"
import "./style.css"

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang={locale}><body>{children}</body></html>
}
