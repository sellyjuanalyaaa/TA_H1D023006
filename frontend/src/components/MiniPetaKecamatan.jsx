import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';

function FitToFeature({ feature }) {
  const map = useMap();

  useEffect(() => {
    if (!feature) return;
    try {
      const bounds = L.geoJSON(feature).getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [22, 22], maxZoom: 13 });
      }
    } catch {
      // ignore invalid bounds
    }
  }, [feature, map]);

  return null;
}

export default function MiniPetaKecamatan({ geoData, namaKecamatan }) {
  const feature = useMemo(() => {
    if (!geoData || !namaKecamatan) return null;
    const target = namaKecamatan.replace(/\s+/g, '').toLowerCase();
    return (
      geoData.features.find(
        (f) =>
          (f.properties?.nama_kecamatan || '')
            .replace(/\s+/g, '')
            .toLowerCase() === target
      ) || null
    );
  }, [geoData, namaKecamatan]);

  if (!feature) {
    return (
      <div className="h-[260px] rounded-2xl border-2 border-[#C8B682] bg-[#046161]/10 flex flex-col items-center justify-center text-xs font-semibold text-[#046161] gap-2">
        <MapPin className="w-5 h-5" />
        <span>Memuat potongan peta {namaKecamatan}...</span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-[#C8B682] bg-batik-teal p-2 shadow-sm">
      <div className="relative z-0 isolate rounded-xl overflow-hidden border border-white/25">
        <MapContainer
          center={[-7.4, 108.98]}
          zoom={11}
          zoomControl={false}
          scrollWheelZoom={false}
          attributionControl={false}
          style={{ height: '240px', width: '100%' }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <GeoJSON
            key={namaKecamatan}
            data={feature}
            style={{
              fillColor: '#046161',
              fillOpacity: 0.35,
              color: '#046161',
              weight: 2.5,
            }}
          />
          <FitToFeature feature={feature} />
        </MapContainer>
      </div>
      <div className="pt-1.5 pb-0.5 text-center text-[11px] font-semibold text-[#E5D7AE]">
        Potongan Peta Wilayah Kec. {namaKecamatan}
      </div>
    </div>
  );
}
