import { For, Show, createSignal, onMount } from "solid-js";

const ACCOUNTS_KEY = "lupaurbana_accounts";
const SESSION_KEY = "lupaurbana_session";

function App() {
  const [abaAtiva, setAbaAtiva] = createSignal("busca");
  const [modoPesquisa, setModoPesquisa] = createSignal("cep");
  const [termoPesquisa, setTermoPesquisa] = createSignal("");
  const [cep, setCep] = createSignal("");
  const [endereco, setEndereco] = createSignal({
    logradouro: "",
    bairro: "",
    cidade: "",
    uf: "",
    ddd: "",
  });
  const [mensagemErro, setMensagemErro] = createSignal("");
  const [mensagemConta, setMensagemConta] = createSignal("");
  const [carregando, setCarregando] = createSignal(false);
  const [cepEmFoco, setCepEmFoco] = createSignal(false);
  const [cepConsultado, setCepConsultado] = createSignal("");
  const [localConsultado, setLocalConsultado] = createSignal("");
  const [opcaoConta, setOpcaoConta] = createSignal("");
  const [contas, setContas] = createSignal([]);
  const [usuarioAtual, setUsuarioAtual] = createSignal(null);
  const [nomeCadastro, setNomeCadastro] = createSignal("");
  const [emailCadastro, setEmailCadastro] = createSignal("");
  const [senhaCadastro, setSenhaCadastro] = createSignal("");
  const [emailLogin, setEmailLogin] = createSignal("");
  const [senhaLogin, setSenhaLogin] = createSignal("");

  onMount(() => {
    try {
      setContas(JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]"));
      const email = localStorage.getItem(SESSION_KEY);
      if (email) {
        const conta = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]")
          .find((item) => item.email === email);
        setUsuarioAtual(conta || null);
      }
    } catch {
      setContas([]);
      setUsuarioAtual(null);
    }

    const existingScript = document.querySelector('script[data-google-identity]');
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = "true";
      document.head.appendChild(script);
    }
  });

  const cepLimpo = () => cep().replace(/\D/g, "");
  const cepValido = () => cepLimpo().length === 8;

  const enderecoCompleto = () => {
    const dados = endereco();
    return [
      dados.logradouro !== "Não informado" ? dados.logradouro : "",
      dados.bairro !== "Não informado" ? dados.bairro : "",
      dados.cidade,
      dados.uf,
      localConsultado() || cepConsultado(),
    ].filter(Boolean).join(", ");
  };

  const urlMapa = () => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoCompleto())}`;
  };

  const urlRestaurantes = () => {
    const consulta = enderecoCompleto()
      ? `lanchonetes e restaurantes próximos de ${enderecoCompleto()}`
      : "lanchonetes e restaurantes próximos";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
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
    setLocalConsultado("");
  };

  const buscarViaCepPublico = async (numeroCep) => {
    const response = await fetch(`https://viacep.com.br/ws/${numeroCep}/json/`);
    if (!response.ok) {
      throw new Error(`Falha na consulta pública: Status ${response.status}`);
    }
    return response.json();
  };

  const buscarPorNomeLocal = async (termo) => {
    const params = new URLSearchParams({
      format: "json",
      addressdetails: "1",
      countrycodes: "br",
      limit: "1",
      q: termo,
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
    if (!response.ok) {
      throw new Error(`Falha na busca de locais: Status ${response.status}`);
    }
    const resultados = await response.json();
    if (!resultados.length) return null;

    const resultado = resultados[0];
    const enderecoResultado = resultado.address || {};
    return {
      logradouro: enderecoResultado.road
        || enderecoResultado.pedestrian
        || enderecoResultado.attraction
        || enderecoResultado.building
        || resultado.name
        || "Não informado",
      bairro: enderecoResultado.suburb
        || enderecoResultado.neighbourhood
        || enderecoResultado.quarter
        || "Não informado",
      localidade: enderecoResultado.city
        || enderecoResultado.town
        || enderecoResultado.village
        || enderecoResultado.municipality
        || "",
      uf: enderecoResultado.state || "",
      ddd: "",
      postcode: enderecoResultado.postcode || "",
      displayName: resultado.display_name,
    };
  };

  const buscarEndereco = async () => {
    setCarregando(true);
    setMensagemErro("");

    try {
      if (modoPesquisa() === "local") {
        const termo = termoPesquisa().trim();
        if (termo.length < 3) {
          setMensagemErro("Digite pelo menos 3 caracteres para pesquisar o local.");
          limparCampos();
          return;
        }

        const dados = await buscarPorNomeLocal(termo);
        if (!dados) {
          setMensagemErro("Local não encontrado. Tente informar cidade, bairro ou nome.");
          limparCampos();
          return;
        }

        setEndereco({
          logradouro: dados.logradouro || "Não informado",
          bairro: dados.bairro || "Não informado",
          cidade: dados.localidade || "",
          uf: dados.uf || "",
          ddd: dados.ddd || "",
        });
        setCepConsultado(dados.postcode || "");
        setLocalConsultado(dados.displayName || termo);
        return;
      }

      const numeroCep = cepLimpo();
      if (numeroCep.length !== 8) {
        setMensagemErro("Por favor, digite um CEP válido com 8 dígitos.");
        limparCampos();
        return;
      }

      let dados;
      try {
        const response = await fetch(`/api/cep/${numeroCep}`);
        if (response.ok) dados = await response.json();
      } catch {
        dados = undefined;
      }

      if (!dados) dados = await buscarViaCepPublico(numeroCep);
      if (dados.erro === true || dados.erro === "true") {
        setMensagemErro("CEP não encontrado na base de dados.");
        limparCampos();
        return;
      }

      setEndereco({
        logradouro: dados.logradouro || "Não informado",
        bairro: dados.bairro || "Não informado",
        cidade: dados.localidade || "",
        uf: dados.uf || "",
        ddd: dados.ddd || "",
      });
      setCepConsultado(numeroCep);
      setLocalConsultado("");
    } catch {
      setMensagemErro("Falha de conexão. Verifique sua rede e tente novamente.");
      limparCampos();
    } finally {
      setCarregando(false);
    }
  };

  const hashSenha = async (senha) => {
    if (!window.crypto?.subtle) return btoa(senha);
    const bytes = await window.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(senha),
    );
    return Array.from(new Uint8Array(bytes))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  };

  const renderGoogleLogin = () => {
    const clientId = document
      .querySelector('meta[name="google-signin-client_id"]')
      ?.getAttribute("content")
      ?.trim();
    const container = document.getElementById("google-signin-button");

    if (!clientId) {
      setMensagemConta("Login Google ainda não configurado. Adicione o Client ID OAuth do Google.");
      return;
    }
    if (!window.google?.accounts?.id || !container) {
      setMensagemConta("Carregando o login Google. Tente novamente em alguns segundos.");
      return;
    }

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (credentialResponse) => {
        try {
          const payload = credentialResponse.credential.split(".")[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");
          const dadosGoogle = JSON.parse(decodeURIComponent(
            Array.from(atob(payload + "=".repeat((4 - payload.length % 4) % 4)))
              .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`)
              .join(""),
          ));
          const email = dadosGoogle.email?.toLowerCase();
          if (!email) {
            setMensagemConta("Não foi possível obter o e-mail da conta Google.");
            return;
          }

          let conta = contas().find((item) => item.email === email);
          if (!conta) {
            conta = {
              id: `google-${dadosGoogle.sub}`,
              name: dadosGoogle.name || "Usuário Google",
              email,
              provider: "google",
              picture: dadosGoogle.picture || "",
              favorites: [],
            };
            salvarContas([...contas(), conta]);
          } else if (conta.provider !== "google") {
            conta = { ...conta, provider: "google", picture: dadosGoogle.picture || conta.picture };
            atualizarContaAtual(conta);
          }

          setUsuarioAtual(conta);
          localStorage.setItem(SESSION_KEY, email);
          setMensagemConta(`Bem-vindo, ${conta.name}!`);
        } catch {
          setMensagemConta("Não foi possível concluir o login com Google.");
        }
      },
    });
    container.innerHTML = "";
    window.google.accounts.id.renderButton(container, {
      type: "standard",
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "continue_with",
      width: 320,
      locale: "pt-BR",
    });
  };

  const salvarContas = (novasContas) => {
    setContas(novasContas);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(novasContas));
  };

  const cadastrarUsuario = async (event) => {
    event.preventDefault();
    setMensagemConta("");
    const nome = nomeCadastro().trim();
    const email = emailCadastro().trim().toLowerCase();

    if (!nome || !email || !senhaCadastro()) {
      setMensagemConta("Preencha nome, e-mail e senha.");
      return;
    }

    if (contas().some((conta) => conta.email === email)) {
      setMensagemConta("Já existe uma conta cadastrada com este e-mail.");
      return;
    }

    const conta = {
      id: `${Date.now()}-${email}`,
      name: nome,
      email,
      passwordHash: await hashSenha(senhaCadastro()),
      favorites: [],
    };
    const novasContas = [...contas(), conta];
    salvarContas(novasContas);
    setUsuarioAtual(conta);
    localStorage.setItem(SESSION_KEY, email);
    setNomeCadastro("");
    setEmailCadastro("");
    setSenhaCadastro("");
    setMensagemConta("Cadastro realizado. Você já está conectado.");
  };

  const entrar = async (event) => {
    event.preventDefault();
    setMensagemConta("");
    const email = emailLogin().trim().toLowerCase();
    const conta = contas().find((item) => item.email === email);

    if (!conta || conta.passwordHash !== await hashSenha(senhaLogin())) {
      setMensagemConta("E-mail ou senha incorretos.");
      return;
    }

    setUsuarioAtual(conta);
    localStorage.setItem(SESSION_KEY, email);
    setEmailLogin("");
    setSenhaLogin("");
    setMensagemConta(`Bem-vindo, ${conta.name}!`);
  };

  const sair = () => {
    setUsuarioAtual(null);
    localStorage.removeItem(SESSION_KEY);
    setMensagemConta("Você saiu da conta.");
  };

  const atualizarContaAtual = (contaAtualizada) => {
    const novasContas = contas().map((conta) =>
      conta.id === contaAtualizada.id ? contaAtualizada : conta,
    );
    salvarContas(novasContas);
    setUsuarioAtual(contaAtualizada);
  };

  const favoritarEndereco = () => {
    if (!usuarioAtual()) {
      setMensagemConta("Entre ou cadastre-se na aba Minha conta para favoritar.");
      setAbaAtiva("conta");
      return;
    }

    const identificador = localConsultado() || cepConsultado();
    if (!identificador) {
      setMensagemErro("Pesquise um endereço antes de adicionar aos favoritos.");
      return;
    }

    const jaExiste = usuarioAtual().favorites?.some((item) =>
      item.idLabel === identificador,
    );
    if (jaExiste) {
      setMensagemConta("Este endereço já está nos seus favoritos.");
      setAbaAtiva("conta");
      return;
    }

    const favorito = {
      id: `${Date.now()}-${identificador}`,
      idLabel: identificador,
      cep: cepConsultado() || "Local nomeado",
      label: enderecoCompleto(),
      createdAt: new Date().toISOString(),
    };
    atualizarContaAtual({
      ...usuarioAtual(),
      favorites: [favorito, ...(usuarioAtual().favorites || [])],
    });
    setMensagemConta("Local favoritado com sucesso.");
    setAbaAtiva("conta");
  };

  const removerFavorito = (id) => {
    atualizarContaAtual({
      ...usuarioAtual(),
      favorites: (usuarioAtual().favorites || []).filter((item) => item.id !== id),
    });
  };

  const formatarCep = (event) => {
    let valor = event.currentTarget.value.replace(/\D/g, "");
    if (valor.length > 5) valor = valor.replace(/^(\d{5})(\d)/, "$1-$2");
    setCep(valor);
  };

  const aoEnviar = (event) => {
    event.preventDefault();
    void buscarEndereco();
  };

  const aoSairDoCep = () => {
    setCepEmFoco(false);
    if (cepValido()) void buscarEndereco();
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

        <nav class="app-tabs" aria-label="Navegação principal">
          <button
            type="button"
            classList={{ active: abaAtiva() === "busca" }}
            onClick={() => setAbaAtiva("busca")}
          >
            Buscar CEP
          </button>
          <button
            type="button"
            classList={{ active: abaAtiva() === "conta" }}
            onClick={() => setAbaAtiva("conta")}
          >
            Minha conta
          </button>
        </nav>

        <Show when={abaAtiva() === "busca"}>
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
                "has-value": modoPesquisa() === "cep"
                  ? cep().trim() !== ""
                  : termoPesquisa().trim() !== "",
                "is-ready": modoPesquisa() === "cep"
                  ? cepValido()
                  : termoPesquisa().trim().length >= 3,
              }}
            >
              <div class="search-mode" role="group" aria-label="Modo de pesquisa">
                <button
                  type="button"
                  classList={{ active: modoPesquisa() === "cep" }}
                  onClick={() => {
                    setModoPesquisa("cep");
                    setTermoPesquisa("");
                    limparCampos();
                    setMensagemErro("");
                  }}
                >
                  CEP
                </button>
                <button
                  type="button"
                  classList={{ active: modoPesquisa() === "local" }}
                  onClick={() => {
                    setModoPesquisa("local");
                    setCep("");
                    limparCampos();
                    setMensagemErro("");
                  }}
                >
                  Nome do local
                </button>
              </div>
              <label for="search-location">
                {modoPesquisa() === "cep" ? "Informe o CEP" : "Nome do local"}
              </label>
              <div class="input-with-button">
                <Show
                  when={modoPesquisa() === "cep"}
                  fallback={
                    <input
                      type="text"
                      id="search-location"
                      placeholder="Ex.: Parque Vaca Brava"
                      autoComplete="off"
                      autofocus
                      value={termoPesquisa()}
                      onInput={(event) => setTermoPesquisa(event.currentTarget.value)}
                      onFocus={() => setCepEmFoco(true)}
                      onBlur={() => setCepEmFoco(false)}
                    />
                  }
                >
                  <input
                    type="text"
                    id="search-location"
                    placeholder="00000-000"
                    maxLength={9}
                    autoComplete="off"
                    autofocus
                    value={cep()}
                    onInput={formatarCep}
                    onFocus={() => setCepEmFoco(true)}
                    onBlur={aoSairDoCep}
                  />
                </Show>
                <button type="submit" class="btn-buscar" disabled={carregando()}>
                  <span classList={{ hidden: carregando() }}>Buscar</span>
                  <div class="spinner" classList={{ hidden: !carregando() }}></div>
                </button>
              </div>
              <small class="mensagem-erro">{mensagemErro()}</small>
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
                  <Show when={localConsultado() || cepConsultado()}>
                    <button
                      type="button"
                      class="favorite-button"
                      onClick={favoritarEndereco}
                      aria-label="Adicionar localização aos favoritos"
                      title="Adicionar aos favoritos"
                    >
                      ★
                    </button>
                    <a
                      class="map-icon-link"
                      href={urlMapa()}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ver no mapa"
                      title="Ver no mapa"
                      data-tooltip="Ver no mapa"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
                        <path d="M4.474 15h-.197a1 1 0 0 0-.969.753l-1.097 4.35a1.5 1.5 0 0 0 1.444 1.898L20.344 22a1.5 1.5 0 0 0 1.446-1.897l-1.098-4.35a1 1 0 0 0-.969-.753h-.197" />
                        <circle cx="12" cy="8" r="2" />
                      </svg>
                    </a>
                  </Show>
                </div>
              </div>

              <Show when={localConsultado() || cepConsultado()}>
                <div class="nearby-actions full-width">
                  <a href={urlRestaurantes()} target="_blank" rel="noopener noreferrer">
                    Restaurantes e lanchonetes próximos
                  </a>
                </div>
              </Show>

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
        </Show>

        <Show when={abaAtiva() === "conta"}>
          <section class="account-panel">
            <Show
              when={usuarioAtual()}
              fallback={
                <div class="auth-choice">
                  <h2>Você já possui cadastro?</h2>
                  <p>Escolha como deseja acessar sua conta.</p>
                  <div class="auth-choice-actions">
                    <button
                      type="button"
                      classList={{ active: opcaoConta() === "login" }}
                      onClick={() => setOpcaoConta("login")}
                    >
                      Já tenho cadastro
                    </button>
                    <button
                      type="button"
                      classList={{ active: opcaoConta() === "cadastro" }}
                      onClick={() => setOpcaoConta("cadastro")}
                    >
                      Quero me cadastrar
                    </button>
                  </div>

                  <Show when={opcaoConta() === "login"}>
                    <form class="account-form account-form-single" onSubmit={entrar}>
                      <h3>Entrar</h3>
                      <label>E-mail
                        <input type="email" value={emailLogin()} onInput={(event) => setEmailLogin(event.currentTarget.value)} />
                      </label>
                      <label>Senha
                        <input type="password" value={senhaLogin()} onInput={(event) => setSenhaLogin(event.currentTarget.value)} />
                      </label>
                      <button type="submit" class="account-button">Login</button>
                      <div class="auth-divider"><span>ou</span></div>
                      <div id="google-signin-button" class="google-signin-button"></div>
                      <button type="button" class="google-fallback-button" onClick={renderGoogleLogin}>
                        Entrar com Google
                      </button>
                    </form>
                  </Show>

                  <Show when={opcaoConta() === "cadastro"}>
                    <form class="account-form account-form-single" onSubmit={cadastrarUsuario}>
                      <h3>Criar conta</h3>
                      <label>Nome
                        <input type="text" value={nomeCadastro()} onInput={(event) => setNomeCadastro(event.currentTarget.value)} />
                      </label>
                      <label>E-mail
                        <input type="email" value={emailCadastro()} onInput={(event) => setEmailCadastro(event.currentTarget.value)} />
                      </label>
                      <label>Senha
                        <input type="password" value={senhaCadastro()} onInput={(event) => setSenhaCadastro(event.currentTarget.value)} />
                      </label>
                      <button type="submit" class="account-button">Criar conta</button>
                    </form>
                  </Show>
                </div>
              }
            >
              <div class="profile-header">
                <div>
                  <span class="profile-label">Conta ativa</span>
                  <h2>{usuarioAtual().name}</h2>
                  <p>{usuarioAtual().email}</p>
                </div>
                <button type="button" class="logout-button" onClick={sair}>Sair</button>
              </div>

              <div class="favorites-heading">
                <h3>Locais favoritos</h3>
                <span>{usuarioAtual().favorites?.length || 0}</span>
              </div>

              <Show
                when={(usuarioAtual().favorites || []).length > 0}
                fallback={<p class="empty-favorites">Nenhum local favoritado ainda.</p>}
              >
                <div class="favorites-list">
                  <For each={usuarioAtual().favorites}>
                    {(favorito) => (
                      <article class="favorite-card">
                        <div>
                          <strong>{favorito.label}</strong>
                          <span>CEP {favorito.cep}</span>
                        </div>
                        <div class="favorite-actions">
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(favorito.label)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Mapa
                          </a>
                          <button type="button" onClick={() => removerFavorito(favorito.id)}>
                            Remover
                          </button>
                        </div>
                      </article>
                    )}
                  </For>
                </div>
              </Show>
            </Show>
            <Show when={mensagemConta()}>
              <p class="account-message">{mensagemConta()}</p>
            </Show>
          </section>
        </Show>
      </div>
    </main>
  );
}

export default App;
