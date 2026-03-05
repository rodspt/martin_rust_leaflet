-- Inicialização do banco de dados PostgreSQL com PostGIS para CAR Viewer
-- Este script é executado automaticamente quando o container PostGIS é iniciado

-- Criar extensão PostGIS se não existir
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_topology;

-- Criar schema dw se não existir
CREATE SCHEMA IF NOT EXISTS dw;

-- Criar tabela dm_car com estrutura otimizada para Vector Tiles
CREATE TABLE IF NOT EXISTS dw.dm_car (
    id BIGSERIAL PRIMARY KEY,
    cod_imovel VARCHAR(255) UNIQUE NOT NULL,
    nome_imovel VARCHAR(500),
    sicar_status_id INTEGER,
    sicar_tipo_imovel_id INTEGER,
    sicar_condicao_id INTEGER,
    dat_criacao DATE,
    municipio_id INTEGER,
    area_ha NUMERIC(12, 3),
    arr_cpf TEXT[],
    arr_nome TEXT[],
    geojson JSONB,
    geom GEOMETRY(MultiPolygon, 4674) NOT NULL,
    dt_inclusao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    car_perimetral_id BIGINT,
    sipra_beneficiario_id BIGINT,
    arr_sipra_beneficiario TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Criar índice espacial para otimizar queries
CREATE INDEX IF NOT EXISTS idx_dm_car_geom ON dw.dm_car USING GIST(geom);

-- Criar índices adicionais para melhor performance
CREATE INDEX IF NOT EXISTS idx_dm_car_cod_imovel ON dw.dm_car(cod_imovel);
CREATE INDEX IF NOT EXISTS idx_dm_car_municipio_id ON dw.dm_car(municipio_id);
CREATE INDEX IF NOT EXISTS idx_dm_car_area_ha ON dw.dm_car(area_ha);

-- Criar função para simplificação de geometrias por zoom level
CREATE OR REPLACE FUNCTION dw.dm_car_mvt(z INT, x INT, y INT)
RETURNS BYTEA AS $$
DECLARE
  bbox GEOMETRY;
  simplification_tolerance FLOAT;
BEGIN
  -- Calcular bounding box do tile
  bbox := ST_TileEnvelope(z, x, y, ST_MakeEnvelope(-180, -85.051129, 180, 85.051129, 4326));
  
  -- Definir tolerância de simplificação baseado no zoom
  simplification_tolerance := CASE 
    WHEN z < 10 THEN 0.01   -- Zoom distante: simplificar mais
    WHEN z < 15 THEN 0.001  -- Zoom médio
    ELSE 0.0001              -- Zoom próximo: manter detalhes
  END;
  
  -- Retornar MVT com geometrias simplificadas
  RETURN ST_AsMVT(q, 'dm_car', 4096, 'geom_tile')
  FROM (
    SELECT 
      id,
      cod_imovel,
      nome_imovel,
      area_ha,
      municipio_id,
      ST_AsMVTGeom(
        ST_SimplifyPreserveTopology(
          ST_Transform(geom, 3857),
          simplification_tolerance
        ),
        ST_Transform(bbox, 3857),
        4096,
        64,
        true
      ) AS geom_tile
    FROM dw.dm_car
    WHERE ST_Intersects(ST_Transform(geom, 3857), ST_Transform(bbox, 3857))
    LIMIT 10000
  ) q
  WHERE geom_tile IS NOT NULL;
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE;

-- Criar função para análise de dados
CREATE OR REPLACE FUNCTION dw.get_car_statistics()
RETURNS TABLE(
  total_imoveis BIGINT,
  total_area_ha NUMERIC,
  media_area_ha NUMERIC,
  min_area_ha NUMERIC,
  max_area_ha NUMERIC,
  total_municipios INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT,
    SUM(area_ha),
    AVG(area_ha),
    MIN(area_ha),
    MAX(area_ha),
    COUNT(DISTINCT municipio_id)::INTEGER
  FROM dw.dm_car;
END;
$$ LANGUAGE plpgsql;

-- Comentários para documentação
COMMENT ON TABLE dw.dm_car IS 'Tabela de Cadastro Ambiental Rural (CAR) com geometrias de imóveis';
COMMENT ON COLUMN dw.dm_car.geom IS 'Geometria do imóvel em EPSG:4674 (SIRGAS 2000)';
COMMENT ON COLUMN dw.dm_car.area_ha IS 'Área do imóvel em hectares';
COMMENT ON FUNCTION dw.dm_car_mvt(INT, INT, INT) IS 'Função para gerar tiles MVT com simplificação por zoom level';

-- Análise de espaço (opcional)
ANALYZE dw.dm_car;

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE 'Database initialized successfully for CAR Viewer';
  RAISE NOTICE 'Table dw.dm_car created with spatial index';
  RAISE NOTICE 'PostGIS extensions loaded';
END $$;
