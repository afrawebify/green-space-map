# Neighbourhood Green-Space Map

A pure front-end Leaflet.js project that layers OpenStreetMap tiles, park
polygons, and a tree-density heatmap into one toggleable map.

## Files

- `index.html` — map container + CDN links (Leaflet, Leaflet.heat)
- `app.js` — creates the map, loads GeoJSON, builds layers, wires up LayerControl
- `style.css` — full-viewport map + floating tree-count panel
- `parks.geojson` — sample park polygons for Kozhikode (dev cache)
- `trees.geojson` — sample tree points for Kozhikode (dev cache)

## Running it

Because the app uses `fetch()` to load the local `.geojson` files, open it
through a local server rather than double-clicking `index.html` (browsers
block `fetch` on the `file://` protocol).

```bash
# from inside the green-space-map folder
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Locate-me note

The "📍" button uses `navigator.geolocation`, which browsers only allow on
`localhost` or `https://` pages (not on `file://`). Since you're already
running the project through a local server (see above), it will work as-is.

## Using real Overpass data instead of the sample files

The included `parks.geojson` and `trees.geojson` are hand-made sample data
so the project runs offline out of the box. To pull live OpenStreetMap data:

1. Find your city's bounding box at bboxfinder.com (format: south, west, north, east).
2. Paste into your browser to fetch parks:
   ```
   https://overpass-api.de/api/interpreter?data=[out:json];way[leisure=park](SOUTH,WEST,NORTH,EAST);out geom;
   ```
3. Paste into your browser to fetch trees:
   ```
   https://overpass-api.de/api/interpreter?data=[out:json];node[natural=tree](SOUTH,WEST,NORTH,EAST);out;
   ```
4. Save each response's JSON as `parks.geojson` / `trees.geojson`, replacing the sample files.
5. Also update the `setView([lat, lng], zoom)` call in `app.js` to your city's centre.

## Features implemented

- OSM base tile layer
- Green-filled park polygons (shade varies with `properties.area`, stretch goal)
- Tree density heatmap via Leaflet.heat
- LayerControl checkboxes (top-right) to toggle parks/heatmap independently
- Popups showing park name on click
- Live "trees in view" and "parks in view" counters that recalculate on `moveend` (stretch goal)
- "Locate me" button (📍, bottom-right) that uses the browser's Geolocation API to centre the map on the user's current position and drop a marker there

## Notes on layer order

Parks are added to the map before the heatmap, so the heat gradient sits
visually on top of the green polygons. The OSM tile/label layer is always
on top of both, since Leaflet keeps the base layer beneath overlays by
default z-index rules combined with tile pane ordering.
