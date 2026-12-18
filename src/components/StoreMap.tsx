import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';

const STORE_COORDS = { lat: 28.6538, lng: 77.1856 };
const STORE_ADDRESS = '6180, Block No. 1, Gali No. 3, Dev Nagar, Tank Road, Delhi, India';

function StorePinAndInfo() {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={STORE_COORDS}
        onClick={() => setInfoOpen(true)}
        title="Smridhi Fashions — Vibe & Fit Flagship"
      >
        <Pin background="#243B5A" borderColor="#171717" glyphColor="#FFFFFF" />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setInfoOpen(false)}>
          <div className="p-1 text-[#171717]">
            <p className="font-semibold text-sm">Smridhi Fashions (Vibe &amp; Fit)</p>
            <p className="text-xs text-neutral-600 mt-1">{STORE_ADDRESS}</p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${STORE_COORDS.lat},${STORE_COORDS.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#243B5A] underline mt-2"
            >
              Get Directions <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function StoreMap() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="w-full h-[360px] rounded-lg border border-neutral-200 bg-[#F4F4F4] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#243B5A] mb-3" />
        <p className="font-display font-semibold text-base text-[#171717]">
          Smridhi Fashions Studio — Tank Road, Delhi
        </p>
        <p className="text-sm text-neutral-600 mt-1 max-w-md">{STORE_ADDRESS}</p>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(STORE_ADDRESS)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors"
        >
          Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="w-full h-[380px] rounded-lg overflow-hidden border border-neutral-200">
      <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={STORE_COORDS}
          defaultZoom={15}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <StorePinAndInfo />
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
