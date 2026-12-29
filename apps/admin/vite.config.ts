import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  base: "/dashboard/",
  plugins: [react(), tailwindcss()],
  // The API is served from the same address, so the login cookie never crosses sites.
  server: { port: 5173, proxy: { "/admin": "http://localhost:4000", "/store": "http://localhost:4000", "/images": "http://localhost:4000" } },
})
