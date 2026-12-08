export function parseCustomerContact(raw: string) {
  // Reject markup and invisible controls before normalizing the contact.
  // Never strip them into a different, apparently valid phone or username.
  if (/[<>"'`&\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(raw)) return null;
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
