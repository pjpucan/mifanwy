import type { SiteData } from "@openstall/starter-sections"
import type { CSSProperties } from "react"

/** Black or white, whichever is easier to read on this colour. */
export function readable(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.179 ? "#1b1d1c" : "#ffffff"
}

const fonts = {
  clean: '"Instrument Sans Variable", system-ui, sans-serif',
  classic: '"Source Serif 4 Variable", Georgia, serif',
  friendly: '"Nunito Variable", system-ui, sans-serif',
}
const corners = { soft: "8px", square: "0px", round: "22px" }

/** Turns the seller's choices into the CSS variables that `app/style.css` uses. */
export const theme = (settings: SiteData["settings"]) =>
  ({
    "--accent": settings.accent, "--on-accent": readable(settings.accent),
    "--paper": settings.paper, "--ink": readable(settings.paper),
    "--corner": corners[settings.corners], fontFamily: fonts[settings.font],
  }) as CSSProperties
