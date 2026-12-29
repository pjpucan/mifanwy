import type { NextConfig } from "next"

const admins = (process.env.ADMIN_ORIGINS ?? "http://localhost:4000 http://localhost:5173").replaceAll(",", " ")
const frames = (who: string) => [{ key: "Content-Security-Policy", value: `frame-ancestors ${who}` }]

const config: NextConfig = {
  transpilePackages: ["@openstall/client", "@openstall/commerce", "@openstall/starter-sections"],
  poweredByHeader: false,
  // `pnpm typecheck` checks the types of every package at once.
  typescript: { ignoreBuildErrors: true },
  // Only the admin may show the store in a frame, and only its preview page.
  headers: async () => [
    { source: "/:path*", headers: frames("'none'") },
    { source: "/preview", headers: frames(admins) },
  ],
}
export default config
