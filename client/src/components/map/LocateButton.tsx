import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

export const LocateButton = () => {
  const map = useMap();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) L.DomEvent.disableClickPropagation(ref.current);
  }, []);

  return (
    <div className="leaflet-bottom leaflet-right" style={{ marginBottom: 28 }}>
      <div ref={ref} className="leaflet-control leaflet-bar">
        <a
          href="#"
          role="button"
          title="Show my area"
          aria-label="Show my area"
          onClick={(event) => {
            event.preventDefault();
            map.locate({ setView: true, maxZoom: 12 });
          }}
        >
          ◎
        </a>
      </div>
    </div>
  );
};

