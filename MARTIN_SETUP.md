# Martin Vector Tile Server - Setup Guide

## O que é Martin?

Martin é um servidor de tiles vetoriais extremamente rápido e leve, escrito em Rust. Ele gera tiles vetoriais (MVT - Mapbox Vector Tiles) on-the-fly diretamente do PostGIS, permitindo servir milhões de geometrias com alta performance.

## Instalação do Martin

### 1. Baixar Martin

```bash
# Para Linux x86_64
wget https://github.com/maplibre/martin/releases/download/v0.13.0/martin-v0.13.0-x86_64-unknown-linux-gnu.tar.gz
tar -xzf martin-v0.13.0-x86_64-unknown-linux-gnu.tar.gz
chmod +x martin

# Ou usar Cargo (se Rust estiver instalado)
cargo install martin
```

### 2. Criar arquivo de configuração (config.toml)

Crie um arquivo `martin-config.toml` na raiz do projeto com o seguinte conteúdo:

```toml
# Martin Configuration for CAR Viewer

[server]
# Porta em que o Martin vai rodar
port = 3001
# Bind para localhost
bind = "127.0.0.1"

# Configuração de cache
[cache]
# Cache em memória (em MB)
max_size = 512

# Configuração de conexão com PostGIS
[[data_sources]]
# Nome da fonte de dados
name = "postgis_car"
# Tipo de conexão
type = "postgis"
# String de conexão com PostGIS
connection_string = "postgresql://postgres:postgres@localhost:5431/postgres"

# Tabelas que serão servidas como tiles
[[data_sources.tables]]
# Nome da tabela
name = "dm_car"
# Schema da tabela
schema = "dw"
# Coluna de geometria
geometry_column = "geom"
# ID único para cada feature (opcional, mas recomendado)
id_column = "id"
# Buffer ao redor do tile (em pixels)
buffer = 64
# Clip geometries to tile boundaries
clip_geometry = true
# Quantize coordinates (para reduzir tamanho)
quantize_coordinates = true

[tiles]
# Formato de tile (mvt = Mapbox Vector Tiles)
format = "mvt"
# Compressão (gzip, brotli, ou nenhuma)
compression = "gzip"
```

## Executar Martin

```bash
# Com arquivo de configuração
./martin --config martin-config.toml

# Ou com variáveis de ambiente
DATABASE_URL="postgresql://postgres:postgres@localhost:5431/postgres" ./martin
```

Martin estará disponível em `http://localhost:3001`

## Endpoints do Martin

Após iniciar o Martin, os seguintes endpoints estarão disponíveis:

### 1. Descoberta de Fontes
```
GET http://localhost:3001/catalog
```

Retorna todas as fontes de dados disponíveis.

### 2. Tiles Vetoriais
```
GET http://localhost:3001/data/postgis_car/dm_car/{z}/{x}/{y}.pbf
```

Onde:
- `postgis_car` = nome da fonte de dados
- `dm_car` = nome da tabela
- `{z}/{x}/{y}` = zoom level, tile column, tile row (padrão Web Mercator)

### 3. Metadados da Camada
```
GET http://localhost:3001/data/postgis_car/dm_car/tilejson.json
```

Retorna metadados no formato TileJSON.

## Otimizações para Performance

### 1. Índices Espaciais no PostGIS

Certifique-se de que a tabela `dw.dm_car` tem índice espacial:

```sql
-- Verificar se existe índice
SELECT indexname FROM pg_indexes WHERE tablename = 'dm_car' AND schemaname = 'dw';

-- Criar índice se não existir
CREATE INDEX idx_dm_car_geom ON dw.dm_car USING GIST(geom);
```

### 2. Simplificação de Geometrias por Zoom

Para melhor performance, crie uma função PostGIS que simplifica geometrias baseado no zoom level:

```sql
-- Função para simplificar geometrias por zoom level
CREATE OR REPLACE FUNCTION dw.dm_car_mvt(z INT, x INT, y INT)
RETURNS BYTEA AS $$
DECLARE
  bbox GEOMETRY;
  simplification_tolerance FLOAT;
BEGIN
  -- Calcular bounding box do tile
  bbox := ST_TileEnvelope(z, x, y);
  
  -- Definir tolerância de simplificação baseado no zoom
  simplification_tolerance := CASE 
    WHEN z < 10 THEN 0.01  -- Zoom distante: simplificar mais
    WHEN z < 15 THEN 0.001 -- Zoom médio
    ELSE 0.0001             -- Zoom próximo: manter detalhes
  END;
  
  -- Retornar MVT com geometrias simplificadas
  RETURN ST_AsMVT(q, 'dm_car', 4096, 'geom_simplified')
  FROM (
    SELECT 
      id,
      cod_imovel,
      nom_imovel,
      num_area_i,
      ST_SimplifyPreserveTopology(
        ST_Intersection(geom, bbox),
        simplification_tolerance
      ) AS geom_simplified
    FROM dw.dm_car
    WHERE ST_Intersects(geom, bbox)
  ) q;
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE;
```

### 3. Configurar Connection Pool

Adicione ao `martin-config.toml`:

```toml
[[data_sources]]
name = "postgis_car"
type = "postgis"
connection_string = "postgresql://postgres:postgres@localhost:5431/postgres"
# Pool de conexões
pool_size = 20
max_overflow = 10
```

## Testando o Martin

### 1. Verificar se está rodando
```bash
curl http://localhost:3001/catalog
```

### 2. Testar um tile específico
```bash
curl -o tile.pbf "http://localhost:3001/data/postgis_car/dm_car/10/512/512.pbf"
```

### 3. Ver metadados
```bash
curl http://localhost:3001/data/postgis_car/dm_car/tilejson.json | jq
```

## Troubleshooting

### Erro: "Connection refused"
- Verificar se PostGIS está rodando em localhost:5431
- Verificar credenciais (postgres:postgres)
- Verificar se banco de dados "postgres" existe

### Erro: "Table not found"
- Verificar se tabela `dw.dm_car` existe
- Executar: `SELECT * FROM dw.dm_car LIMIT 1;` no psql

### Performance lenta
- Verificar se índice espacial existe: `CREATE INDEX idx_dm_car_geom ON dw.dm_car USING GIST(geom);`
- Aumentar `pool_size` na configuração
- Implementar simplificação de geometrias por zoom

## Próximos Passos

Após configurar Martin, o frontend Leaflet se conectará ao endpoint:
```
http://localhost:3001/data/postgis_car/dm_car/{z}/{x}/{y}.pbf
```

Isso permitirá renderizar milhões de geometrias com alta performance usando Leaflet.VectorGrid.
