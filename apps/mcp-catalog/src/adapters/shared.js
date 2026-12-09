const SECRET_KEY_PATTERN = /(token|secret|password|passwd|credential|api[_-]?key|private[_-]?key|authorization|cookie)/i;
const AUTH_HEADER_PATTERN = /^(authorization|proxy-authorization|x-api-key|api-key|cookie)$/i;

export function isSecretKey(key) {
  return SECRET_KEY_PATTERN.test(String(key));
}

export function isAuthHeader(key) {
  return AUTH_HEADER_PATTERN.test(String(key));
}

export function valueHasMissingReference(value, env = process.env) {
  if (typeof value !== "string") return value == null;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const references = [
    ...trimmed.matchAll(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g),
    ...trimmed.matchAll(/(?<!\$)\$([A-Za-z_][A-Za-z0-9_]*)/g),
  ].map((match) => match[1]);
  return references.some((name) => !env[name]);
}

export function safeDiagnostic(source, message) {
  return { source, level: "要確認", message };
}
