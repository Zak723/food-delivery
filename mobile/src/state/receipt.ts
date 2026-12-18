import type { OrderResult } from "@/lib/order";

/** The last sent order, shown on the success screen (too large for route params). */
let last: (OrderResult & { sentAt: string }) | null = null;
export const setReceipt = (result: OrderResult) => { last = { ...result, sentAt: new Date().toISOString() }; };
export const getReceipt = () => last;
