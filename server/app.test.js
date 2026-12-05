import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "./app.js";

async function withServer(run) {
  const app = createApp({
    pool: { query: async () => ({ rows: [{ "?column?": 1 }] }) },
    cepService: {
      search: async (cep) => ({
        cep,
        logradouro: "Praça da Sé",
        bairro: "Sé",
        localidade: "São Paulo",
        uf: "SP",
        ddd: "11",
      }),
    },
  });
  const server = app.listen(0);
  await once(server, "listening");

  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test("CEP endpoint returns the address shape expected by the frontend", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/cep/01001000`);
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.cep, "01001000");
    assert.equal(data.localidade, "São Paulo");
  });
});

test("CEP endpoint rejects invalid input before calling the service", async () => {
  let called = false;
  const app = createApp({
    pool: { query: async () => ({ rows: [] }) },
    cepService: { search: async () => { called = true; } },
  });
  const server = app.listen(0);
  await once(server, "listening");

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/cep/123`);
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
