import { forwardRef, useImperativeHandle, useMemo, useRef, type ComponentType, type Ref } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import { usePalette } from "@/theme/colors";

/**
 * Leaflet + OpenStreetMap inside a WebView: works in Expo Go and in APKs with no Google Maps key.
 * Leaflet loads from unpkg with subresource integrity. Text from the API (titles, prices) is set with textContent
 * inside the page, never as HTML. The same file lives in the tenant and owner apps.
 *
 * Modes:
 *   pins  search pins (price tags); tapping one sends { type: "pin", id }; panning sends { type: "moved", bounds }
 *   area  one home's area as a ~1 km circle, no interaction needed
 *   pick  the owner drops or drags a pin; sends { type: "pick", latitude, longitude }
 */
export type MapBounds = { north: number; south: number; east: number; west: number };
export type MapPin = { id: string; latitude: number; longitude: number; label: string };
export type MapEvent =
  | { type: "pin"; id: string }
  | { type: "moved"; bounds: MapBounds }
  | { type: "pick"; latitude: number; longitude: number };

type Props = {
  mode: "pins" | "area" | "pick";
  /** pins mode. */
  pins?: MapPin[];
  /** Start here (area and pick modes, or pins with no pins). */
  center?: { latitude: number; longitude: number; zoom: number };
  /** pins mode: start on this box. */
  bounds?: MapBounds | null;
  /** pick mode: the current pin. */
  pick?: { latitude: number; longitude: number } | null;
  onEvent?: (e: MapEvent) => void;
  className?: string;
};

export type LeafletMapHandle = {
  setPins: (pins: MapPin[]) => void;
  setPick: (p: { latitude: number; longitude: number } | null) => void;
  flyTo: (latitude: number, longitude: number, zoom: number) => void;
};

/**
 * react-native-webview's types resolve to its TypeScript source, whose props come out as `never` with this
 * React Native version, so the few props used here are typed by hand.
 */
type WebViewHandle = { injectJavaScript: (script: string) => void };
type MapWebViewProps = {
  ref?: Ref<WebViewHandle>;
  source: { html: string; baseUrl: string };
  originWhitelist: string[];
  onMessage: (e: { nativeEvent: { data: string } }) => void;
  javaScriptEnabled?: boolean;
  scrollEnabled?: boolean;
  overScrollMode?: "always" | "content" | "never";
  setSupportMultipleWindows?: boolean;
  onShouldStartLoadWithRequest?: (r: { url: string }) => boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};
const MapWebView = WebView as unknown as ComponentType<MapWebViewProps>;

const INDIA = { latitude: 21.0, longitude: 78.9, zoom: 4 };

/** JSON that is safe inside a <script> block. */
const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

export const LeafletMap = forwardRef<LeafletMapHandle, Props>(function LeafletMap({ mode, pins = [], center, bounds, pick, onEvent, className }, ref) {
  const p = usePalette();
  const web = useRef<WebViewHandle>(null);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useImperativeHandle(ref, () => ({
    setPins: (next) => web.current?.injectJavaScript(`window.hl && window.hl.setPins(${safeJson(next)}); true;`),
    setPick: (next) => web.current?.injectJavaScript(`window.hl && window.hl.setPick(${safeJson(next)}); true;`),
    flyTo: (lat, lng, zoom) => web.current?.injectJavaScript(`window.hl && window.hl.flyTo(${Number(lat)}, ${Number(lng)}, ${Number(zoom)}); true;`),
  }));

  // Built once per mode and theme; later pin changes go through the handle so the map keeps its view.
  const html = useMemo(
    () => page({ mode, pins, center: center ?? INDIA, bounds: bounds ?? null, pick: pick ?? null, colors: { primary: p.primary, card: p.card, fg: p.fg, border: p.border, dark: p.bg !== "#f3f4fa" } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, p],
  );

  function onMessage(e: { nativeEvent: { data: string } }) {
    try {
      handler.current?.(JSON.parse(e.nativeEvent.data) as MapEvent);
    } catch {
      // ignore
    }
  }

  return (
    <View className={className ?? "h-full w-full"}>
      <MapWebView
        ref={web}
        originWhitelist={["*"]}
        // A real origin so tile servers get a Referer.
        source={{ html, baseUrl: "https://homeledger.app/" }}
        onMessage={onMessage}
        javaScriptEnabled
        scrollEnabled={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        // Only the map page itself and https tiles/scripts load; links never open inside the map.
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:") || r.url.startsWith("https://homeledger.app/")}
        style={{ backgroundColor: "transparent" }}
        accessibilityLabel={mode === "pins" ? "Map of homes" : mode === "area" ? "Approximate location of this home" : "Map: tap to place your home's pin"}
      />
    </View>
  );
});

function page(cfg: {
  mode: Props["mode"];
  pins: MapPin[];
  center: { latitude: number; longitude: number; zoom: number };
  bounds: MapBounds | null;
  pick: { latitude: number; longitude: number } | null;
  colors: { primary: string; card: string; fg: string; border: string; dark: boolean };
}) {
  const c = cfg.colors;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<style>
html,body,#m{margin:0;padding:0;height:100%;width:100%;background:${c.dark ? "#1b1f3a" : "#eef0f6"};font-family:-apple-system,Roboto,sans-serif}
${c.dark ? ".leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.92) contrast(.88) saturate(.6)}" : ""}
.hl-pin{background:none;border:0}
.hl-tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;padding:5px 10px;border-radius:999px;background:${c.card};color:${c.fg};border:1px solid ${c.border};font-size:13px;font-weight:700;box-shadow:0 2px 6px rgba(13,18,48,.25)}
.hl-tag.on{background:${c.primary};color:#fff;border-color:${c.primary}}
.hl-drop{background:none;border:0}
.hl-drop span{display:block;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${c.primary};border:3px solid #fff;box-shadow:0 2px 6px rgba(13,18,48,.35)}
.leaflet-control-attribution{font-size:10px}
</style></head><body><div id="m"></div><script>
(function(){
  var cfg = ${safeJson(cfg)};
  function send(o){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  function r4(n){ return Math.round(n*10000)/10000; }
  function r6(n){ return Math.round(n*1e6)/1e6; }
  if (!window.L) { document.body.textContent = "The map couldn't load. Check your connection."; return; }
  var map = L.map("m", { zoomControl: cfg.mode !== "area", attributionControl: true });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  var group = L.layerGroup().addTo(map), active = null, ready = false;

  function setPins(pins){
    group.clearLayers();
    pins.forEach(function(p){
      var m = L.marker([p.latitude, p.longitude], { icon: L.divIcon({ className: "hl-pin", html: '<span class="hl-tag"></span>', iconSize: [0,0], iconAnchor: [0,0] }) });
      m.on("add", function(){ var t = m.getElement() && m.getElement().firstElementChild; if (t) t.textContent = p.label; });
      m.on("click", function(){
        if (active) active.classList.remove("on");
        active = m.getElement() && m.getElement().firstElementChild; if (active) active.classList.add("on");
        send({ type: "pin", id: p.id });
      });
      group.addLayer(m);
    });
  }

  var drop = null;
  function setPick(p){
    if (!p) { if (drop) { map.removeLayer(drop); drop = null; } return; }
    if (!drop) {
      drop = L.marker([p.latitude, p.longitude], { draggable: true, icon: L.divIcon({ className: "hl-drop", html: "<span></span>", iconSize: [30,30], iconAnchor: [15,30] }) }).addTo(map);
      drop.on("dragend", function(){ var ll = drop.getLatLng(); send({ type: "pick", latitude: r6(ll.lat), longitude: r6(ll.lng) }); });
    } else drop.setLatLng([p.latitude, p.longitude]);
  }

  if (cfg.mode === "pins" && cfg.bounds) map.fitBounds([[cfg.bounds.south, cfg.bounds.west], [cfg.bounds.north, cfg.bounds.east]]);
  else if (cfg.mode === "pins" && cfg.pins.length) map.fitBounds(L.latLngBounds(cfg.pins.map(function(p){ return [p.latitude, p.longitude]; })).pad(0.2), { maxZoom: 14 });
  else if (cfg.mode === "pick" && cfg.pick) map.setView([cfg.pick.latitude, cfg.pick.longitude], 16);
  else map.setView([cfg.center.latitude, cfg.center.longitude], cfg.center.zoom);

  if (cfg.mode === "pins") setPins(cfg.pins);
  if (cfg.mode === "area") L.circle([cfg.center.latitude, cfg.center.longitude], { radius: 600, color: cfg.colors.primary, weight: 2, fillOpacity: 0.15 }).addTo(map);
  if (cfg.mode === "pick") {
    setPick(cfg.pick);
    map.on("click", function(e){ var p = { latitude: r6(e.latlng.lat), longitude: r6(e.latlng.lng) }; setPick(p); send({ type: "pick", latitude: p.latitude, longitude: p.longitude }); });
  }
  map.on("moveend", function(){
    if (!ready || cfg.mode !== "pins") return;
    var b = map.getBounds();
    send({ type: "moved", bounds: { north: r4(b.getNorth()), south: r4(b.getSouth()), east: r4(b.getEast()), west: r4(b.getWest()) } });
  });
  setTimeout(function(){ ready = true; }, 300);

  window.hl = {
    setPins: setPins,
    setPick: setPick,
    flyTo: function(lat, lng, z){ map.setView([lat, lng], z); }
  };
})();
</script></body></html>`;
}
