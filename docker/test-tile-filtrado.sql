-- =============================================================================
-- test-tile-filtrado.sql — Testa a função e diagnostica o imóvel
-- Execute: psql -h HOST -U postgres -d acre -f docker/test-tile-filtrado.sql
-- =============================================================================

-- 1. O imóvel existe na tabela?
SELECT id, cod_imovel, num_area_i,
       ST_X(ST_Centroid(geom)) AS lon,
       ST_Y(ST_Centroid(geom)) AS lat
FROM dw.dm_car
WHERE cod_imovel = 'AC-1200302-0BEFFB23342D44EF86CA461CA4A01C20';

-- 2. Tile COM filtro (14/4953/8608 — zoom onde o erro ocorre)
SELECT length(dw.tile_dm_car_filtrado(14, 4953, 8608, '{"cod_imovel": "AC-1200302-0BEFFB23342D44EF86CA461CA4A01C20"}'::json)) AS tile_com_filtro_bytes;

-- 3. Tile SEM filtro (mesmo tile)
SELECT length(dw.tile_dm_car_filtrado(14, 4953, 8608, '{}'::json)) AS tile_sem_filtro_bytes;

-- 4. Quantos imóveis no total?
SELECT COUNT(*) AS total_imoveis FROM dw.dm_car;
