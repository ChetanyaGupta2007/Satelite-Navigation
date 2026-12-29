# React + OpenLayers + GeoServer Starter

A generalized, modular React (Vite) frontend template built with **OpenLayers (`ol`)** to connect to a **GeoServer** backend via **WMS** (tiled raster layers) and **WFS** (GeoJSON vector layers).

> Want a deep-dive explanation of every concept, file, and GIS term used here? Read **[LEARN.md](./LEARN.md)**.

---

## Features

- **Vite + React Setup**: Fast dev server with a built-in `/geoserver` proxy to avoid CORS issues locally.
- **Generalized Layer Config**: Add or modify WMS and WFS layers from a single file (`src/config/geoserver.js`).
- **WMS & WFS Support**: Factory functions in `src/services/layers.js` for both tiled images (`TileWMS`) and interactive vectors (`VectorSource` + `GeoJSON` with `bbox` loading).
- **Layer Toggle UI**: Clean floating panel to show/hide GeoServer layers.
- **WMS Feature Inspection**: Click any visible WMS layer to query `GetFeatureInfo` and display feature attributes in a popup.

---

## Project Structure

```text
react-ol-geoserver/
├── .env.example              # Environment variable template (safe for GitHub)
├── .gitignore                # Ignores node_modules, dist, and local .env
├── index.html                # Vite entry HTML
├── package.json              # Dependencies and scripts
├── vite.config.js            # Vite config with /geoserver dev proxy
├── README.md                 # Project documentation
├── LEARN.md                  # Detailed learning notes & architecture guide
└── src/
    ├── main.jsx              # React root mount
    ├── App.jsx               # Top-level component
    ├── App.css               # Map & UI styling
    ├── config/
    │   └── geoserver.js      # Centralized GeoServer URL, map center & layers
    ├── services/
    │   └── layers.js         # Reusable WMS & WFS OpenLayers layer builders
    └── components/
        ├── MapView.jsx       # OpenLayers map + GetFeatureInfo handler
        └── LayerControl.jsx  # Floating layer toggle panel
```

---

## Prerequisites

- **Node.js** (v18+ or v22 LTS recommended)
- **GeoServer** running locally (default: `http://localhost:8080/geoserver`) or on a remote server

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   *(If you extracted this folder directly, `.env` is already included for local dev.)*

3. **Point to your GeoServer layers**
   - Open `vite.config.js` and verify `target` matches your local GeoServer URL (default `http://localhost:8080`).
   - Open `src/config/geoserver.js` and replace `topp:states` / `topp:roads` with your actual `workspace:layer_name`.

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Building for Production

```bash
npm run build
```

In production, Vite's dev proxy does not run. Either:
1. Update `VITE_GEOSERVER_URL` in your production environment to your public GeoServer URL (and enable CORS on GeoServer), **or**
2. Route `/geoserver` through your production reverse proxy (e.g., Nginx) to your GeoServer instance.

---

## Pushing This Project to GitHub

```bash
git init
git add .
git commit -m "Initial commit: React + OpenLayers + GeoServer template"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

> Note: `.gitignore` is configured to ignore `node_modules/`, `dist/`, and `.env`, while keeping `.env.example` committed so others know which variables to set.
