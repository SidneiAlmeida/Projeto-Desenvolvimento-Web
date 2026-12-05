import express from "express";
import { fileURLToPath } from "node:url";

const distDirectory = fileURLToPath(new URL("../dist/", import.meta.url));

export function createApp({ pool, cepService }) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", async (request, response, next) => {
    try {
      await pool.query("SELECT 1");
      response.json({ status: "ok" });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/cep/:cep", async (request, response, next) => {
    const cep = request.params.cep.replace(/\D/g, "");
    if (!/^\d{8}$/.test(cep)) {
      response.status(400).json({ error: "Formato de CEP inválido." });
      return;
    }

    try {
      const address = await cepService.search(cep);
      response.json(address ?? { erro: true });
    } catch (error) {
      next(error);
    }
  });

  app.use(express.static(distDirectory));

  app.use((error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    console.error("Erro ao processar a requisição.", error);
    const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    const message = statusCode === 502
      ? "Falha de comunicação com o serviço de CEP."
      : "Erro interno do servidor.";

    response.status(statusCode).json({ error: message });
  });

  return app;
}
