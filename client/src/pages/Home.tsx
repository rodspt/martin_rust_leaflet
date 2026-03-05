// =============================================================================
// Home.tsx — Página principal: mapa de Vector Tiles (CAR / Acre)
// =============================================================================

import { useState } from "react";
import { MapViewer } from "@/components/MapViewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, RefreshCcw } from "lucide-react";

const CENTRO_ACRE: [number, number] = [-9.5, -69.5];

/**
 * CAR Viewer - Visualização de Mapas com Vector Tiles
 * Renderiza geometrias da tabela dw.dm_car usando Martin (tiles MVT) e Leaflet
 */
export default function Home() {
  const martinUrl = import.meta.env.VITE_MARTIN_URL || 'http://localhost:3001';
  const [codImovelInput, setCodImovelInput] = useState("");
  const [codImovelFilter, setCodImovelFilter] = useState<string | undefined>();
  const [mapCenter, setMapCenter] = useState<[number, number]>(CENTRO_ACRE);
  const [mapZoom, setMapZoom] = useState(8);

  const handleFiltrar = async (e: React.FormEvent) => {
    e.preventDefault();
    const valor = codImovelInput.trim();
    if (!valor) {
      setCodImovelFilter(undefined);
      setMapCenter(CENTRO_ACRE);
      setMapZoom(8);
      return;
    }
    setCodImovelFilter(valor);
    // Busca centroid para centralizar o mapa no imóvel
    try {
      const res = await fetch(`/api/car/centroid?cod_imovel=${encodeURIComponent(valor)}`);
      if (res.ok) {
        const { lat, lng } = await res.json();
        setMapCenter([lat, lng]);
        setMapZoom(11); // Zoom para visualizar o imóvel com contexto ao redor
      }
    } catch {
      // Mantém centro padrão se a API falhar
    }
  };
  const handleLimpar = (e: React.FormEvent) => {
    e.preventDefault();
    setCodImovelFilter(undefined);
    setCodImovelInput("");
    setMapCenter(CENTRO_ACRE);
    setMapZoom(8);
  };

  return (
    <div className="w-full h-screen flex flex-col">
      <form
        onSubmit={handleFiltrar}
        className="flex items-center gap-2 p-4 bg-white border-b border-gray-200 shadow-sm"
      >
        <label htmlFor="cod_imovel" className="text-sm font-medium text-gray-700 whitespace-nowrap">
          Código do Imóvel
        </label>
        <Input
          id="cod_imovel"
          type="text"
          placeholder="Ex: AC-1200302-0BEFFB23342D44EF86CA461CA4A01C20"
          value={codImovelInput}
          onChange={(e) => setCodImovelInput(e.target.value)}
          className="max-w-md"
        />
        <Button type="submit">
          <Search className="w-4 h-4" />
          Filtrar
        </Button>
        <Button type="button" onClick={handleLimpar}>
          <RefreshCcw className="w-4 h-4" />
          Limpar
        </Button>
      </form>
      <div className="flex-1 min-h-0">
        <MapViewer
          martinUrl={martinUrl}
          center={mapCenter}
          zoom={mapZoom}
          codImovelFilter={codImovelFilter}
        />
      </div>
    </div>
  );
}
