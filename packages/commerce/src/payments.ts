import { CommerceError } from "@openstall/framework"

export type PaymentRequest = {
  /** Stays the same if a request is repeated. Pass it to the gateway to avoid double charges. */
  idempotency_key: string
  order_id: string
  order_number: number
  amount: number
  currency: string
  email: string
  /** Null for a normal shopper. */
  payment_terms_days: number | null
  /** Where a gateway's own page should send the shopper afterwards. */
  return_url?: string
}

export type PaymentResult = {
  reference: string
  /** `pending` means the shopper still has to pay, usually at `redirect_url`. */
  status: "paid" | "pending" | "on_terms"
  redirect_url?: string
}

export type WebhookResult = { reference: string; status: "paid" | "failed"; amount?: number } | null

/** Connects one payment method. GCash, PayMongo, Stripe and others each become one of these. */
export interface PaymentProvider {
  code: string
  name: string
  /** Leave out to offer the method on every cart. */
  available?(cart: { currency: string; payment_terms_days: number | null }): boolean
  start(request: PaymentRequest): Promise<PaymentResult>
  /** Undoes `start` when a later checkout step fails or an unpaid order expires. */
  cancel(reference: string): Promise<void>
  /** May be called again for the same reference. Send the reference as the gateway's idempotency key. */
  refund(reference: string, amount: number): Promise<void>
  /** Must check the gateway's signature against `rawBody`. Return null for events to ignore. */
  webhook?(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult>
}

export class PaymentProviders {
  readonly #all = new Map<string, PaymentProvider>()

  register(provider: PaymentProvider) {
    this.#all.set(provider.code, provider)
  }

  availableFor(cart: { currency: string; payment_terms_days: number | null }) {
    return [...this.#all.values()].filter((p) => p.available?.(cart) ?? true)
  }

  get(code: string) {
    const provider = this.#all.get(code)
    if (!provider) throw new CommerceError("unknown_payment_method", "That payment method is not available")
    return provider
  }
}

/** Marks every order paid without taking money. For development only. */
export const testPayments: PaymentProvider = {
  code: "test",
  name: "Test payment (no money is taken)",
  start: async (r) => ({ reference: `test_${r.idempotency_key}`, status: "paid" }),
  cancel: async () => {},
  refund: async () => {},
}

/** Lets approved companies order now and pay by invoice. */
export const invoiceTerms: PaymentProvider = {
  code: "invoice",
  name: "Pay by invoice",
  available: (cart) => cart.payment_terms_days !== null,
  start: async (r) => {
    if (r.payment_terms_days === null) throw new CommerceError("no_terms", "This cart cannot pay by invoice", 403)
    return { reference: `invoice_${r.idempotency_key}`, status: "on_terms" }
  },
  cancel: async () => {},
  refund: async () => {},
}
