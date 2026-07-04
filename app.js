// ---------------------------------------------------------------
// Neighbourhood Green-Space Map
// Base tile layer + park polygons + tree density heatmap
// ---------------------------------------------------------------

// --- Step 2: Create the map and base tile layer ------------------
const map = L.map('map').setView([11.25, 75.78], 13); // Kozhikode

const osmLayer = L.tileLayer(
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }
).addTo(map); // base layer is always added directly

// --- Step 3: Park polygon layer (green fill + popup) -------------
const greenFill = {
  fillColor:   '#27ae60',
  fillOpacity: 0.35,
  color:       '#1e8449',
  weight:      2
};

// Stretch goal: colour parks by size (feature.properties.area if present)
function styleParkBySize(feature) {
  const area = feature.properties && feature.properties.area;
  if (!area) return greenFill;
  const fill = area > 50000 ? '#145a32' : area > 10000 ? '#27ae60' : '#7dcea0';
  return { ...greenFill, fillColor: fill };
}

const parkLayer = L.geoJSON(null, {
  style: styleParkBySize,
  onEachFeature: (feature, layer) => {
    if (feature.properties && feature.properties.name) {
      layer.bindPopup(feature.properties.name);
    } else {
      layer.bindPopup('Unnamed park');
    }
  }
});

// --- Step 4: Tree heatmap layer -----------------------------------
let heatLayer = L.heatLayer([], { radius: 20, blur: 15, maxZoom: 17 });

// Keep the raw tree points around so we can recount them on moveend
let treePoints = []; // [{lat, lng}]

// Keep each park's centre point around so we can recount them on moveend
let parkCentres = []; // [{lat, lng}]

function updateTreeCountInView() {
  const bounds = map.getBounds();
  const count = treePoints.filter(p => bounds.contains([p.lat, p.lng])).length;
  const el = document.getElementById('tree-count');
  if (el) el.textContent = count;
}

function updateParkCountInView() {
  const bounds = map.getBounds();
  const count = parkCentres.filter(p => bounds.contains([p.lat, p.lng])).length;
  const el = document.getElementById('park-count');
  if (el) el.textContent = count;
}

// --- Data loading --------------------------------------------------
// For development we load cached local GeoJSON files. To pull live
// data instead, swap these fetch URLs for the Overpass endpoints
// shown in Step-by-Step Build Guide (Overpass query for parks / trees).

function loadParks() {
  return fetch('./parks.geojson')
    .then(r => r.json())
    .then(data => {
      parkLayer.addData(data);

      // Record each park's centre point (via its bounding box) so we can
      // check "is this park visible?" the same way we do for trees.
      parkCentres = [];
      parkLayer.eachLayer(layer => {
        if (typeof layer.getBounds === 'function') {
          const c = layer.getBounds().getCenter();
          parkCentres.push({ lat: c.lat, lng: c.lng });
        }
      });

      updateParkCountInView();
    })
    .catch(err => console.error('Could not load parks.geojson:', err));
}

function loadTrees() {
  return fetch('./trees.geojson')
    .then(r => r.json())
    .then(data => {
      treePoints = data.features.map(f => ({
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0]
      }));

      const points = treePoints.map(p => [p.lat, p.lng, 1]); // [lat, lng, intensity]
      heatLayer.setLatLngs(points);
      updateTreeCountInView();
    })
    .catch(err => console.error('Could not load trees.geojson:', err));
}

// --- Step 5: Register layers in LayerControl ----------------------
const baseMaps = { 'Street map': osmLayer };
const overlays = {
  'Parks':        parkLayer,
  'Tree density': heatLayer
};

L.control.layers(baseMaps, overlays).addTo(map);

// Turn both overlays on by default
parkLayer.addTo(map);
heatLayer.addTo(map);

// Recalculate the visible tree/park counts whenever the map is panned/zoomed
map.on('moveend', () => {
  updateTreeCountInView();
  updateParkCountInView();
});

// Kick off data loading
loadParks();
loadTrees();

// --- Locate-me button ----------------------------------------------
// Uses the browser's Geolocation API to centre the map on the user
// and drop a marker at their current position.

let userMarker = null;

const locateBtn = document.getElementById('locate-btn');
if (locateBtn) {
  locateBtn.addEventListener('click', () => {
    // Geolocation only works on HTTPS or localhost — this is a browser
    // security rule, not something the code can work around.
    if (!window.isSecureContext) {
      alert(
        'Location only works on HTTPS or localhost.\n\n' +
        'This page is being served over plain HTTP, so the browser blocks ' +
        'the location request. Deploy over HTTPS (Netlify/Vercel/GitHub Pages ' +
        'all give you HTTPS automatically) or test at http://localhost.'
      );
      return;
    }

    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }

    locateBtn.textContent = '⏳';

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;

        map.setView([latitude, longitude], 16);

        if (userMarker) {
          userMarker.setLatLng([latitude, longitude]);
        } else {
          userMarker = L.marker([latitude, longitude], {
            icon: L.divIcon({
              className: 'user-location-dot',
              iconSize: [14, 14]
            })
          })
            .addTo(map)
            .bindPopup('You are here')
            .openPopup();
        }

        locateBtn.textContent = '📍';
      },
      (error) => {
        console.error('Geolocation error:', error);
        locateBtn.textContent = '📍';

        // error.code: 1 = PERMISSION_DENIED, 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT
        let message;
        switch (error.code) {
          case 1:
            message =
              'Location permission was denied.\n\n' +
              'Click the padlock/site-info icon in the address bar, find ' +
              '"Location," and set it to Allow, then click 📍 again.';
            break;
          case 2:
            message =
              'Your device could not determine a location right now ' +
              '(no GPS/Wi-Fi signal). Try again outdoors or with Wi-Fi enabled.';
            break;
          case 3:
            message =
              'Location request timed out. Try again — this can happen on ' +
              'the first request while the OS acquires a GPS fix.';
            break;
          default:
            message = 'Could not get your location: ' + error.message;
        }
        alert(message);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000 // reuse a cached fix if it's under 1 minute old
      }
    );
  });
}
