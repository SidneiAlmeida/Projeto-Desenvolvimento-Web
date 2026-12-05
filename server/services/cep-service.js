export class ViaCepError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ViaCepError";
    this.statusCode = 502;
  }
}

export function createCepService({
  repository,
  fetchImpl = fetch,
  cacheTtlMs,
  upstreamTimeoutMs,
}) {
  const search = async (cep) => {
    const cachedAddress = await repository.findByCep(cep);
    const cachedAt = cachedAddress ? new Date(cachedAddress.updatedAt).getTime() : NaN;
    const cacheIsFresh =
      Number.isFinite(cachedAt) && Date.now() - cachedAt < cacheTtlMs;

    if (cacheIsFresh) {
      await repository.recordFoundSearch({
        cep,
        addressId: cachedAddress.id,
        source: "cache",
      });
      return {
        cep: cachedAddress.cep,
        logradouro: cachedAddress.logradouro,
        bairro: cachedAddress.bairro,
        localidade: cachedAddress.localidade,
        uf: cachedAddress.uf,
        ddd: cachedAddress.ddd,
      };
    }

    let response;
    try {
      response = await fetchImpl(`https://viacep.com.br/ws/${cep}/json/`, {
        signal: AbortSignal.timeout(upstreamTimeoutMs),
      });
    } catch (error) {
      throw new ViaCepError("Falha ao consultar o ViaCEP.", { cause: error });
    }

    if (!response.ok) {
      throw new ViaCepError(`ViaCEP respondeu com status ${response.status}.`);
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw new ViaCepError("O ViaCEP retornou uma resposta inválida.", { cause: error });
    }

    if (data.erro === true || data.erro === "true") {
      await repository.recordNotFoundSearch(cep);
      return null;
    }

    const address = {
      cep,
      logradouro: data.logradouro || "",
      bairro: data.bairro || "",
      localidade: data.localidade || "",
      uf: data.uf || "",
      ddd: data.ddd || "",
    };

    await repository.saveFoundSearch(address);
    return address;
  };

  return { search };
}
