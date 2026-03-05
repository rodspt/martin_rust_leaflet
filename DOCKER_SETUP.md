# Docker Setup - CAR Viewer

## Visão Geral

Este projeto utiliza Docker Compose para orquestrar dois serviços principais:

1. **Martin** - Servidor de Vector Tiles (Rust)
2. **Frontend** - Aplicação React com Leaflet

O banco de dados PostGIS já existe em seu host (localhost:5431) e será acessado pelos containers via `host.docker.internal`.

## Pré-requisitos

- Docker instalado (versão 20.10+)
- Docker Compose instalado (versão 2.0+)
- PostGIS rodando em localhost:5431 com credenciais: `postgres:postgres`
- Banco de dados `postgres` com tabela `dw.dm_car`

## Estrutura de Arquivos

```
car-viewer/
├── docker/
│   ├── Dockerfile.martin          # Build do Martin
│   └── martin-config.toml         # Configuração do Martin
├── docker-compose.yml              # Orquestração dos containers
├── client/                         # Frontend React
├── server/                         # Backend Node.js
└── DOCKER_SETUP.md                # Este arquivo
```

## Instalação e Execução

### 1. Verificar Conexão com PostGIS

Antes de iniciar os containers, verifique se o PostGIS está acessível:

```bash
# Testar conexão
psql -h localhost -p 5431 -U postgres -d postgres -c "SELECT version();"

# Verificar tabela dw.dm_car
psql -h localhost -p 5431 -U postgres -d postgres -c "SELECT COUNT(*) FROM dw.dm_car;"

# Verificar PostGIS
psql -h localhost -p 5431 -U postgres -d postgres -c "SELECT PostGIS_version();"
```

### 2. Build das Imagens Docker

```bash
# Build de todas as imagens
docker-compose build

# Ou build apenas do Martin
docker-compose build martin
```

### 3. Iniciar os Serviços

```bash
# Iniciar todos os serviços em background
docker-compose up -d

# Ou com logs no console
docker-compose up

# Iniciar apenas Martin
docker-compose up -d martin

# Iniciar apenas Frontend
docker-compose up -d frontend
```

### 4. Verificar Status

```bash
# Ver status de todos os containers
docker-compose ps

# Ver logs do Martin
docker-compose logs -f martin

# Ver logs do Frontend
docker-compose logs -f frontend

# Ver logs de um serviço específico
docker-compose logs martin
```

## Endpoints

Após iniciar os serviços, os seguintes endpoints estarão disponíveis:

| Serviço | URL | Descrição |
|---------|-----|-----------|
| **Martin** | http://localhost:3001 | Servidor de Vector Tiles |
| **Martin Catalog** | http://localhost:3001/catalog | Lista de fontes de dados |
| **Martin TileJSON** | http://localhost:3001/data/postgis_car/dm_car/tilejson.json | Metadados da camada |
| **Vector Tiles** | http://localhost:3001/data/postgis_car/dm_car/{z}/{x}/{y}.pbf | Tiles em formato MVT |
| **Frontend** | http://localhost:3000 | Aplicação React |
| **Vite Dev Server** | http://localhost:5173 | Servidor de desenvolvimento (hot reload) |

## Testando Martin

### 1. Verificar se Martin está rodando

```bash
curl http://localhost:3001/catalog
```

Resposta esperada:
```json
{
  "data": {
    "postgis_car": {
      "dm_car": {
        "type": "table",
        "schema": "dw",
        "table": "dm_car"
      }
    }
  }
}
```

### 2. Obter metadados da camada

```bash
curl http://localhost:3001/data/postgis_car/dm_car/tilejson.json | jq
```

### 3. Baixar um tile específico

```bash
# Zoom 10, tile x=512, y=512
curl -o tile.pbf "http://localhost:3001/data/postgis_car/dm_car/10/512/512.pbf"

# Verificar tamanho do arquivo
ls -lh tile.pbf
```

## Troubleshooting

### Erro: "Connection refused" ao conectar PostGIS

**Problema:** Martin não consegue conectar ao PostGIS em localhost:5431

**Solução:**
```bash
# Verificar se PostGIS está rodando
psql -h localhost -p 5431 -U postgres -c "SELECT 1;"

# Verificar logs do Martin
docker-compose logs martin

# Reiniciar Martin
docker-compose restart martin
```

### Erro: "Table not found"

**Problema:** Tabela `dw.dm_car` não existe ou não é acessível

**Solução:**
```bash
# Verificar se tabela existe
psql -h localhost -p 5431 -U postgres -d postgres -c "SELECT * FROM dw.dm_car LIMIT 1;"

# Verificar permissões
psql -h localhost -p 5431 -U postgres -d postgres -c "SELECT * FROM information_schema.tables WHERE table_schema='dw';"
```

### Erro: "host.docker.internal not found"

**Problema:** Em alguns sistemas Linux, `host.docker.internal` não é resolvido

**Solução:**
```bash
# Adicionar manualmente ao /etc/hosts (Linux)
echo "127.0.0.1 host.docker.internal" | sudo tee -a /etc/hosts

# Ou usar o IP real do host
# Editar docker-compose.yml e substituir:
# host.docker.internal → seu.ip.real
```

### Performance lenta

**Problema:** Tiles levam muito tempo para carregar

**Solução:**
```bash
# 1. Verificar se índice espacial existe
psql -h localhost -p 5431 -U postgres -d postgres -c \
  "SELECT indexname FROM pg_indexes WHERE tablename='dm_car' AND schemaname='dw';"

# 2. Se não existir, criar índice
psql -h localhost -p 5431 -U postgres -d postgres -c \
  "CREATE INDEX idx_dm_car_geom ON dw.dm_car USING GIST(geom);"

# 3. Aumentar pool de conexões em martin-config.toml
# pool_size = 30
# max_overflow = 15

# 4. Reiniciar Martin
docker-compose restart martin
```

## Parar os Serviços

```bash
# Parar todos os containers
docker-compose down

# Parar e remover volumes
docker-compose down -v

# Parar apenas um serviço
docker-compose stop martin
```

## Reconstruir Imagens

```bash
# Reconstruir sem cache
docker-compose build --no-cache

# Reconstruir e reiniciar
docker-compose up -d --build
```

## Variáveis de Ambiente

As seguintes variáveis de ambiente podem ser configuradas no `docker-compose.yml`:

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `DATABASE_URL` | `postgresql://postgres:postgres@host.docker.internal:5431/postgres` | String de conexão PostGIS |
| `RUST_LOG` | `martin=info,actix_web=info` | Nível de logging do Martin |
| `VITE_MARTIN_URL` | `http://localhost:3001` | URL do Martin para o frontend |
| `NODE_ENV` | `development` | Ambiente Node.js |

## Performance e Otimizações

### 1. Índices no PostGIS

Certifique-se de que a tabela tem índice espacial:

```bash
psql -h localhost -p 5431 -U postgres -d postgres << EOF
CREATE INDEX IF NOT EXISTS idx_dm_car_geom ON dw.dm_car USING GIST(geom);
CREATE INDEX IF NOT EXISTS idx_dm_car_cod_imovel ON dw.dm_car(cod_imovel);
ANALYZE dw.dm_car;
EOF
```

docker compose build frontend && docker compose up -d frontend
ou
pnpm dev

### 2. Aumentar Pool de Conexões

Edite `docker/martin-config.toml`:

```toml
[[data_sources]]
pool_size = 30        # Aumentar de 20
max_overflow = 15     # Aumentar de 10
```

### 3. Ajustar Buffer de Tiles

```toml
[[data_sources.tables]]
buffer = 128          # Aumentar de 64 para melhor qualidade
```

## Próximos Passos

1. Implementar componente Leaflet no frontend
2. Configurar estilização dinâmica de tiles
3. Adicionar controles de mapa (zoom, pan, layers)
4. Implementar indicador de loading
5. Testar performance com dados reais

## Referências

- [Martin Documentation](https://maplibre.org/martin/documentation/)
- [Docker Compose Reference](https://docs.docker.com/compose/compose-file/)
- [PostGIS Documentation](https://postgis.net/documentation/)
- [Leaflet Documentation](https://leafletjs.com/)
