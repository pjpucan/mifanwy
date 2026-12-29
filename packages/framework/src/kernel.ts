import { and, asc, eq, isNull, lte, sql } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import type { ZodTypeProvider } from "fastify-type-provider-zod"
import { fileURLToPath } from "node:url"
import { type Connection, type Db, runMigrations } from "./db.ts"
import { events } from "./schema.ts"

/** Modules add their services here with `declare module "@openstall/framework"`. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Services {}

/** Event names and payloads, extended by modules the same way. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Events {}

export type Router = FastifyInstance<any, any, any, any, ZodTypeProvider>

export interface CommerceModule {
  name: string
  /** Folder made by `drizzle-kit generate`. */
  migrations?: string
  /** Registers services and event handlers. Runs in the order modules are listed. */
  setup?(kernel: Kernel): void | Promise<void>
  routes?(app: Router, kernel: Kernel): void | Promise<void>
}

type Handler = (payload: any) => Promise<void>
const MAX_ATTEMPTS = 10

export class Kernel {
  readonly db: Connection["db"]
  readonly services = {} as Services
  readonly modules: CommerceModule[]
  #handlers = new Map<string, Handler[]>()
  #timer: NodeJS.Timeout | undefined
  #running: Promise<unknown> = Promise.resolve()

  constructor(db: Connection["db"], modules: CommerceModule[]) {
    this.db = db
    this.modules = modules
  }

  async migrate() {
    await runMigrations(this.db, "framework", fileURLToPath(new URL("../migrations", import.meta.url)))
    for (const module of this.modules) {
      if (module.migrations) await runMigrations(this.db, module.name, module.migrations)
    }
  }

  async setup() {
    for (const module of this.modules) await module.setup?.(this)
  }

  provide<K extends keyof Services>(name: K, service: Services[K]) {
    if (name in this.services) throw new Error(`A service named "${String(name)}" already exists`)
    this.services[name] = service
  }

  /** Handlers may run more than once for the same event, so they must be safe to repeat. */
  on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => Promise<void>) {
    const list = this.#handlers.get(name as string) ?? []
    this.#handlers.set(name as string, [...list, handler])
  }

  async emit<K extends keyof Events>(db: Db, name: K, payload: Events[K]) {
    await db.insert(events).values({ name: name as string, payload: payload as Record<string, unknown> })
  }

  /** Delivers waiting events and returns how many it handled. Several servers can run this at once. */
  async deliverEvents(limit = 50): Promise<number> {
    for (let done = 0; done < limit; done++) {
      const more = await this.db.transaction(async (tx) => {
        const [event] = await tx
          .select()
          .from(events)
          .where(and(isNull(events.processed_at), lte(events.next_attempt_at, sql`now()`)))
          .orderBy(asc(events.id))
          .limit(1)
          .for("update", { skipLocked: true })
        if (!event) return false
        try {
          for (const handler of this.#handlers.get(event.name) ?? []) await handler(event.payload)
          await tx.update(events).set({ processed_at: sql`now()` }).where(eq(events.id, event.id))
        } catch (error) {
          const attempts = event.attempts + 1
          console.error(`Event ${event.name} #${event.id} failed (attempt ${attempts}):`, error)
          await tx
            .update(events)
            .set({
              attempts,
              last_error: String(error),
              // Waits longer each time. After the last attempt the row stays for a person to look at.
              next_attempt_at:
                attempts >= MAX_ATTEMPTS ? sql`'infinity'` : sql`now() + make_interval(secs => ${2 ** attempts})`,
            })
            .where(eq(events.id, event.id))
        }
        return true
      })
      if (!more) return done
    }
    return limit
  }

  /** Runs `task` now and then again `everyMs` after it finishes. */
  start(tasks: (() => Promise<unknown>)[], everyMs = 1000) {
    const tick = () => {
      this.#running = (async () => {
        for (const task of tasks) await task().catch((e) => console.error("Background task failed:", e))
      })()
      void this.#running.then(() => {
        if (this.#timer) this.#timer = setTimeout(tick, everyMs)
      })
    }
    this.#timer = setTimeout(tick, 0)
  }

  async stop() {
    clearTimeout(this.#timer)
    this.#timer = undefined
    await this.#running
  }
}
