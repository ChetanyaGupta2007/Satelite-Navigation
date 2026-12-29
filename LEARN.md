# LEARN.md — Complete Guide to React + OpenLayers + GeoServer

This file contains all the detailed concepts, architecture notes, and line-by-line explanations needed to understand and customize this project.

---

## 1. Architecture Overview

When you run this project locally, **two separate servers** run on your machine:

1. **Vite Dev Server** (`http://localhost:5173`) — serves your React + OpenLayers frontend.
2. **GeoServer** (`http://localhost:8080/geoserver`) — serves geospatial data (maps, tiles, GeoJSON features) from shapefiles, GeoTIFFs, or databases like PostGIS.

```text
┌──────────────────────────────┐
│  Browser (localhost:5173)    │
│  React + OpenLayers Map      │
└──────────────┬───────────────┘
               │  1. Requests /geoserver/wms?... or /geoserver/wfs?...
               ▼
┌──────────────────────────────┐
│  Vite Dev Server (Port 5173) │
│  Proxy rule in vite.config.js│
└──────────────┬───────────────┘
               │  2. Forwards request to http://localhost:8080/geoserver/...
               ▼
┌──────────────────────────────┐
│  GeoServer (Port 8080)       │
│  Reads PostGIS / Shapefiles  │
└──────────────────────────────┘
```

---

## 2. Vite vs. `localhost` — Why This Setup?

A common point of confusion is whether to use "localhost" or "Vite." They are not competing options:
- **`localhost`** simply means "this computer" (`127.0.0.1`).
- **Vite** is the modern build tool and local development server that compiles React (JSX) and serves it on `localhost:5173`.

### Why the Vite Proxy Matters (Solving CORS)
Browsers enforce a security rule called **CORS (Cross-Origin Resource Sharing)**. Two URLs have different *origins* if their **port** differs:
- Frontend: `http://localhost:5173`
- GeoServer: `http://localhost:8080`

If your React code fetches directly from `http://localhost:8080/geoserver/...`, the browser blocks the response unless you manually edit GeoServer's `web.xml` to enable CORS headers.

Instead, in `vite.config.js`:
```js
proxy: {
  '/geoserver': {
    target: 'http://localhost:8080',
    changeOrigin: true,
    secure: false,
  },
}
```
Now your React app requests `/geoserver/wms` (same origin: `localhost:5173`), and Vite silently forwards it to `http://localhost:8080/geoserver/wms` on the server side where CORS does not apply.

---

## 3. Core GIS Concepts Used in This Project

### A. Coordinate Reference Systems (CRS / Projections)
Maps flatten a 3D Earth onto a 2D screen using a projection:
- **`EPSG:4326` (WGS 84)**: Standard longitude/latitude in degrees (e.g., `[77.209, 28.6139]` for New Delhi). Humans and GPS use this.
- **`EPSG:3857` (Web Mercator)**: Coordinates in **meters**. OpenStreetMap, Google Maps, and OpenLayers' default `View` use this.

**Key rule in OpenLayers:** Always pass `[longitude, latitude]` (not `[lat, lon]`) into `fromLonLat([lon, lat])` to convert from `EPSG:4326` to `EPSG:3857`:
```js
center: fromLonLat([77.209, 28.6139])
```
If you forget `fromLonLat()` or swap lat/lon, your map will render in the middle of the ocean near `[0, 0]`.

### B. Base Map vs. Overlay Layers
- **Base Map (`OSM`)**: The background street/terrain map (OpenStreetMap tiles). It goes first in the `layers: [baseLayer, ...gsLayers]` array so it renders underneath everything else.
- **Overlay Layers (`gsLayers`)**: Your custom GeoServer layers stacked on top of the base map with `TRANSPARENT: true`.

### C. WMS vs. WFS (When to Use Which)

| Feature | WMS (Web Map Service) | WFS (Web Feature Service) |
| :--- | :--- | :--- |
| **What GeoServer sends** | Rendered **PNG/JPEG image tiles** | Raw **vector geometry + attributes (GeoJSON)** |
| **Where styling happens** | On GeoServer (using SLD / CSS styles) | In the browser (using OpenLayers `Style`) |
| **Best for** | Large datasets (millions of rows), raster/satellite imagery, fast overview maps | Interactive features (hover highlights, client-side filtering, drawing/editing) |
| **Performance** | Very fast even for huge datasets | Slow if too many features load at once (use `bbox` strategy!) |
| **Inspecting attributes** | Requires a `GetFeatureInfo` HTTP call on click | Attributes are already in browser memory on every feature |

### D. WFS `bbox` Loading Strategy
In `src/services/layers.js`, WFS uses `strategy: bboxStrategy`. Instead of downloading an entire country's roads at once (which would freeze the browser), OpenLayers automatically appends the current visible map rectangle (`bbox=minX,minY,maxX,maxY,EPSG:3857`) to the WFS request so GeoServer only returns features currently in view.

### E. WMS `GetFeatureInfo`
Because a WMS layer is just a flat PNG image, clicking on it doesn't automatically know what polygon or point is underneath. OpenLayers provides `source.getFeatureInfoUrl(coordinate, resolution, projection, { INFO_FORMAT: 'application/json' })`, which asks GeoServer: *"At this exact pixel/coordinate, what feature is stored in the database?"* GeoServer replies with JSON properties, which we display in the popup.

---

## 4. GeoServer Basics You Need to Know

Inside the GeoServer Web Admin UI (`http://localhost:8080/geoserver/web`):
1. **Workspace**: A namespace/folder for organizing related layers (e.g., `topp`, `my_project`).
2. **Store**: A connection to a data source (e.g., a PostGIS database, a Shapefile directory, or a GeoTIFF).
3. **Layer**: A published dataset from a Store. Its full identifier is always **`workspace:layer_name`** (for example, `topp:states`).
4. **Layer Preview**: Before debugging React, always open **Layer Preview** in GeoServer and click **OpenLayers** next to your layer. If it doesn't render there, the issue is in GeoServer, not in React.

---

## 5. File-by-File Code Walkthrough

### `src/config/geoserver.js`
Holds all configuration in one place so you never hardcode URLs or layer names inside UI components:
- `import.meta.env.VITE_GEOSERVER_URL`: Reads from `.env`. **Important:** Vite only exposes variables starting with `VITE_` to frontend code (to prevent accidentally leaking backend secrets).
- `LAYER_DEFINITIONS`: An array of plain objects describing each layer (`id`, `title`, `type`, `layerName`, `visible`, `opacity`).

### `src/services/layers.js`
Separates OpenLayers API logic from React UI:
- `createWmsLayer(config)`: Builds a `TileLayer` backed by `TileWMS`. `TILED: true` tells GeoServer to use tile caching (GeoWebCache) when available, and `serverType: 'geoserver'` enables GeoServer-specific optimizations.
- `createWfsLayer(config)`: Builds a `VectorLayer` backed by `VectorSource` + `GeoJSON` format + `bbox` strategy.
- `buildGeoServerLayer(config)`: A simple factory switch (`type === 'WFS'` vs `'WMS'`). This makes the app generalized—adding a new layer only requires adding an object to `LAYER_DEFINITIONS`.

### `src/components/MapView.jsx`
The core bridge between React and OpenLayers:
- **`useRef` (`mapContainerRef`, `mapInstanceRef`, `layerMapRef`)**:
  - OpenLayers manages its own DOM canvas outside React's virtual DOM.
  - `mapContainerRef` gives OpenLayers the `<div>` to mount into.
  - `mapInstanceRef` and `layerMapRef` store the live OpenLayers `Map` and `Layer` objects across renders **without triggering unnecessary React re-renders**.
- **`useState` (`visibility`, `featureInfo`)**:
  - Stores only the reactive UI state needed by React (which checkboxes are checked, and what JSON is shown in the popup).
- **`useEffect(..., [])`**:
  - Runs once when the component mounts to initialize the OpenLayers `Map`.
  - **Cleanup function (`return () => { map.setTarget(null); ... }`)**: Essential in React 18+ `StrictMode`, which intentionally mounts → unmounts → remounts components in development to catch leaks. Without `map.setTarget(null)`, you would see two stacked maps.
- **`handleToggleLayer(id)`**:
  - Updates the actual OpenLayers layer (`layer.setVisible(nextVisible)`) AND updates React state (`setVisibility`) so the checkbox stays in sync.

### `src/components/LayerControl.jsx`
A pure, stateless ("dumb") presentational component. It receives `layers`, `visibility`, and `onToggle` as props, making it easy to restyle or replace with a sidebar/drawer later.

---

## 6. Troubleshooting Common Issues

| Problem | Likely Cause | Fix |
| :--- | :--- | :--- |
| **Blank white screen / map has 0 height** | `.map-container` or parent has no explicit height | Ensure `html, body, #root` have `height: 100%` and `.map-wrapper` has `height: 100vh`. |
| **CORS error in browser console** | Calling `http://localhost:8080/geoserver` directly instead of `/geoserver` | Set `VITE_GEOSERVER_URL=/geoserver` in `.env` and restart `npm run dev`. |
| **404 Not Found on `/geoserver/wms`** | GeoServer isn't running, or runs on a different port | Check GeoServer is up and update `target` in `vite.config.js`. |
| **Pink/broken tiles or XML error from WMS** | Wrong `workspace:layer_name` | Check exact spelling in GeoServer **Layer Preview** and update `src/config/geoserver.js`. |
| **Map opens in the ocean** | Coordinates swapped (`[lat, lon]`) or `fromLonLat` missing | Use `[longitude, latitude]` in `defaultCenter`. |
| **WFS layer stays empty** | Layer has too many features, wrong `srsName`, or WFS disabled in GeoServer | Check the Network tab in DevTools for the WFS request URL and open it directly in a new browser tab to inspect the GeoServer error XML. |
| **Two maps appear stacked vertically** | Missing `map.setTarget(null)` cleanup in `useEffect` | Keep the cleanup return inside `useEffect` in `MapView.jsx`. |

---

## 7. How to Extend This Project

### Add a CQL Filter to a WMS Layer
Pass `CQL_FILTER` in `params` inside `LAYER_DEFINITIONS` (and forward `params` to `createWmsLayer`):
```js
{
  id: 'filtered_states',
  title: 'Filtered States',
  type: 'WMS',
  layerName: 'topp:states',
  visible: true,
  params: {
    CQL_FILTER: "STATE_NAME = 'California'",
  },
}
```

### Add Custom Styling to a WFS Layer
Import `Style`, `Stroke`, and `Fill` from `ol/style` in `src/services/layers.js` and pass `style` to `new VectorLayer({ ..., style })`.

### Deploy to Production
1. Never commit real credentials or private URLs in `.env` (`.gitignore` already excludes `.env`).
2. In production hosting (Vercel, Netlify, Nginx), set `VITE_GEOSERVER_URL` to your HTTPS GeoServer URL.
3. If your frontend and GeoServer are on different domains in production, enable CORS in GeoServer's `WEB-INF/web.xml` (or serve both behind one Nginx reverse proxy).
---

## 8. Running GeoServer & Fixing Connection Errors (`ECONNREFUSED`)

If you see an error like this in your terminal when running `npm run dev`:

```text
[vite] http proxy error: /geoserver/wms?...
AggregateError [ECONNREFUSED]
```

This means **React, OpenLayers, and the Vite proxy are working**, but **nothing is listening at the target address** (default `http://localhost:8080`).

### Step 1: Verify GeoServer Directly in the Browser
Before debugging React, open this URL in a new browser tab:
- `http://localhost:8080/geoserver/web`

Use the result to pick the right fix below:
- **Page does NOT load** → GeoServer is either stopped (Fix A) or running on a different port (Fix B).
- **Page DOES load** → Node.js IPv6/IPv4 mismatch (Fix C).

---

### Fix A: Start GeoServer (It Does Not Auto-Start With Vite)
`npm run dev` only starts the React frontend. GeoServer must be started separately:

- **Windows (Installer / Binary):**
  - Open the Start Menu and run **Start GeoServer**, **or**
  - Open a terminal in `<GeoServer_Folder>\bin\` and run `startup.bat`.
- **Linux / macOS (Binary):**
  ```bash
  cd /path/to/geoserver/bin
  ./startup.sh
  ```
- **Linux (Tomcat Service):**
  ```bash
  sudo systemctl start tomcat9   # or tomcat10 / geoserver
  ```
- **Docker (Quickest Way to Run GeoServer Locally):**
  ```bash
  docker run -d --name geoserver -p 8080:8080 docker.osgeo.org/geoserver:2.26.x
  ```
Wait **15–30 seconds** for GeoServer to finish booting, verify `http://localhost:8080/geoserver/web` opens, then refresh `http://localhost:5173`.

---

### Fix B: Match Your GeoServer Port in `vite.config.js`
If GeoServer runs on another port (such as `8081`, `8090`, or `9090`), update `target` in `vite.config.js`:

```js
server: {
  port: 5173,
  proxy: {
    '/geoserver': {
      target: '[http://127.0.0.1:8081](http://127.0.0.1:8081)', // <-- replace with your actual GeoServer port
      changeOrigin: true,
      secure: false,
    },
  },
}
```
Save the file—Vite automatically restarts the dev server.

> **Tip (Check what is using port 8080):**
> - **Windows:** `netstat -ano | findstr :8080`
> - **Linux / macOS:** `lsof -i :8080`

---

### Fix C: Fix Node.js IPv6 (`::1`) vs. IPv4 (`127.0.0.1`) Mismatch
In newer Node.js versions (v18+), `localhost` may resolve to IPv6 (`::1`), while GeoServer/Jetty/Tomcat often listens only on IPv4 (`127.0.0.1`). This triggers `AggregateError [ECONNREFUSED]` even when GeoServer is running.

**Fix:** Always use `127.0.0.1` instead of `localhost` in `vite.config.js`:

```js
proxy: {
  '/geoserver': {
    target: '[http://127.0.0.1:8080](http://127.0.0.1:8080)',
    changeOrigin: true,
    secure: false,
  },
}
```

---

## 9. Extra Debugging & Production Checklist

### 1. Always Test Layers in GeoServer First
Open `http://localhost:8080/geoserver/web` → **Layer Preview** → click **OpenLayers** next to your layer.
- If it fails there, fix the layer/store/projection inside GeoServer first.
- Note the exact `workspace:layer_name` shown in the Name column and copy it into `src/config/geoserver.js`.

### 2. Inspect Requests in Browser DevTools
Press `F12` → **Network** tab → filter by `geoserver`:
- **Status `500` / `502` / `504`:** Vite proxy couldn't reach GeoServer (check Section 8).
- **Status `200` but response is XML instead of PNG/JSON:** GeoServer returned a `ServiceExceptionReport` (usually a typo in `LAYERS`, wrong `SRS`/`CRS`, or invalid `CQL_FILTER`). Click the request → **Response** tab to read the exact GeoServer error message.
- **Status `401` / `403`:** The layer requires authentication in GeoServer Security settings.

### 3. Why `topp:states` / `topp:roads` Might Fail
`topp:states` and `topp:roads` are GeoServer's built-in sample layers. If your GeoServer installation doesn't include sample data (common in minimal Docker images or production servers), replace them in `src/config/geoserver.js` with your own published `workspace:layer_name`.

### 4. Connecting to a Remote GeoServer (Staging / Production)
Vite's `server.proxy` **only works during `npm run dev`**. For a deployed build (`npm run build`), choose one of these two options:

1. **Direct URL + CORS enabled on GeoServer:**
   - Set `VITE_GEOSERVER_URL=https://gis.yourdomain.com/geoserver` in your hosting environment.
   - Enable CORS in GeoServer's `WEB-INF/web.xml` (uncomment the `cross-origin` filter) or via environment variable in Docker (`CORS_ENABLED=true`).
2. **Nginx Reverse Proxy (Recommended — No CORS Needed):**
   Serve your built React `dist/` folder and proxy `/geoserver` on the same domain:
   ```nginx
   location /geoserver/ {
       proxy_pass [http://127.0.0.1:8080/geoserver/](http://127.0.0.1:8080/geoserver/);
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```
   With this setup, `VITE_GEOSERVER_URL=/geoserver` works identically in both development and production.