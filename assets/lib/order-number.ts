// A stable display number; the full ID remains the internal order identifier.
export function orderNumber(id: string): string {
  const hex = id.replaceAll("-", "");
  const value = /^[a-f0-9]+$/i.test(hex) ? BigInt("0x" + hex) : 0n;
  return (value % 1_000_000n).toString().padStart(6, "0");
}
