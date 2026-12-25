import type * as Leaflet from "leaflet";
import type { StyleSpecification } from "maplibre-gl";

/** Street map drawn by OpenFreeMap from OpenStreetMap data: no key, free for commercial use. OpenStreetMap's own images do not open on some Vietnamese networks. */
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const CREDIT = '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

/** The map ships with English names first ("Ho Chi Minh City"); here places read the way Vietnamese people write them. */
export function inVietnamese(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((l) =>
      l.type === "symbol" && JSON.stringify(l.layout?.["text-field"] ?? "").includes('"name')
        ? { ...l, layout: { ...l.layout, "text-field": ["coalesce", ["get", "name:vi"], ["get", "name"]] } }
        : l),
  };
}

/** Loaded only when a map is on screen. If the phone cannot draw it, the pins still show on a plain background. */
export async function addStreets(map: Leaflet.Map, alive: () => boolean) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return;
  try {
    const [{ maplibreGL }, style] = await Promise.all([
      import("@maplibre/maplibre-gl-leaflet"),
      fetch(STYLE).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json() as Promise<StyleSpecification>; }),
    ]);
    if (alive()) maplibreGL({ style: inVietnamese(style), attributionControl: { customAttribution: CREDIT } }).addTo(map);
  } catch (e) {
    console.warn("Không vẽ được nền bản đồ", e);
  }
}
