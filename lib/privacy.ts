/** E-mail mascarado para exibição (ex.: "ja•••@g•••.com"). Nunca devolve o endereço completo. */
export function maskEmail(email?: string | null) {
  const e = String(email || "").trim();
  const at = e.indexOf("@");
  if (at < 1) return e ? "•••" : "—";
  const user = e.slice(0, at), domain = e.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const host = dot > 0 ? domain.slice(0, dot) : domain, tld = dot > 0 ? domain.slice(dot) : "";
  return `${user.slice(0, Math.min(2, user.length - 1) || 1)}•••@${host.slice(0, 1)}•••${tld}`;
}
