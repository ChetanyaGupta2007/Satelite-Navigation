import TileLayer from 'ol/layer/Tile';
import TileWMS from 'ol/source/TileWMS';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import GeoJSON from 'ol/format/GeoJSON';
import { bbox as bboxStrategy } from 'ol/loadingstrategy';
import { GEOSERVER_CONFIG } from '../config/geoserver';

/**
 * Creates a tiled WMS layer from GeoServer.
 * Best for large datasets, complex styling (SLD), or background overlays.
 */
export function createWmsLayer({
  id,
  title,
  layerName,
  visible = true,
  opacity = 1,
  params = {},
}) {
  return new TileLayer({
    properties: { id, title, type: 'WMS' },
    visible,
    opacity,
    source: new TileWMS({
      url: `${GEOSERVER_CONFIG.baseUrl}/wms`,
      params: {
        LAYERS: layerName,
        TILED: true,
        FORMAT: 'image/png',
        TRANSPARENT: true,
        ...params,
      },
      serverType: 'geoserver',
      crossOrigin: 'anonymous',
    }),
  });
}

/**
 * Creates a WFS Vector layer (GeoJSON) from GeoServer using BBOX loading strategy.
 * Best when you need client-side styling, hover effects, or direct feature editing.
 */
export function createWfsLayer({
  id,
  title,
  layerName,
  visible = false,
  opacity = 1,
}) {
  const vectorSource = new VectorSource({
    format: new GeoJSON(),
    strategy: bboxStrategy,
    url: (extent) =>
      `${GEOSERVER_CONFIG.baseUrl}/wfs?` +
      new URLSearchParams({
        service: 'WFS',
        version: '2.0.0',
        request: 'GetFeature',
        typeNames: layerName,
        outputFormat: 'application/json',
        srsName: 'EPSG:3857',
        bbox: `${extent.join(',')},EPSG:3857`,
      }).toString(),
  });

  return new VectorLayer({
    properties: { id, title, type: 'WFS' },
    visible,
    opacity,
    source: vectorSource,
  });
}

/**
 * Factory function that returns the right OpenLayers layer type based on config.
 */
export function buildGeoServerLayer(config) {
  if (config.type === 'WFS') {
    return createWfsLayer(config);
  }
  return createWmsLayer(config);
}
