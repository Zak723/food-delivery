export function parseCustomerContact(raw: string) {
  const value = raw.trim();
  const telegram = /^(?:@|(?:https?:\/\/)?t\.me\/)([a-z\d_]{4,32})\/?$/i.exec(value);
  if (telegram)
    return { type: "telegram" as const, value: "@" + telegram[1] };

  const digits = value.replace(/\D/g, "");
  if (/^\+?\d[\d\s().-]*$/.test(value) && digits.length >= 7 && digits.length <= 15)
    return { type: "phone" as const, value: (value.startsWith("+") ? "+" : "") + digits };

  if (/^(?=[a-z\d_]*[a-z])[a-z\d_]{4,32}$/i.test(value))
    return { type: "telegram" as const, value: "@" + value };

  return null;
}
