// Centralized GeoServer connection settings and layer registry.
// Update LAYER_DEFINITIONS to add, remove, or configure layers without touching map logic.

export const GEOSERVER_CONFIG = {
  baseUrl: import.meta.env.VITE_GEOSERVER_URL || '/geoserver',
  workspace: import.meta.env.VITE_GEOSERVER_WORKSPACE || 'topp',
  defaultCenter: [77.209, 28.6139], // [longitude, latitude] (New Delhi, India)
  defaultZoom: 5,
};

// Generalized layer definitions supporting both WMS (raster tiles) and WFS (GeoJSON vectors)
export const LAYER_DEFINITIONS = [
  {
    id: 'states_wms',
    title: 'States (WMS)',
    type: 'WMS',
    layerName: 'topp:states', // Format: workspace:layer_name
    visible: true,
    opacity: 0.8,
  },
  {
    id: 'roads_wfs',
    title: 'Roads (WFS Vector)',
    type: 'WFS',
    layerName: 'topp:roads',
    visible: false,
    opacity: 1,
  },
];
