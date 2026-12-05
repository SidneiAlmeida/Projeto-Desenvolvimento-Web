import assert from "node:assert/strict";
import test from "node:test";
import { createCepService } from "./cep-service.js";

const cep = "01001000";
const freshAddress = {
  id: "1",
  cep,
  logradouro: "Praça da Sé",
  bairro: "Sé",
  localidade: "São Paulo",
  uf: "SP",
  ddd: "11",
  updatedAt: new Date(),
};

test("returns a fresh cached address and records the search", async () => {
  const searchEvents = [];
  const repository = {
    findByCep: async () => freshAddress,
    recordFoundSearch: async (event) => searchEvents.push(event),
    saveFoundSearch: async () => assert.fail("cache hit should not write the address again"),
    recordNotFoundSearch: async () => assert.fail("cache hit should not record a miss"),
  };
  const service = createCepService({
    repository,
    cacheTtlMs: 60000,
    upstreamTimeoutMs: 1000,
    fetchImpl: async () => assert.fail("cache hit should not call ViaCEP"),
  });

  const result = await service.search(cep);

  assert.equal(result.localidade, "São Paulo");
  assert.deepEqual(searchEvents, [{ cep, addressId: "1", source: "cache" }]);
});

test("fetches and stores an address on a cache miss", async () => {
  let savedAddress;
  let requestedUrl;
  const repository = {
    findByCep: async () => null,
    recordFoundSearch: async () => assert.fail("new address should be stored with its search"),
    saveFoundSearch: async (address) => { savedAddress = address; },
    recordNotFoundSearch: async () => assert.fail("found address should not be recorded as missing"),
  };
  const service = createCepService({
    repository,
    cacheTtlMs: 60000,
    upstreamTimeoutMs: 1000,
    fetchImpl: async (url) => {
      requestedUrl = url;
      return new Response(JSON.stringify({
        logradouro: "Praça da Sé",
        bairro: "Sé",
        localidade: "São Paulo",
        uf: "SP",
        ddd: "11",
      }));
    },
  });

  const result = await service.search(cep);

  assert.equal(requestedUrl, `https://viacep.com.br/ws/${cep}/json/`);
  assert.deepEqual(savedAddress, {
    cep,
    logradouro: "Praça da Sé",
    bairro: "Sé",
    localidade: "São Paulo",
    uf: "SP",
    ddd: "11",
  });
  assert.equal(result.localidade, "São Paulo");
});

test("records an unsuccessful search when ViaCEP does not find the CEP", async () => {
  let notFoundCep;
  const repository = {
    findByCep: async () => null,
    recordFoundSearch: async () => assert.fail("not-found response cannot be recorded as found"),
    saveFoundSearch: async () => assert.fail("not-found response cannot be saved as an address"),
    recordNotFoundSearch: async (searchedCep) => { notFoundCep = searchedCep; },
  };
  const service = createCepService({
    repository,
    cacheTtlMs: 60000,
    upstreamTimeoutMs: 1000,
    fetchImpl: async () => new Response(JSON.stringify({ erro: true })),
  });

  assert.equal(await service.search(cep), null);
  assert.equal(notFoundCep, cep);
});
