export function getApiKeyPepper(): string {
  const fromEnv = process.env.API_KEY_PEPPER;
  if (typeof fromEnv === "string" && fromEnv.length > 0) {
    return fromEnv;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("API_KEY_PEPPER must be set in production");
  }
  return "dev-api-key-pepper-change-me";
}