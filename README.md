# LupaUrbana

Projeto universitário do repositório `Projeto-Desenvolvimento-Web`. Aplicação SolidJS com uma API Node/Express e persistência PostgreSQL. A API consulta o ViaCEP, mantém um cache com validade configurável e registra cada busca no histórico.

## Publicação no GitHub Pages

O projeto possui fallback para consulta direta ao ViaCEP, portanto a busca também funciona sem Docker, PostgreSQL ou servidor Node. Qualquer alteração enviada para a branch `main` é publicada automaticamente pelo workflow `.github/workflows/deploy.yml`.

Para o professor validar o projeto, ative **GitHub Pages** em **Settings > Pages > Build and deployment > GitHub Actions** no repositório.

## Desenvolvimento local

1. Copie `.env.example` para `.env` (`Copy-Item .env.example .env`) e use o mesmo valor de senha em `DATABASE_URL` e `POSTGRES_PASSWORD`.
2. Com o Docker Desktop iniciado, aguarde o banco ficar pronto: `docker compose up -d --wait db`.
3. Instale as dependências: `npm install`.
4. Inicie a API e o Vite: `npm run dev`.

O Vite encaminha `/api` ao backend local. As migrações SQL são aplicadas automaticamente quando o backend inicia. A imagem do PostgreSQL mantém os dados em um volume Docker.

## Produção

Execute `npm run build` e depois `npm start`. O backend atende a API e serve os arquivos de `dist/`. Configure `DATABASE_URL`, `PORT` e os demais parâmetros pelo ambiente; não versione o arquivo `.env`.

## API

- `GET /api/cep/:cep`: retorna o endereço, `{ "erro": true }` quando o CEP não existe, ou um erro HTTP em caso de falha no serviço externo.
- `GET /api/health`: verifica a disponibilidade do backend e do banco.

O schema mantém os endereços em `addresses` e cada consulta, inclusive CEP não encontrado, em `search_history`. Novas alterações de schema devem ser adicionadas como arquivos SQL numerados em `server/db/migrations/`.

## Testes

Execute `npm test` para verificar o serviço de consulta e as regras de cache sem depender do banco externo.
