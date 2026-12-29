import { readableOn } from "@openstall/commerce/sections"
import type { SiteData } from "@openstall/starter-sections"
import type { CSSProperties } from "react"

const fonts = {
  clean: '"Instrument Sans Variable", system-ui, sans-serif',
  classic: '"Source Serif 4 Variable", Georgia, serif',
  friendly: '"Nunito Variable", system-ui, sans-serif',
}
const corners = { soft: "8px", square: "0px", round: "22px" }

/** Turns the seller's choices into the CSS variables that `app/style.css` uses. */
export const theme = (settings: SiteData["settings"]) =>
  ({
    "--accent": settings.accent, "--on-accent": readableOn(settings.accent),
    "--paper": settings.paper, "--ink": readableOn(settings.paper),
    "--corner": corners[settings.corners], fontFamily: fonts[settings.font],
  }) as CSSProperties
