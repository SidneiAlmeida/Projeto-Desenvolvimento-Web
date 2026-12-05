import "dotenv/config";

const readPositiveInteger = (name, fallback) => {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} precisa ser um número inteiro positivo.`);
  }
  return value;
};

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL não foi definida. Configure o arquivo .env.");
}

export const config = {
  port: readPositiveInteger("PORT", 3000),
  databaseUrl,
  dbPoolMax: readPositiveInteger("DB_POOL_MAX", 10),
  cepCacheTtlMs: readPositiveInteger("CEP_CACHE_TTL_SECONDS", 2592000) * 1000,
  viacepTimeoutMs: readPositiveInteger("VIACEP_TIMEOUT_MS", 10000),
};
