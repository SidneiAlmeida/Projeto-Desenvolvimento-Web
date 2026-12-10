# LupaUrbana

Aplicação web para consultar endereços por CEP ou nome de local, visualizar o resultado no Google Maps e guardar locais favoritos. O projeto também inclui uma API Node.js/Express com cache PostgreSQL e histórico de consultas.

> **Aplicação publicada:** [LupaUrbana no GitHub Pages](https://sidneialmeida.github.io/Projeto-Desenvolvimento-Web/)

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias e arquitetura](#tecnologias-e-arquitetura)
- [Pré-requisitos](#pré-requisitos)
- [Executar localmente](#executar-localmente)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Estrutura do projeto](#estrutura-do-projeto)
- [API HTTP](#api-http)
- [Testes e build](#testes-e-build)
- [Publicação no GitHub Pages](#publicação-no-github-pages)
- [Persistência e segurança](#persistência-e-segurança)
- [Solução de problemas](#solução-de-problemas)

## Funcionalidades

- Consultar CEP e exibir logradouro, bairro, cidade, estado e DDD.
- Pesquisar locais pelo nome. A busca tenta retornar o primeiro resultado encontrado no Brasil; acrescentar cidade ou estado ao termo ajuda a desambiguar.
- Abrir um endereço no Google Maps e buscar restaurantes e lanchonetes próximos.
- Criar uma conta local, entrar, sair e adicionar/remover locais favoritos.
- Usar a interface publicada sem iniciar localmente Node.js, Docker ou PostgreSQL.
- Executar a API completa com cache e histórico de consultas no PostgreSQL.

## Tecnologias e arquitetura

| Componente | Tecnologia | Uso |
| --- | --- | --- |
| Interface | SolidJS, Vite e CSS | Aplicação web responsiva |
| API | Node.js e Express | Consulta de CEP, health check e arquivos de produção |
| Banco de dados | PostgreSQL | Cache de endereços e histórico de CEPs consultados |
| Consulta de CEP | [ViaCEP](https://viacep.com.br/) | Fonte de dados para CEP |
| Busca por nome | [Nominatim / OpenStreetMap](https://nominatim.openstreetmap.org/) | Geocodificação de nome de local |
| Mapa e estabelecimentos | Google Maps | Links de endereço e busca de restaurantes próximos |
| Ambiente local do banco | Docker Compose | Inicialização do PostgreSQL |
| Hospedagem estática | GitHub Pages e GitHub Actions | Publicação automática da interface |

```text
Navegador
  ├── Vite em desenvolvimento ── /api/* ──► Express ──► PostgreSQL
  │                                      └──► ViaCEP
  ├── GitHub Pages ───────────────► ViaCEP (fallback no navegador)
  ├── Busca por nome ─────────────► Nominatim / OpenStreetMap
  └── Links de mapa ──────────────► Google Maps
```

Na consulta de CEP, a interface tenta primeiro a API local. Se ela não estiver disponível (por exemplo, no GitHub Pages), consulta o ViaCEP diretamente no navegador. A busca por nome é feita diretamente no serviço público Nominatim.

## Pré-requisitos

Para executar a interface e a API completas localmente:

- Git
- Node.js `20.19+` ou `22.12+` e npm
- Docker Desktop com Docker Compose v2 (ou Docker Engine e Docker Compose)

Para usar somente a versão hospedada, não é necessário instalar essas ferramentas: basta abrir o [site publicado](https://sidneialmeida.github.io/Projeto-Desenvolvimento-Web/) com conexão à internet.

## Executar localmente

### 1. Obter o código e instalar dependências

```bash
git clone https://github.com/SidneiAlmeida/Projeto-Desenvolvimento-Web.git
cd Projeto-Desenvolvimento-Web
npm ci
```

### 2. Configurar o ambiente

Crie o arquivo `.env` a partir do exemplo. No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

No macOS/Linux:

```bash
cp .env.example .env
```

Abra `.env` e substitua `replace-this-password` por uma senha local. Use a mesma senha em `DATABASE_URL` e `POSTGRES_PASSWORD`. Evite caracteres especiais na senha de demonstração; em uma URL de conexão, caracteres reservados precisam ser codificados.

### 3. Iniciar o PostgreSQL

Com o Docker Desktop aberto:

```bash
docker compose up -d --wait db
```

Confirme que o serviço está saudável:

```bash
docker compose ps
```

### 4. Iniciar API e interface

```bash
npm run dev
```

O comando inicia a API e o Vite em paralelo. Abra o endereço mostrado pelo Vite, normalmente <http://localhost:5173>. Se essa porta já estiver ocupada, o Vite escolhe outra e informa a URL no terminal. A API fica em <http://localhost:3000>.

As migrações SQL são executadas automaticamente quando a API inicia. Para encerrar, use `Ctrl+C` no terminal e, quando quiser parar também o banco:

```bash
docker compose down
```

O volume do PostgreSQL é mantido por padrão. **Atenção:** `docker compose down -v` também apaga o volume e os dados locais do banco.

### Executar somente a interface

Se não precisar da API nem do banco:

```bash
npm run dev:web
```

O Vite encaminhará chamadas de API para `localhost:3000`; sem backend, a consulta de CEP usa o fallback ViaCEP. Esse modo precisa de internet para consultar os serviços externos.

## Variáveis de ambiente

| Variável | Obrigatória | Padrão | Descrição |
| --- | --- | --- | --- |
| `DATABASE_URL` | Sim para iniciar a API | — | URL de conexão PostgreSQL, por exemplo `postgresql://buscacep:senha@localhost:5432/buscacep` |
| `PORT` | Não | `3000` | Porta da API e destino do proxy do Vite |
| `DB_POOL_MAX` | Não | `10` | Número máximo de conexões no pool PostgreSQL |
| `CEP_CACHE_TTL_SECONDS` | Não | `2592000` (30 dias) | Tempo de validade do cache de endereços |
| `VIACEP_TIMEOUT_MS` | Não | `10000` | Timeout da consulta do backend ao ViaCEP, em milissegundos |
| `POSTGRES_DB` | Não | `buscacep` | Nome do banco criado pelo container PostgreSQL |
| `POSTGRES_USER` | Não | `buscacep` | Usuário inicial do PostgreSQL |
| `POSTGRES_PASSWORD` | Sim para Compose | — | Senha inicial do PostgreSQL; deve corresponder à senha em `DATABASE_URL` |
| `POSTGRES_PORT` | Não | `5432` | Porta do host publicada pelo Docker Compose |

`POSTGRES_*` configura o container do banco; `DATABASE_URL` configura a conexão usada pela aplicação. Se alterar usuário, banco, senha ou porta, ajuste os dois lados de forma consistente. `.env` é ignorado pelo Git e não deve ser enviado ao repositório.

## Estrutura do projeto

```text
.
├── .github/
│   └── workflows/
│       └── deploy.yml           # build e publicação no GitHub Pages
├── public/
│   └── Lupa.png                 # ícone da aplicação
├── server/
│   ├── app.js                   # rotas HTTP e tratamento de erros
│   ├── config.js               # leitura e validação de configuração
│   ├── index.js                # inicialização da API e migrações
│   ├── app.test.js             # testes HTTP da API
│   ├── db/
│   │   ├── migrate.js          # execução versionada das migrações
│   │   ├── pool.js             # pool PostgreSQL
│   │   └── migrations/         # schema SQL versionado
│   ├── repositories/           # acesso ao PostgreSQL
│   └── services/               # consulta ViaCEP e regras do cache
├── src/
│   ├── App.jsx                 # interface, busca, conta e favoritos
│   └── index.jsx               # montagem da aplicação SolidJS
├── compose.yaml                # serviço PostgreSQL de desenvolvimento
├── index.html                  # documento HTML principal
├── style.css                   # estilos e responsividade
├── vite.config.js              # build e proxy local para a API
├── package.json                # scripts e dependências
└── .env.example                # modelo de configuração local
```

## API HTTP

Com a API em execução, a base local é `http://localhost:3000`.

| Método | Rota | Resposta |
| --- | --- | --- |
| `GET` | `/api/health` | `200` e `{"status":"ok"}` se o PostgreSQL estiver acessível |
| `GET` | `/api/cep/{cep}` | Endereço encontrado, `{"erro":true}` se o ViaCEP não localizar o CEP |

Exemplo:

```bash
curl http://localhost:3000/api/cep/01001000
```

Resposta para CEP encontrado:

```json
{
  "cep": "01001000",
  "logradouro": "Praça da Sé",
  "bairro": "Sé",
  "localidade": "São Paulo",
  "uf": "SP",
  "ddd": "11"
}
```

O endpoint remove caracteres não numéricos antes da validação. Se o CEP não tiver oito dígitos, responde `400`:

```json
{
  "error": "Formato de CEP inválido."
}
```

Falhas inesperadas retornam um erro HTTP `500`; falhas de comunicação com o ViaCEP retornam `502`. Os detalhes técnicos são registrados no log do servidor.

## Testes e build

Os testes existentes usam o runner nativo do Node.js e não exigem banco PostgreSQL:

```bash
npm test
```

Gerar os arquivos estáticos de produção:

```bash
npm run build
```

O resultado fica em `dist/`. Para servir a aplicação completa localmente em modo de produção, configure `.env`, inicie o PostgreSQL, gere o build e execute:

```bash
npm start
```

O servidor Express serve a API e os arquivos de `dist/` na porta definida por `PORT`.

## Publicação no GitHub Pages

O workflow [deploy.yml](.github/workflows/deploy.yml) compila e publica a interface sempre que há um push para `main`; também pode ser iniciado manualmente em **Actions**.

Na primeira configuração do repositório, defina **Settings → Pages → Build and deployment → GitHub Actions**. Após um deploy concluído, a versão pública fica em:

<https://sidneialmeida.github.io/Projeto-Desenvolvimento-Web/>

GitHub Pages hospeda somente os arquivos estáticos. Nessa versão:

- A consulta de CEP usa o fallback ViaCEP no navegador.
- A busca por nome de local usa Nominatim/OpenStreetMap.
- A conta e os favoritos ficam no armazenamento local do navegador.
- Não há API Express nem PostgreSQL hospedados pelo Pages.

Para hospedar a API completa, é necessário publicar também o backend Node.js e um PostgreSQL em um serviço que aceite aplicações server-side, além de configurar as variáveis de ambiente. O workflow atual publica apenas o frontend estático.

## Persistência e segurança

- Contas e favoritos são guardados no `localStorage` do navegador. Não são sincronizados entre navegadores ou dispositivos e são removidos se os dados do site forem limpos.
- O login local é demonstrativo, não substitui autenticação de produção: não existe servidor de identidade, recuperação de senha, proteção contra tentativas de login nem compartilhamento de contas. Não reutilize senhas pessoais.
- A API completa mantém cache e histórico no PostgreSQL. O histórico é de consultas por CEP; não armazena contas nem favoritos.
- Nunca publique `.env`, senhas ou URLs de banco com credenciais. O arquivo `.env.example` contém apenas valores de demonstração.
- Consultas por CEP e nome dependem dos serviços externos ViaCEP e Nominatim; links para mapa e estabelecimentos abrem o Google Maps. É necessária conexão com a internet.

## Solução de problemas

### `DATABASE_URL não foi definida`

Confirme que criou `.env` na raiz a partir de `.env.example`. Essa variável é obrigatória para iniciar a API, mas não para executar somente o frontend estático.

### `ECONNREFUSED` na porta `5432`

Confira se o Docker Desktop está iniciado e se o container está saudável:

```bash
docker compose up -d --wait db
docker compose ps
```

Se `5432` estiver sendo usado por outro PostgreSQL, altere `POSTGRES_PORT` no `.env` e a porta correspondente em `DATABASE_URL`.

### Erro de autenticação/conexão no PostgreSQL

Confira se `POSTGRES_USER`, `POSTGRES_DB` e `POSTGRES_PASSWORD` correspondem aos valores na `DATABASE_URL`. O PostgreSQL mantém os dados em um volume; trocar as variáveis de inicialização não altera as credenciais de um volume já criado.

### Porta `5173` ocupada

Encerre o Vite anterior com `Ctrl+C` no terminal correspondente ou use a porta alternativa que o Vite informar.

### Busca de local ou CEP sem resposta

Verifique a conexão com a internet e tente novamente. Para busca por nome, inclua cidade e estado para restringir resultados, por exemplo: `Praça da Sé, São Paulo, SP`. A busca por nome depende do serviço público Nominatim e pode retornar o resultado mais relevante, não uma lista de alternativas.

### GitHub Pages não atualizou

Confira a execução mais recente em **Actions**. A publicação só ocorre depois que os jobs de build e deploy terminam com sucesso.
