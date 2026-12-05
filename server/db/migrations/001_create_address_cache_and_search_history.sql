CREATE TABLE addresses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cep VARCHAR(8) NOT NULL UNIQUE CHECK (cep ~ '^[0-9]{8}$'),
  logradouro TEXT NOT NULL DEFAULT '',
  bairro TEXT NOT NULL DEFAULT '',
  localidade TEXT NOT NULL DEFAULT '',
  uf VARCHAR(2) NOT NULL DEFAULT '',
  ddd VARCHAR(2) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX addresses_updated_at_idx ON addresses (updated_at);

CREATE TABLE search_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cep VARCHAR(8) NOT NULL CHECK (cep ~ '^[0-9]{8}$'),
  address_id BIGINT REFERENCES addresses (id) ON DELETE SET NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('found', 'not_found')),
  source VARCHAR(16) NOT NULL CHECK (source IN ('cache', 'viacep')),
  searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX search_history_cep_searched_at_idx
  ON search_history (cep, searched_at DESC);
