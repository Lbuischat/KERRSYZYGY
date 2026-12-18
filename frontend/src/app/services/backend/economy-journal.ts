// One unresolved operation per account. This journal is not a wallet and
// contains no token or password. The server remains the source of truth.
export const ECONOMY_OPERATIONS = [
  "shop",
  "fountain",
  "guild",
  "farm",
  "forge",
  "forge/craft",
  "me/use-progression-item",
] as const;
export type EconomyOperation = (typeof ECONOMY_OPERATIONS)[number];
export interface EconomyIntent {
  readonly accountId: string;
  readonly operation: EconomyOperation;
  readonly itemCode: string;
  readonly quantity: number;
  readonly requestId: string;
}
export function validateIntent(raw: unknown, accountId: string): EconomyIntent {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Invalid pending operation.");
  const d = raw as Record<string, unknown>;
  if (
    Object.keys(d).length !== 5 ||
    d["accountId"] !== accountId ||
    !/^mongo-[a-fA-F0-9]{24}$/.test(accountId) ||
    !ECONOMY_OPERATIONS.includes(d["operation"] as EconomyOperation) ||
    typeof d["itemCode"] !== "string" ||
    !/^[a-z0-9-]{1,100}$/.test(d["itemCode"]) ||
    typeof d["quantity"] !== "number" ||
    !Number.isSafeInteger(d["quantity"]) ||
    d["quantity"] < 1 ||
    d["quantity"] > 2147483647 ||
    (["forge", "forge/craft", "me/use-progression-item"].includes(
      d["operation"] as string,
    ) &&
      d["quantity"] !== 1) ||
    (d["operation"] === "fountain" && (d["itemCode"] !== "astral-fountain" || d["quantity"] !== 1)) ||
    typeof d["requestId"] !== "string" ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(d["requestId"])
  )
    throw new Error("Invalid pending operation.");
  return Object.freeze({
    accountId,
    operation: d["operation"] as EconomyOperation,
    itemCode: d["itemCode"],
    quantity: d["quantity"],
    requestId: d["requestId"],
  });
}
export function sameIntent(a: EconomyIntent, b: EconomyIntent): boolean {
  return (
    a.accountId === b.accountId &&
    a.operation === b.operation &&
    a.itemCode === b.itemCode &&
    a.quantity === b.quantity &&
    a.requestId === b.requestId
  );
}
export function receiptMatches(intent: EconomyIntent, raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const r = raw as Record<string, unknown>;
  const merchant =
    intent.operation === "forge/craft"
      ? "forge"
      : intent.operation === "me/use-progression-item"
        ? "inventory"
        : intent.operation;
  const action =
    intent.operation === "forge/craft"
      ? "craft"
      : intent.operation === "me/use-progression-item"
        ? "consume"
        : "buy";
  return (
    r["request_id"] === intent.requestId &&
    r["merchant"] === merchant &&
    (r["action"] ?? "buy") === action &&
    r["quantity"] === intent.quantity &&
    typeof r["_id"] === "string" &&
    /^[a-fA-F0-9]{24}$/.test(r["_id"])
  );
}
export class EconomyJournal {
  constructor(
    private readonly storage: Pick<
      Storage,
      "getItem" | "setItem" | "removeItem"
    >,
  ) {}
  private key(accountId: string) {
    if (!/^mongo-[a-fA-F0-9]{24}$/.test(accountId))
      throw new Error("Invalid account.");
    return `kerr-economy-pending-v1:${accountId}`;
  }
  read(accountId: string): EconomyIntent | null {
    const raw = this.storage.getItem(this.key(accountId));
    return raw === null ? null : validateIntent(JSON.parse(raw), accountId);
  }
  reserve(intent: EconomyIntent) {
    const value = validateIntent(intent, intent.accountId),
      prior = this.read(value.accountId);
    if (prior && !sameIntent(prior, value))
      throw new Error("Resolve the previous operation first.");
    if (!prior)
      this.storage.setItem(this.key(value.accountId), JSON.stringify(value));
  }
  // Only use for a first attempt with a definitive validation rejection.
  // Never call after a timeout, retry, or missing receipt.
  releaseRejectedFirstAttempt(intent: EconomyIntent) {
    const prior = this.read(intent.accountId);
    if (!prior || !sameIntent(prior, intent)) throw new Error("Pending operation changed.");
    this.storage.removeItem(this.key(intent.accountId));
  }
  acknowledge(intent: EconomyIntent, receipt: unknown) {
    const prior = this.read(intent.accountId);
    if (
      !prior ||
      !sameIntent(prior, intent) ||
      !receiptMatches(intent, receipt)
    )
      throw new Error("Receipt does not match pending operation.");
    this.storage.removeItem(this.key(intent.accountId));
  }
}
