-- =============================================================================
-- tile-dm-car-filtrado.sql — Função MVT com filtro por cod_imovel (Martin)
-- Execute: psql -h HOST -U USER -d DB -f docker/tile-dm-car-filtrado.sql
-- URL: /dm_car_filtrado/{z}/{x}/{y}.pbf?cod_imovel=AC-1200302-...
-- =============================================================================

CREATE OR REPLACE FUNCTION dw.tile_dm_car_filtrado(
  z INT,
  x INT,
  y INT,
  query JSON DEFAULT '{}'
)
RETURNS BYTEA AS $$
DECLARE
  cod_filter TEXT;
  mvt_result BYTEA;
BEGIN
  cod_filter := NULLIF(TRIM((query::jsonb)->>'cod_imovel'), '');

  -- Busca somente por cod_imovel (Martin envia z,x,y na URL, mas não usamos na filtragem)
  SELECT ST_AsMVT(q, 'dm_car', 4096, 'geom') INTO mvt_result
  FROM (
    SELECT
      dm.id,
      dm.cod_imovel,
      COALESCE(dm.num_area_i, 0)::FLOAT8 AS num_area_i,
      ST_AsMVTGeom(
        ST_Transform(dm.geom, 3857),
        ST_TileEnvelope(z, x, y),
        4096,
        64,
        true
      ) AS geom
    FROM dw.dm_car dm
    WHERE dm.cod_imovel = cod_filter
  ) q
  WHERE geom IS NOT NULL;

  RETURN COALESCE(mvt_result, ''::bytea);
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'tile_dm_car_filtrado erro: %', SQLERRM;
    RETURN ''::bytea;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION dw.tile_dm_car_filtrado(INT, INT, INT, JSON) IS
  'Gera tiles MVT filtrados por cod_imovel. Query param: cod_imovel obrigatório.';
