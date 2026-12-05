import { config } from "./config.js";
import { createApp } from "./app.js";
import { runMigrations } from "./db/migrate.js";
import { pool } from "./db/pool.js";
import { createAddressRepository } from "./repositories/address-repository.js";
import { createCepService } from "./services/cep-service.js";

const repository = createAddressRepository(pool);
const cepService = createCepService({
  repository,
  cacheTtlMs: config.cepCacheTtlMs,
  upstreamTimeoutMs: config.viacepTimeoutMs,
});
const app = createApp({ pool, cepService });

try {
  await runMigrations(pool);
  const server = app.listen(config.port, () => {
    console.log(`Backend disponível em http://localhost:${config.port}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  console.error("Não foi possível iniciar o backend.", error);
  await pool.end();
  process.exitCode = 1;
}
