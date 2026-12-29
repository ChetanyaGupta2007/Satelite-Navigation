export default function LayerControl({ layers, visibility, onToggle }) {
  return (
    <div className="layer-control">
      <h4>GeoServer Layers</h4>
      {layers.map((layer) => (
        <label key={layer.id} className="layer-item">
          <input
            type="checkbox"
            checked={!!visibility[layer.id]}
            onChange={() => onToggle(layer.id)}
          />
          <span>{layer.title}</span>
        </label>
      ))}
    </div>
  );
}
