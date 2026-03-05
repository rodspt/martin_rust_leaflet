# Quick Start - CAR Viewer com Docker

## Pré-requisitos

- Docker e Docker Compose instalados
- PostGIS rodando em `localhost:5431` (postgres:postgres)
- Tabela `dw.dm_car` existente no banco de dados

## Iniciar Rápido

### 1. Clonar/Acessar o Projeto

```bash
cd /home/ubuntu/car-viewer
```

### 2. Build das Imagens

```bash
docker-compose build
```

### 3. Iniciar os Serviços

```bash
docker-compose up -d
```

### 4. Acessar a Aplicação

- **Frontend**: http://localhost:3000
- **Martin (Vector Tiles)**: http://localhost:3001
- **Vite Dev Server**: http://localhost:5173

### 5. Verificar Status

```bash
docker-compose ps
```

## Comandos Úteis

```bash
# Ver logs em tempo real
docker-compose logs -f

# Ver logs de um serviço específico
docker-compose logs -f martin
docker-compose logs -f frontend

# Parar serviços
docker-compose stop

# Reiniciar serviços
docker-compose restart

# Parar e remover containers
docker-compose down

# Reconstruir imagens
docker-compose up -d --build
```

## Testando Martin

```bash
# Verificar se Martin está respondendo
curl http://localhost:3001/catalog

# Baixar um tile
curl -o tile.pbf "http://localhost:3001/data/postgis_car/dm_car/10/512/512.pbf"
```

## Troubleshooting

### Martin não consegue conectar ao PostGIS

```bash
# Verificar se PostGIS está rodando
psql -h localhost -p 5431 -U postgres -c "SELECT 1;"

# Ver logs do Martin
docker-compose logs martin

# Reiniciar Martin
docker-compose restart martin
```

### Frontend não carrega

```bash
# Verificar logs do frontend
docker-compose logs frontend

# Verificar se porta 3000 está disponível
lsof -i :3000
```

## Próximas Etapas

1. Implementar componente Leaflet no frontend
2. Configurar estilização de tiles
3. Adicionar controles de mapa
4. Testar com dados reais

Para mais detalhes, veja [DOCKER_SETUP.md](./DOCKER_SETUP.md) e [MARTIN_SETUP.md](./MARTIN_SETUP.md)
