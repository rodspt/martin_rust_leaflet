// =============================================================================
// MapViewer.tsx — Mapa Leaflet + Vector Tiles (Martin)
// Exibe camada base OSM + camada vetorial dm_car com tooltip e popup
// =============================================================================

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.vectorgrid/dist/Leaflet.VectorGrid.bundled';

// Declaração de tipos para o plugin VectorGrid (protobuf = tiles PBF)
declare global {
  namespace L {
    namespace vectorGrid {
      function protobuf(url: string, options?: any): any;
    }
  }
}
import { Loader2, ZoomIn, ZoomOut, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Corrige ícone padrão do Leaflet (evita 404 em marker-icon.png em muitos setups)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface MapViewerProps {
  martinUrl?: string;
  center?: [number, number];
  zoom?: number;
  /** Se informado, exibe apenas o imóvel com este cod_imovel */
  codImovelFilter?: string;
}

export const MapViewer: React.FC<MapViewerProps> = ({
  martinUrl = 'http://localhost:3001',
  center = [-9.5, -69.5], // Acre
  zoom = 8,
  codImovelFilter,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const vectorTileLayer = useRef<any>(null);
  const tooltipRef = useRef<L.Tooltip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadStartRef = useRef<number | null>(null);
  const [loadTimeMs, setLoadTimeMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;

    try {
      // ——— Criar mapa Leaflet ———
      map.current = L.map(mapContainer.current, {
        center: L.latLng(center[0], center[1]),
        zoom: zoom,
        renderer: L.canvas(),
        preferCanvas: true,
      });

      // ——— Camada base: OpenStreetMap (tiles raster PNG) ———
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        className: 'base-tiles',
      }).addTo(map.current);

      // ——— URL dos Vector Tiles no Martin ———
      // Com filtro: função dm_car_filtrado com query param (filtro no servidor)
      // Sem filtro: tabela dm_car (todos os imóveis)
      const tileUrl = codImovelFilter
        ? `${martinUrl}/dm_car_filtrado/{z}/{x}/{y}.pbf?cod_imovel=${encodeURIComponent(codImovelFilter)}`
        : `${martinUrl}/dm_car/{z}/{x}/{y}.pbf`;

      // ——— Opções da camada VectorGrid (plugin que renderiza tiles PBF) ———
      const baseStyle = {
        fill: true,
        fillColor: '#b91c1c',
        fillOpacity: 0.7,
        color: '#991b1b',
        weight: 1,
        opacity: 0.8,
        dashArray: '5, 5',
        lineCap: 'round' as const,
        lineJoin: 'round' as const,
        interactive: true,
        getFeatureId: (f: any) => f.properties.id,
      };

      const vectorTileOptions = {
        vectorTileLayerStyles: {
          // "dm_car" = nome da source-layer no MVT (igual na função e na tabela)
          // Filtro no servidor: não precisa de estilo condicional no cliente
          dm_car: baseStyle,
        },
        interactive: true,
        getFeatureId: (f: any) => f.properties?.id,
        // Chamado para cada feature (polígono) ao carregar o tile - configura popup no clique
        onEachFeature: (feature: any, layer: L.Layer) => {
          const props = feature.properties || {};
          const cod = props.cod_imovel ?? 'N/A';
          const area = props.num_area_i != null ? Number(props.num_area_i).toFixed(2) : 'N/A';
          const popupContent = `
            <div class="popup-content">
              <p class="text-xs font-bold text-gray-800">Código: ${cod}</p>
              <p class="text-xs text-gray-600">Área: ${area} ha</p>
              <p class="text-xs text-gray-500">ID: ${props.id ?? 'N/A'}</p>
            </div>
          `;
          if ('bindPopup' in layer) {
            (layer as any).bindPopup(popupContent);
          }
        },
      };

      // ——— Criar e adicionar camada de Vector Tiles ———
      const VectorGrid = (L as any).vectorGrid;
      vectorTileLayer.current = VectorGrid.protobuf(tileUrl, {
        ...vectorTileOptions,
        // Limites de zoom: evita requisições em níveis muito baixos ou altos
        minZoom: 4,
        maxNativeZoom: 16,
        maxZoom: 18,
        // Cache do navegador para tiles (reduz requisições repetidas)
        fetchOptions: { cache: 'default' },
      });

      // ——— Eventos de loading/erro (debounce para evitar flash em pans rápidos) ———
      vectorTileLayer.current.on('loading', () => {
        loadStartRef.current = performance.now();
        loadingTimeoutRef.current = setTimeout(() => setIsLoading(true), 150);
      });

      vectorTileLayer.current.on('load', () => {
        if (loadingTimeoutRef.current) {
          clearTimeout(loadingTimeoutRef.current);
          loadingTimeoutRef.current = null;
        }
        if (loadStartRef.current != null) {
          const elapsed = Math.round(performance.now() - loadStartRef.current);
          setLoadTimeMs(elapsed);
          loadStartRef.current = null;
        }
        setIsLoading(false);
      });

      vectorTileLayer.current.on('error', (err: any) => {
        if (loadingTimeoutRef.current) {
          clearTimeout(loadingTimeoutRef.current);
          loadingTimeoutRef.current = null;
        }
        console.error('Erro ao carregar tiles:', err);
        setError('Erro ao carregar tiles do servidor');
        setIsLoading(false);
      });

      vectorTileLayer.current.addTo(map.current);

      // ——— Tooltip ao passar o mouse (VectorGrid não suporta bindTooltip em onEachFeature) ———
      const tooltip = L.tooltip({ className: 'car-tooltip', direction: 'top' });
      tooltipRef.current = tooltip;

      vectorTileLayer.current.on('mouseover', (e: any) => {
        // e.layer.properties = atributos do feature vindos do Martin (id, cod_imovel, num_area_i)
        const props = e.layer?.properties || e.layer?.feature?.properties || {};
        const cod = props.cod_imovel ?? 'Sem código';
        tooltip.setContent(String(cod)).setLatLng(e.latlng);
        tooltip.openOn(map.current!);
      });

      vectorTileLayer.current.on('mouseout', () => {
        map.current?.closeTooltip(tooltip);
      });

      // ——— Legenda (canto inferior direito) ———
      const legend = (L.control as any)({ position: 'bottomright' });
      legend.onAdd = () => {
        const div = L.DomUtil.create('div', 'info legend');
        div.innerHTML = `
          <div class="bg-white p-3 rounded shadow-lg text-xs">
            <h4 class="font-bold mb-2">Legenda</h4>
            <div class="flex items-center mb-2">
              <div class="w-4 h-4 bg-red-600 opacity-70 border border-red-800 mr-2"></div>
              <span>Imóvel Rural</span>
            </div>
            <p class="text-gray-600 text-xs mt-2">Clique para mais detalhes</p>
          </div>
        `;
        return div;
      };
      legend.addTo(map.current);

      // ——— Escala (canto inferior esquerdo), se o controle existir ———
      if ((L.control as any).scale) {
        (L.control as any).scale({ position: 'bottomleft' }).addTo(map.current);
      }

      setIsLoading(false);
    } catch (err) {
      console.error('Erro ao inicializar mapa:', err);
      setError('Erro ao inicializar mapa');
      setIsLoading(false);
    }

    return () => {
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
      }
      if (tooltipRef.current && map.current) {
        map.current.closeTooltip(tooltipRef.current);
      }
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [martinUrl, center, zoom, codImovelFilter]);

  const handleZoomIn = () => {
    if (map.current) {
      map.current.zoomIn();
    }
  };

  const handleZoomOut = () => {
    if (map.current) {
      map.current.zoomOut();
    }
  };

  const handleResetView = () => {
    if (map.current) {
      map.current.setView(L.latLng(center[0], center[1]), zoom);
    }
  };

  return (
    <div className="relative w-full h-full bg-gray-100">
      <div
        ref={mapContainer}
        className="w-full h-full"
        style={{ minHeight: '100vh' }}
      />

      {isLoading && (
        <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-4 flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-sm font-medium text-gray-700">Carregando tiles...</span>
        </div>
      )}

      {error && (
        <div className="absolute top-4 left-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg shadow-lg">
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="absolute top-4 right-4 flex flex-col gap-2 z-10">
        <Button
          size="icon"
          variant="default"
          onClick={handleZoomIn}
          title="Aumentar zoom"
          className="bg-white text-gray-700 hover:bg-gray-100 border border-gray-300"
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button
          size="icon"
          variant="default"
          onClick={handleZoomOut}
          title="Diminuir zoom"
          className="bg-white text-gray-700 hover:bg-gray-100 border border-gray-300"
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button
          size="icon"
          variant="default"
          onClick={handleResetView}
          title="Resetar visualização"
          className="bg-white text-gray-700 hover:bg-gray-100 border border-gray-300"
        >
          <Layers className="w-4 h-4" />
        </Button>
      </div>

      <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-lg p-4 text-xs text-gray-600 max-w-xs">
        <h3 className="font-bold mb-2 text-gray-800">Informações do Mapa</h3>
        <p>
          <strong>Zoom:</strong> {map.current?.getZoom() ?? zoom}
        </p>
        <p>
          <strong>Servidor:</strong> {martinUrl}
        </p>
        {loadTimeMs != null && (
          <p>
            <strong>Último carregamento:</strong> {loadTimeMs} ms
          </p>
        )}
        <p className="mt-2 text-gray-500">
          Dica: Clique em um polígono para ver detalhes do imóvel
        </p>
      </div>

      <style>{`
        .leaflet-container {
          font-family: inherit;
        }

        .popup-content {
          font-family: inherit;
        }

        .popup-content h3 {
          margin: 0 0 8px 0;
          color: #333;
        }

        .popup-content p {
          margin: 4px 0;
          color: #666;
        }

        .info {
          padding: 6px 8px;
          font-size: 14px;
          background: white;
          background: rgba(255, 255, 255, 0.8);
          box-shadow: 0 0 15px rgba(0, 0, 0, 0.2);
          border-radius: 5px;
        }

        .legend {
          line-height: 18px;
          color: #555;
        }

        .legend i {
          width: 18px;
          height: 18px;
          float: left;
          margin-right: 8px;
          opacity: 0.7;
        }

        .base-tiles {
          filter: brightness(0.95);
        }

        .car-tooltip {
          font-weight: 600;
          font-size: 12px;
          padding: 6px 10px;
          background: rgba(30, 30, 30, 0.9);
          color: #fff;
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
};

export default MapViewer;
