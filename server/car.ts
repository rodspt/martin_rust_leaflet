// =============================================================================
// server/car.ts — Consultas ao banco CAR (PostgreSQL/PostGIS)
// Usa CAR_DATABASE_URL (mesmo do Martin) para obter centroid de imóveis
// =============================================================================

import pg from "pg";

const { Pool } = pg;

let pool: pg.Pool | null = null;

function getPool(): pg.Pool | null {
  const url = process.env.CAR_DATABASE_URL || process.env.MARTIN_DATABASE_URL;
  if (!url || pool) return pool;
  try {
    pool = new Pool({ connectionString: url, max: 2 });
  } catch {
    pool = null;
  }
  return pool;
}

export interface CentroidsResult {
  lat: number;
  lng: number;
}

/** Retorna o centroid (lat, lng) do imóvel por cod_imovel. */
export async function getImovelCentroid(codImovel: string): Promise<CentroidsResult | null> {
  const p = getPool();
  if (!p) return null;

  try {
    const result = await p.query(
      `SELECT ST_Y(ST_Centroid(ST_Transform(geom, 4326))) AS lat,
              ST_X(ST_Centroid(ST_Transform(geom, 4326))) AS lng
       FROM dw.dm_car
       WHERE cod_imovel = $1
       LIMIT 1`,
      [codImovel]
    );

    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return { lat: parseFloat(row.lat), lng: parseFloat(row.lng) };
  } catch (err) {
    console.error("[CAR] getImovelCentroid error:", err);
    return null;
  }
}
