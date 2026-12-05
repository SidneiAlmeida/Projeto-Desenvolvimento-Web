export function createAddressRepository(pool) {
  const findByCep = async (cep) => {
    const result = await pool.query(
      `SELECT id, cep, logradouro, bairro, localidade, uf, ddd, updated_at AS "updatedAt"
       FROM addresses
       WHERE cep = $1`,
      [cep],
    );
    return result.rows[0] ?? null;
  };

  const recordFoundSearch = async ({ cep, addressId, source }) => {
    await pool.query(
      `INSERT INTO search_history (cep, address_id, status, source)
       VALUES ($1, $2, 'found', $3)`,
      [cep, addressId, source],
    );
  };

  const saveFoundSearch = async (address) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `INSERT INTO addresses (cep, logradouro, bairro, localidade, uf, ddd)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (cep) DO UPDATE SET
           logradouro = EXCLUDED.logradouro,
           bairro = EXCLUDED.bairro,
           localidade = EXCLUDED.localidade,
           uf = EXCLUDED.uf,
           ddd = EXCLUDED.ddd,
           updated_at = NOW()
         RETURNING id`,
        [
          address.cep,
          address.logradouro,
          address.bairro,
          address.localidade,
          address.uf,
          address.ddd,
        ],
      );
      const addressId = result.rows[0].id;
      await client.query(
        `INSERT INTO search_history (cep, address_id, status, source)
         VALUES ($1, $2, 'found', 'viacep')`,
        [address.cep, addressId],
      );
      await client.query("COMMIT");
      return addressId;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  };

  const recordNotFoundSearch = async (cep) => {
    await pool.query(
      `INSERT INTO search_history (cep, status, source)
       VALUES ($1, 'not_found', 'viacep')`,
      [cep],
    );
  };

  return {
    findByCep,
    recordFoundSearch,
    saveFoundSearch,
    recordNotFoundSearch,
  };
}
