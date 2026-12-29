import type { FromPreview, ToPreview } from "@openstall/commerce/sections"
import { useEffect, useRef, useState } from "react"

const DESKTOP = 1280
const PHONE = 390

/** The real store in a frame. It draws the draft that this component sends it. */
export function PreviewFrame({ storefront, content, phone, onCommand }: {
  storefront: string; content: Omit<ToPreview, "source">; phone: boolean; onCommand: (command: FromPreview) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [ready, setReady] = useState(false)
  const [late, setLate] = useState(false)
  const latest = useRef({ content, onCommand })
  latest.current = { content, onCommand }

  const send = () => frame.current?.contentWindow?.postMessage({ source: "customizer", ...latest.current.content } satisfies ToPreview, storefront)

  useEffect(() => {
    const receive = (event: MessageEvent<FromPreview>) => {
      if (event.origin !== storefront || event.source !== frame.current?.contentWindow || event.data?.source !== "store-preview") return
      if (event.data.type === "ready") {
        setReady(true)
        send()
      } else latest.current.onCommand(event.data)
    }
    addEventListener("message", receive)
    const timer = setTimeout(() => setLate(true), 6000)
    return () => { removeEventListener("message", receive); clearTimeout(timer) }
  }, [storefront])

  useEffect(() => { if (ready) send() }, [ready, content])

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize({ width: entry!.contentRect.width, height: entry!.contentRect.height }))
    watcher.observe(box.current!)
    return () => watcher.disconnect()
  }, [])

  // The frame keeps a real screen width and is scaled down, so the store shows its true layout.
  const width = phone || size.width < 600 ? PHONE : Math.max(DESKTOP, size.width)
  const scale = Math.min(1, size.width / width)
  return (
    <div ref={box} className="relative min-h-0 grow overflow-hidden">
      {late && !ready && (
        <div role="alert" className="absolute inset-x-4 top-4 z-10 rounded-md bg-amber-100 px-4 py-3 text-amber-900">
          The store at {storefront} is not answering, so there is no live preview. Your edits still work. Start the store, or check STOREFRONT_URL on the server and ADMIN_ORIGINS in the store.
        </div>
      )}
      <iframe ref={frame} title="Store preview" src={`${storefront}/preview`} sandbox="allow-scripts allow-same-origin"
        className="absolute top-0 origin-top-left border-0 bg-white shadow-sm"
        style={{ width, height: size.height / scale || 0, transform: `scale(${scale})`, left: Math.max(0, (size.width - width * scale) / 2) }} />
    </div>
  )
}
