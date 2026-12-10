import { createSignal } from "solid-js";

function App() {
  const [cep, setCep] = createSignal("");
  const [endereco, setEndereco] = createSignal({
    logradouro: "",
    bairro: "",
    cidade: "",
    uf: "",
    ddd: "",
  });
  const [mensagemErro, setMensagemErro] = createSignal("");
  const [carregando, setCarregando] = createSignal(false);
  const [cepEmFoco, setCepEmFoco] = createSignal(false);
  const [cepConsultado, setCepConsultado] = createSignal("");

  const cepLimpo = () => cep().replace(/\D/g, "");
  const cepValido = () => cepLimpo().length === 8;
  const urlMapa = () => {
    const dadosEndereco = endereco();
    const partesEndereco = [
      dadosEndereco.logradouro !== "Não informado" ? dadosEndereco.logradouro : "",
      dadosEndereco.bairro !== "Não informado" ? dadosEndereco.bairro : "",
      dadosEndereco.cidade,
      dadosEndereco.uf,
      cepConsultado(),
    ].filter(Boolean);

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(partesEndereco.join(", "))}`;
  };

  const limparCampos = () => {
    setEndereco({
      logradouro: "",
      bairro: "",
      cidade: "",
      uf: "",
      ddd: "",
    });
    setCepConsultado("");
  };

  const buscarViaCepPublico = async (numeroCep) => {
    const response = await fetch(`https://viacep.com.br/ws/${numeroCep}/json/`);
    if (!response.ok) {
      throw new Error(`Falha na consulta pública: Status ${response.status}`);
    }
    return response.json();
  };

  const buscarEndereco = async () => {
    const numeroCep = cepLimpo();

    if (numeroCep.length !== 8) {
      setMensagemErro("Por favor, digite um CEP válido com 8 dígitos.");
      limparCampos();
      return;
    }

    setCarregando(true);
    setMensagemErro("");

    try {
      let dados;

      try {
        const response = await fetch(`/api/cep/${numeroCep}`);
        if (response.ok) {
          dados = await response.json();
        }
      } catch {
        dados = undefined;
      }

      if (!dados) {
        dados = await buscarViaCepPublico(numeroCep);
      }

      if (dados.erro === true || dados.erro === "true") {
        setMensagemErro("CEP não encontrado na base de dados.");
        limparCampos();
      } else {
        setEndereco({
          logradouro: dados.logradouro || "Não informado",
          bairro: dados.bairro || "Não informado",
          cidade: dados.localidade || "",
          uf: dados.uf || "",
          ddd: dados.ddd || "",
        });
        setCepConsultado(numeroCep);
      }
    } catch (error) {
      setMensagemErro("Falha de conexão. Verifique sua rede e tente novamente.");
      limparCampos();
    } finally {
      setCarregando(false);
    }
  };

  const formatarCep = (event) => {
    let valor = event.currentTarget.value.replace(/\D/g, "");
    if (valor.length > 5) {
      valor = valor.replace(/^(\d{5})(\d)/, "$1-$2");
    }
    setCep(valor);
  };

  const aoEnviar = (event) => {
    event.preventDefault();
    void buscarEndereco();
  };

  const aoSairDoCep = () => {
    setCepEmFoco(false);
    if (cepValido()) {
      void buscarEndereco();
    }
  };

  return (
    <main class="container">
      <div class="card-cep">
        <header class="card-header">
          <h1 class="brand-title">
            LupaUrbana
            <img class="brand-icon" src="./Lupa.png" alt="" aria-hidden="true" />
          </h1>
          <p>Descubra seu caminho a partir do CEP</p>
        </header>

        <form
          id="cepForm"
          class="cep-form"
          classList={{ "is-loading": carregando() }}
          aria-busy={carregando()}
          novalidate
          onSubmit={aoEnviar}
        >
          <div
            class="form-group search-group"
            classList={{
              "is-active": cepEmFoco(),
              "has-value": cep().trim() !== "",
              "is-ready": cepValido(),
            }}
          >
            <label for="cep">Informe o CEP</label>
            <div class="input-with-button">
              <input
                type="text"
                id="cep"
                placeholder="00000-000"
                maxLength={9}
                autoComplete="off"
                autofocus
                value={cep()}
                onInput={formatarCep}
                onFocus={() => setCepEmFoco(true)}
                onBlur={aoSairDoCep}
              />
              <button type="submit" id="btnBuscar" class="btn-buscar" disabled={carregando()}>
                <span classList={{ hidden: carregando() }}>Buscar</span>
                <div class="spinner" classList={{ hidden: !carregando() }}></div>
              </button>
            </div>
            <small id="mensagemErro" class="mensagem-erro">{mensagemErro()}</small>
          </div>

          <hr class="divisor" />

          <div class="form-grid">
            <div class="form-group full-width" classList={{ "has-value": endereco().logradouro !== "" }}>
              <label for="logradouro">Logradouro / Rua</label>
              <div class="address-input-with-map">
                <input
                  type="text"
                  id="logradouro"
                  readOnly
                  placeholder="Aguardando busca..."
                  value={endereco().logradouro}
                />
                {cepConsultado() && (
                  <a
                    class="map-icon-link"
                    href={urlMapa()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Ver no mapa"
                    title="Ver no mapa"
                    data-tooltip="Ver no mapa"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
                      <path d="M4.474 15h-.197a1 1 0 0 0-.969.753l-1.097 4.35a1.5 1.5 0 0 0 1.444 1.898L20.344 22a1.5 1.5 0 0 0 1.446-1.897l-1.098-4.35a1 1 0 0 0-.969-.753h-.197" />
                      <circle cx="12" cy="8" r="2" />
                    </svg>
                  </a>
                )}
              </div>
            </div>

            <div class="form-group" classList={{ "has-value": endereco().bairro !== "" }}>
              <label for="bairro">Bairro</label>
              <input type="text" id="bairro" readOnly placeholder="Aguardando busca..." value={endereco().bairro} />
            </div>

            <div class="form-group" classList={{ "has-value": endereco().cidade !== "" }}>
              <label for="cidade">Cidade</label>
              <input type="text" id="cidade" readOnly placeholder="Aguardando busca..." value={endereco().cidade} />
            </div>

            <div class="form-group" classList={{ "has-value": endereco().uf !== "" }}>
              <label for="uf">Estado (UF)</label>
              <input type="text" id="uf" readOnly placeholder="UF" value={endereco().uf} />
            </div>

            <div class="form-group" classList={{ "has-value": endereco().ddd !== "" }}>
              <label for="ddd">DDD</label>
              <input type="text" id="ddd" readOnly placeholder="DDD" value={endereco().ddd} />
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}

export default App;
