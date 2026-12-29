import { useEffect, useRef, useState } from 'react';
import 'ol/ol.css';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import OSM from 'ol/source/OSM';
import { fromLonLat } from 'ol/proj';

import { GEOSERVER_CONFIG, LAYER_DEFINITIONS } from '../config/geoserver';
import { buildGeoServerLayer } from '../services/layers';
import LayerControl from './LayerControl';

export default function MapView() {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerMapRef = useRef({});

  const [visibility, setVisibility] = useState(() =>
    Object.fromEntries(LAYER_DEFINITIONS.map((l) => [l.id, l.visible]))
  );
  const [featureInfo, setFeatureInfo] = useState(null);

  useEffect(() => {
    const baseLayer = new TileLayer({
      source: new OSM(),
    });

    const gsLayers = LAYER_DEFINITIONS.map((def) => {
      const olLayer = buildGeoServerLayer(def);
      layerMapRef.current[def.id] = olLayer;
      return olLayer;
    });

    const map = new Map({
      target: mapContainerRef.current,
      layers: [baseLayer, ...gsLayers],
      view: new View({
        center: fromLonLat(GEOSERVER_CONFIG.defaultCenter),
        zoom: GEOSERVER_CONFIG.defaultZoom,
      }),
    });

    // Click handler: queries WMS GetFeatureInfo on the first visible WMS layer
    map.on('singleclick', async (evt) => {
      const viewResolution = map.getView().getResolution();
      const projection = map.getView().getProjection();

      const activeWms = Object.values(layerMapRef.current).find(
        (layer) => layer.getVisible() && layer.get('type') === 'WMS'
      );

      if (!activeWms) return;

      const url = activeWms
        .getSource()
        .getFeatureInfoUrl(evt.coordinate, viewResolution, projection, {
          INFO_FORMAT: 'application/json',
        });

      if (!url) return;

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setFeatureInfo(data.features?.[0]?.properties || null);
      } catch (err) {
        console.error('GetFeatureInfo error:', err);
      }
    });

    mapInstanceRef.current = map;

    // Cleanup on unmount (also prevents duplicate maps in React StrictMode)
    return () => {
      map.setTarget(null);
      mapInstanceRef.current = null;
      layerMapRef.current = {};
    };
  }, []);

  const handleToggleLayer = (id) => {
    const layer = layerMapRef.current[id];
    if (!layer) return;

    const nextVisible = !layer.getVisible();
    layer.setVisible(nextVisible);
    setVisibility((prev) => ({ ...prev, [id]: nextVisible }));
  };

  return (
    <div className="map-wrapper">
      <div ref={mapContainerRef} className="map-container" />

      <LayerControl
        layers={LAYER_DEFINITIONS}
        visibility={visibility}
        onToggle={handleToggleLayer}
      />

      {featureInfo && (
        <div className="feature-popup">
          <div className="popup-header">
            <strong>Feature Info</strong>
            <button onClick={() => setFeatureInfo(null)} aria-label="Close">
              ×
            </button>
          </div>
          <pre>{JSON.stringify(featureInfo, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
