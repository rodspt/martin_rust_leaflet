# Comentários Linha a Linha — CAR Viewer + Martin

Guia para quem está usando **Martin** pela primeira vez. Explica cada arquivo relevante da aplicação.

---

## 1. `docker/martin-config.yaml` — Configuração do Martin

```yaml
# =============================================================================
# Martin Vector Tile Server - Configuração YAML
# Martin é um servidor de tiles vetoriais (MVT) que lê PostGIS e serve tiles em tempo real
# Documentação: https://maplibre.org/martin/
# =============================================================================

# Endereço e porta em que o Martin escuta
# 0.0.0.0 = todas as interfaces (permite acesso de fora do container)
listen_addresses: "0.0.0.0:3001"

# Número de workers para processar requisições em paralelo
# Mais workers = mais requisições simultâneas, mas mais uso de memória
worker_processes: 4

# Cache em memória (MB) para tiles já gerados
# Tiles recentes ficam em RAM, reduzindo consultas ao banco
cache_size_mb: 512

# Configuração CORS — permite que o frontend em outro domínio/porta acesse os tiles
# Sem isso, o navegador bloqueia requisições cross-origin
cors:
  origin: ["*"]   # Aceita requisições de qualquer origem (em produção, restrinja)
  max_age: null   # Sem cache de preflight

# Configuração do PostgreSQL (Martin usa PostGIS para gerar tiles)
postgres:
  # String de conexão — usa variável de ambiente DATABASE_URL do docker-compose
  connection_string: "${DATABASE_URL}"

  # SRID padrão para geometrias
  # 4326 = WGS84 (lat/long), padrão usado por Leaflet e GPS
  default_srid: 4326

  # Pool de conexões com o banco (quantas conexões simultâneas manter)
  pool_size: 20

  # Desabilita auto-descoberta de funções
  # Martin tenta publicar funções SQL automaticamente; comentários não-JSON na tabela causam erro
  # __no_functions__ = não publicar nenhuma função
  auto_publish:
    functions:
      from_schemas: [__no_functions__]

  # Tabelas que serão servidas como tiles
  tables:
    # ID da fonte — usado na URL: /dm_car/{z}/{x}/{y}.pbf
    dm_car:
      schema: dw              # Schema do banco (ex: dw.dm_car)
      table: dm_car           # Nome da tabela
      geometry_column: geom   # Coluna com geometria PostGIS
      id_column: id           # Coluna de ID (usada como feature id no MVT)
      srid: 4326              # Sistema de coordenadas (WGS84)
      extent: 4096            # Tamanho do tile em unidades internas (padrão MVT)
      buffer: 64              # Pixels de buffer ao cortar geometrias (evita cortes visíveis)
      clip_geom: true         # Corta geometrias no limite do tile (reduz tamanho)
      properties:             # Colunas que vão como atributos no MVT (id, cod_imovel, num_area_i)
        id: int8
        cod_imovel: text
        num_area_i: float8
```

**Fluxo:** O Martin lê `dw.dm_car`, converte geometrias em tiles MVT e serve em `/dm_car/{z}/{x}/{y}.pbf`.

### Função `dm_car_filtrado` (filtro por cod_imovel no servidor)

```yaml
functions:
  dm_car_filtrado:
    schema: dw
    function: tile_dm_car_filtrado
```

- **URL:** `/dm_car_filtrado/{z}/{x}/{y}.pbf?cod_imovel=XXX`
- **Query param:** `cod_imovel` — filtra apenas o imóvel com esse código
- **Sem param:** retorna todos os imóveis (igual à tabela)
- **SQL:** Execute `docker/tile-dm-car-filtrado.sql` no banco antes de usar

---

## 2. `docker-compose.yml` — Orquestração dos serviços

```yaml
services:
  # ---------------------------------------------------------------------------
  # Martin Vector Tile Server
  # Servidor em Rust que lê PostGIS e serve tiles MVT em tempo real
  # Endpoints: /catalog (lista fontes), /dm_car/{z}/{x}/{y}.pbf (tiles)
  # ---------------------------------------------------------------------------
  martin:
    build:
      context: .
      dockerfile: docker/Dockerfile.martin
    container_name: car-viewer-martin
    environment:
      # String de conexão com o PostgreSQL (banco externo)
      # %40 = @ codificado em URL
      DATABASE_URL: "postgresql://postgres:RM%402024@89.116.186.223:5432/acre"
      RUST_LOG: "martin=info,actix_web=info"
    ports:
      - "3001:3001"   # Porta do host:porta do container
    volumes:
      # Monta o config YAML no container (ro = read-only)
      - ./docker/martin-config.yaml:/app/config.yaml:ro
    networks:
      - car-viewer-network
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/catalog"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s
    restart: unless-stopped
    extra_hosts:
      - "host.docker.internal:host-gateway"

  # ---------------------------------------------------------------------------
  # Frontend (React + Vite + Leaflet)
  # Consome os tiles do Martin via VITE_MARTIN_URL
  # ---------------------------------------------------------------------------
  frontend:
    build:
      context: .
      dockerfile: Dockerfile
      target: development
    container_name: car-viewer-frontend
    environment:
      VITE_API_URL: "http://localhost:3001"
      VITE_MARTIN_URL: "http://localhost:3001"   # Usado pelo MapViewer
      NODE_ENV: development
    ports:
      - "5173:5173"   # Vite dev server
      - "3000:3000"   # API (se houver)
    volumes:
      - ./client:/app/client
      - ./server:/app/server
      - ./shared:/app/shared
      - ./drizzle:/app/drizzle
      - node_modules:/app/node_modules
    depends_on:
      - martin
    networks:
      - car-viewer-network
    restart: unless-stopped

volumes:
  node_modules:
    driver: local

networks:
  car-viewer-network:
    driver: bridge
```

**Importante:** O frontend roda no navegador do usuário. Ele acessa o Martin em `http://localhost:3001` porque essa porta está exposta no host. Se o Martin estivesse em outro servidor, `VITE_MARTIN_URL` deveria apontar para a URL pública.

---

## 3. `client/src/components/MapViewer.tsx` — Mapa Leaflet + Vector Tiles

```tsx
// Imports
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.vectorgrid/dist/Leaflet.VectorGrid.bundled';

// Declaração de tipos para o plugin VectorGrid
// protobuf = método que carrega tiles no formato PBF (Protocol Buffers)
declare global {
  namespace L {
    namespace vectorGrid {
      function protobuf(url: string, options?: any): any;
    }
  }
}

// Corrige ícone padrão do Leaflet (evita 404 em marker-icon.png)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Props do componente
interface MapViewerProps {
  martinUrl?: string;   // Base URL do Martin (ex: http://localhost:3001)
  center?: [number, number];  // [lat, lng] inicial
  zoom?: number;
}

export const MapViewer: React.FC<MapViewerProps> = ({
  martinUrl = 'http://localhost:3001',
  center = [-9.5, -69.5],  // Acre
  zoom = 8,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);   // div onde o mapa será renderizado
  const map = useRef<L.Map | null>(null);              // instância do Leaflet
  const vectorTileLayer = useRef<any>(null);           // camada de vector tiles
  const tooltipRef = useRef<L.Tooltip | null>(null);    // tooltip global (hover)
  const [isLoading, setIsLoading] = useState(true);
  const [tileStats, setTileStats] = useState({ loaded: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;

    try {
      // ——— Criar mapa Leaflet ———
      map.current = L.map(mapContainer.current, {
        center: L.latLng(center[0], center[1]),
        zoom: zoom,
        renderer: L.canvas(),    // Canvas = melhor performance para muitos polígonos
        preferCanvas: true,
      });

      // ——— Camada base: OpenStreetMap (tiles raster PNG) ———
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        className: 'base-tiles',
      }).addTo(map.current);

      // ——— URL dos Vector Tiles no Martin ———
      // Formato: {base}/dm_car/{z}/{x}/{y}.pbf
      // Leaflet/VectorGrid substituem {z},{x},{y} pelo tile solicitado
      // Ex: zoom=10, x=512, y=384 → http://localhost:3001/dm_car/10/512/384.pbf
      const tileUrl = `${martinUrl}/dm_car/{z}/{x}/{y}.pbf`;

      // ——— Opções da camada VectorGrid ———
      const vectorTileOptions = {
        vectorTileLayerStyles: {
          // "dm_car" = nome da source-layer no MVT
          // DEVE coincidir com o ID da tabela no martin-config.yaml
          dm_car: {
            fill: true,
            fillColor: '#b91c1c',
            fillOpacity: 0.7,
            color: '#991b1b',
            weight: 1,
            opacity: 0.8,
            dashArray: '5, 5',
            lineCap: 'round',
            lineJoin: 'round',
            interactive: true,
            getFeatureId: (f: any) => f.properties.id,  // ID único para cada feature
          },
        },
        interactive: true,
        getFeatureId: (f: any) => f.properties?.id,
        // Chamado para cada feature (polígono) ao carregar o tile
        // Configura o popup que aparece no clique
        onEachFeature: (feature: any, layer: L.Layer) => {
          const props = feature.properties || {};  // id, cod_imovel, num_area_i do Martin
          const cod = props.cod_imovel ?? 'N/A';
          const area = props.num_area_i != null ? Number(props.num_area_i).toFixed(2) : 'N/A';
          const popupContent = `...`;
          if ('bindPopup' in layer) {
            (layer as any).bindPopup(popupContent);
          }
        },
      };

      // ——— Criar e adicionar camada de Vector Tiles ———
      const VectorGrid = (L as any).vectorGrid;
      vectorTileLayer.current = VectorGrid.protobuf(tileUrl, vectorTileOptions);

      // ——— Eventos de loading/erro ———
      vectorTileLayer.current.on('loading', () => setIsLoading(true));
      vectorTileLayer.current.on('load', () => setIsLoading(false));
      vectorTileLayer.current.on('error', (error: any) => {
        console.error('Erro ao carregar tiles:', error);
        setError('Erro ao carregar tiles do servidor');
        setIsLoading(false);
      });

      vectorTileLayer.current.addTo(map.current);

      // ——— Tooltip ao passar o mouse ———
      // VectorGrid não suporta bindTooltip em onEachFeature, então usamos eventos globais
      const tooltip = L.tooltip({ className: 'car-tooltip', direction: 'top' });
      tooltipRef.current = tooltip;

      vectorTileLayer.current.on('mouseover', (e: any) => {
        // e.layer.properties = atributos do feature vindos do Martin
        const props = e.layer?.properties || e.layer?.feature?.properties || {};
        const cod = props.cod_imovel ?? 'Sem código';
        tooltip.setContent(String(cod)).setLatLng(e.latlng);
        tooltip.openOn(map.current!);
      });

      vectorTileLayer.current.on('mouseout', () => {
        map.current?.closeTooltip(tooltip);
      });

      // ——— Legenda, escala, etc. ———
      // ...

      // Cleanup ao desmontar o componente
      return () => {
        tooltipRef.current?.dispose();
        if (map.current) {
          map.current.remove();
          map.current = null;
        }
      };
    } catch (err) {
      console.error('Erro ao inicializar mapa:', err);
      setError('Erro ao inicializar mapa');
      setIsLoading(false);
    }
  }, [martinUrl, center, zoom]);

  // Handlers de zoom e reset
  // ...

  return (
    <div className="relative w-full h-full bg-gray-100">
      <div ref={mapContainer} className="w-full h-full" style={{ minHeight: '100vh' }} />
      {isLoading && <div>Carregando tiles...</div>}
      {error && <div>{error}</div>}
      {/* Botões de zoom, legenda, etc. */}
    </div>
  );
};
```

**Resumo do fluxo:**
1. Leaflet cria o mapa e adiciona a camada base OSM.
2. VectorGrid.protobuf carrega tiles de `{martinUrl}/dm_car/{z}/{x}/{y}.pbf`.
3. Cada tile PBF contém features com `properties` (id, cod_imovel, num_area_i).
4. `onEachFeature` configura o popup no clique.
5. `mouseover`/`mouseout` mostram o tooltip com `cod_imovel`.

---

## 4. `client/src/pages/Home.tsx` — Página principal

```tsx
import { MapViewer } from "@/components/MapViewer";

/**
 * CAR Viewer - Visualização de Mapas com Vector Tiles
 * Renderiza geometrias da tabela dw.dm_car usando Martin (tiles MVT) e Leaflet
 */
export default function Home() {
  // URL do Martin — vem de VITE_MARTIN_URL (definida no docker-compose ou .env)
  const martinUrl = import.meta.env.VITE_MARTIN_URL || 'http://localhost:3001';

  return (
    <div className="w-full h-screen">
      <MapViewer
        martinUrl={martinUrl}
        center={[-9.5, -69.5]}   // Acre
        zoom={8}
      />
    </div>
  );
}
```

---

## 5. `docker/Dockerfile.martin` — Build do Martin

```dockerfile
# Martin requer Rust 1.88+ e edition2024
FROM rust:1.88 as builder

WORKDIR /build

# Martin build script usa npm para martin-ui — precisa de Node.js 20.19+
RUN apt-get update && apt-get install -y curl ca-certificates && \
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && \
    apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

# Clona e compila o Martin
RUN git clone https://github.com/maplibre/martin.git . && \
    cargo build --release

# Estágio de runtime (imagem final menor)
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    libfreetype6 \
    libssl3 \
    && rm -rf /var/lib/apt/lists/*

# Copia apenas o binário compilado
COPY --from=builder /build/target/release/martin /usr/local/bin/martin

WORKDIR /app
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3001/catalog || exit 1

# Martin lê o config montado via volume no docker-compose
CMD ["martin", "--config", "/app/config.yaml"]
```

---

## Fluxo geral (Martin + Leaflet)

```
┌─────────────────┐     HTTP GET /dm_car/10/512/384.pbf     ┌─────────────────┐
│   Navegador     │ ──────────────────────────────────────►│     Martin      │
│  (Leaflet +     │                                         │  (Rust/Actix)   │
│   VectorGrid)   │ ◄────────────────────────────────────── │                 │
└─────────────────┘     Resposta: tile PBF (binário)        └────────┬────────┘
                                                                     │
                                                                     │ SQL
                                                                     ▼
                                                            ┌─────────────────┐
                                                            │   PostgreSQL    │
                                                            │   (PostGIS)     │
                                                            │   dw.dm_car     │
                                                            └─────────────────┘
```

1. O usuário move/amplia o mapa.
2. Leaflet calcula quais tiles são necessários (z, x, y).
3. VectorGrid faz GET para `{martinUrl}/dm_car/{z}/{x}/{y}.pbf`.
4. O Martin consulta o PostGIS, gera o tile MVT e retorna.
5. VectorGrid renderiza os polígonos no mapa.
6. Hover → tooltip com `cod_imovel`; clique → popup com detalhes.

---

## Dicas para quem está começando com Martin

- **source-layer:** O nome da camada no MVT (ex: `dm_car`) deve ser igual ao ID da tabela no `martin-config.yaml`.
- **properties:** Só colunas listadas em `properties` aparecem em `feature.properties` no frontend.
- **Comentário da tabela:** Se usar `auto_publish`, o comentário da tabela no banco deve ser JSON válido (veja `docker/fix-martin-table-comment.sql`).
- **CORS:** Em produção, restrinja `cors.origin` em vez de usar `["*"]`.
- **Catalog:** Acesse `http://localhost:3001/catalog` para ver as fontes disponíveis e metadados.
