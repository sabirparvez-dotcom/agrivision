import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MapContainer, TileLayer, Polygon as LPolygon, Polyline, Marker, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-draw';
import { useTranslation } from 'react-i18next';
import { CELL, type Farm, type Polygon, type Scan, type ZoneType } from '@/types';
import { cellLatLngs, toLatLngs, bboxOf, cellCenter } from '@/lib/geo';

export const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const css = (v: string) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${v}`).trim()})`;
export type Layer = 'all' | 'disease' | 'water' | 'pest';

/** Satellite tiles, falling back to a drawn field texture when tiles cannot load (offline / blocked network). */
function Tiles({ satellite }: { satellite: boolean }) {
  const map = useMap();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    map.getContainer().classList.toggle('map-fallback', !satellite || failed);
  }, [map, satellite, failed]);
  if (!satellite) return null;
  return <TileLayer url={ESRI} maxZoom={19} maxNativeZoom={18} attribution="Imagery © Esri, Maxar, Earthstar Geographics" eventHandlers={{ tileerror: () => setFailed(true), tileload: () => setFailed(false) }} />;
}

function FitTo({ boundary, pad = 0.15 }: { boundary: Polygon; pad?: number }) {
  const map = useMap();
  const key = JSON.stringify(bboxOf(boundary));
  useEffect(() => {
    const [a, b, c, d] = bboxOf(boundary);
    map.fitBounds(L.latLngBounds([b, a], [d, c]).pad(pad), { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map, pad]);
  return null;
}

export function cellType(v: number): ZoneType {
  if (v & CELL.DISEASE) return 'disease';
  if (v & CELL.PEST) return 'pest';
  if (v & CELL.WATER) return 'water';
  return 'healthy';
}
const visible = (v: number, layer: Layer) => layer === 'all' || (layer === 'disease' && !!(v & CELL.DISEASE)) || (layer === 'water' && !!(v & CELL.WATER)) || (layer === 'pest' && !!(v & CELL.PEST));

/** Canvas grid of health cells. `reveal` (0–1) sweeps the overlay in from the west edge (scan animation). */
function GridLayer({ scan, layer, opacity, reveal = 1, pane, onCell }: { scan: Scan; layer: Layer; opacity: number; reveal?: number; pane: string; onCell?: (idx: number) => void }) {
  const map = useMap();
  const group = useRef<L.LayerGroup | null>(null);
  const rects = useRef<Map<number, L.Polygon>>(new Map());
  const renderer = useMemo(() => L.canvas({ padding: 0.3, pane }), [pane]);
  useEffect(() => {
    const g = L.layerGroup().addTo(map);
    group.current = g;
    const m = new Map<number, L.Polygon>();
    scan.cells.forEach((_v, i) => {
      if (!scan.grid.inside[i]) return;
      const p = L.polygon(cellLatLngs(scan.grid, i), { renderer, pane, weight: 0, fillOpacity: 0, interactive: !!onCell });
      if (onCell) p.on('click', () => onCell(i));
      p.addTo(g);
      m.set(i, p);
    });
    rects.current = m;
    return () => { g.remove(); };
  }, [map, scan, renderer, pane, onCell]);
  useEffect(() => {
    const colors = { healthy: css('healthy'), disease: css('disease'), water: css('water'), pest: css('warning') };
    rects.current.forEach((p, i) => {
      const v = scan.cells[i];
      const col = i % scan.grid.cols;
      const shown = col / scan.grid.cols <= reveal;
      const t = cellType(v);
      const on = shown && visible(v, layer) && !(layer !== 'all' && t === 'healthy' && v === 0);
      const both = (v & CELL.DISEASE) && (v & CELL.WATER);
      p.setStyle({
        fillColor: colors[t],
        fillOpacity: on ? (t === 'healthy' ? opacity * 0.45 : opacity * 0.85) : 0,
        weight: on && both ? 1.5 : 0,
        color: colors.water,
      });
    });
  }, [scan, layer, opacity, reveal]);
  return null;
}

const zoneIcon = (label: string, type: ZoneType) => {
  const glyph = { disease: '!', water: '💧', pest: '🐛', healthy: '✓' }[type];
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:rgba(7,19,13,.82);color:#fff;font:600 12px Inter,sans-serif;border:2px solid rgb(var(--${type === 'pest' ? 'warning' : type}));white-space:nowrap">${glyph} ${label}</div>`,
    iconSize: [44, 24],
    iconAnchor: [22, 12],
  });
};

function ZoneMarkers({ scan, layer, onZone }: { scan: Scan; layer: Layer; onZone?: (id: string) => void }) {
  return (
    <>
      {scan.zones
        .filter((z) => layer === 'all' || z.type === layer)
        .map((z) => {
          const pts = z.cellIdx.map((i) => cellCenter(scan.grid.bbox, scan.grid.cols, scan.grid.rows, i));
          const lng = pts.reduce((a, p) => a + p[0], 0) / pts.length, lat = pts.reduce((a, p) => a + p[1], 0) / pts.length;
          return <Marker key={z.id} position={[lat, lng]} icon={zoneIcon(`Zone ${z.label}`, z.type)} eventHandlers={{ click: () => onZone?.(z.id) }} keyboard title={`Zone ${z.label}`} />;
        })}
    </>
  );
}

/** Before/after: the previous scan in its own pane, clipped to the left of the slider; current scan to the right. */
function CompareClip({ ratio }: { ratio: number }) {
  const map = useMap();
  useEffect(() => {
    const apply = () => {
      const size = map.getSize();
      const tl = map.containerPointToLayerPoint([0, 0]);
      const br = map.containerPointToLayerPoint([size.x, size.y]);
      const x = tl.x + (br.x - tl.x) * ratio;
      const before = map.getPane('before'), after = map.getPane('after');
      if (before) before.style.clipPath = `polygon(${tl.x}px ${tl.y}px, ${x}px ${tl.y}px, ${x}px ${br.y}px, ${tl.x}px ${br.y}px)`;
      if (after) after.style.clipPath = `polygon(${x}px ${tl.y}px, ${br.x}px ${tl.y}px, ${br.x}px ${br.y}px, ${x}px ${br.y}px)`;
    };
    apply();
    map.on('move zoom resize', apply);
    return () => { map.off('move zoom resize', apply); };
  }, [map, ratio]);
  return null;
}
function Panes({ names }: { names: string[] }) {
  const map = useMap();
  names.forEach((n, k) => {
    if (!map.getPane(n)) { const p = map.createPane(n); p.style.zIndex = String(410 + k); }
  });
  return null;
}

export interface FarmMapProps {
  farm: Farm; scan?: Scan; compare?: Scan; compareRatio?: number; layer?: Layer; opacity?: number; reveal?: number;
  satellite?: boolean; onCell?: (idx: number) => void; onZone?: (id: string) => void; className?: string; interactive?: boolean;
  path?: [number, number][]; dronePos?: [number, number] | null; children?: ReactNode; showZones?: boolean;
}
export function FarmMap({ farm, scan, compare, compareRatio = 0.5, layer = 'all', opacity = 0.8, reveal = 1, satellite = true, onCell, onZone, className, interactive = true, path, dronePos, children, showZones = true }: FarmMapProps) {
  const { t } = useTranslation();
  const [a, b, c, d] = bboxOf(farm.boundary);
  return (
    <div className={className} role="region" aria-label={t('map.aria', { farm: farm.name })}>
      <MapContainer
        bounds={[[b, a], [d, c]]}
        className="h-full w-full rounded-[inherit]"
        zoomControl={interactive}
        dragging={interactive}
        scrollWheelZoom={false}
        doubleClickZoom={interactive}
        touchZoom={interactive}
        attributionControl
        preferCanvas
      >
        <Tiles satellite={satellite} />
        <FitTo boundary={farm.boundary} />
        <Panes names={['before', 'after']} />
        <LPolygon positions={toLatLngs(farm.boundary)} pathOptions={{ color: '#ffffff', weight: 2, dashArray: '6 6', fillOpacity: 0 }} interactive={false} />
        {scan && compare ? (
          <>
            <GridLayer scan={compare} layer={layer} opacity={opacity} pane="before" />
            <GridLayer scan={scan} layer={layer} opacity={opacity} pane="after" onCell={onCell} />
            <CompareClip ratio={compareRatio} />
          </>
        ) : scan ? (
          <GridLayer scan={scan} layer={layer} opacity={opacity} reveal={reveal} pane="after" onCell={onCell} />
        ) : null}
        {scan && showZones && !compare && reveal >= 1 && <ZoneMarkers scan={scan} layer={layer} onZone={onZone} />}
        {path && <Polyline positions={path} pathOptions={{ color: css('accent'), weight: 2, dashArray: '4 6' }} />}
        {dronePos && <Marker position={dronePos} icon={droneIcon} zIndexOffset={1000} />}
        {children}
      </MapContainer>
    </div>
  );
}
const droneIcon = L.divIcon({
  className: '',
  html: `<div style="width:34px;height:34px;display:grid;place-items:center;border-radius:999px;background:rgba(163,230,53,.25);box-shadow:0 0 18px rgba(163,230,53,.8)"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#A3E635" stroke-width="2"><circle cx="5" cy="5" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3"/><rect x="9" y="9" width="6" height="6" rx="1.5" fill="#A3E635"/></svg></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

/** Position along a polyline for progress 0–1. */
export function along(pts: [number, number][], p: number): [number, number] | null {
  if (pts.length < 2) return null;
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let dist = seg.reduce((x, y) => x + y, 0) * Math.max(0, Math.min(1, p));
  for (let i = 0; i < seg.length; i++) {
    if (dist <= seg[i]) { const f = dist / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }
    dist -= seg[i];
  }
  return pts[pts.length - 1];
}

/** Boundary drawing with Leaflet.draw; clicking the map in "pin" mode reports a point instead. */
function DrawControl({ onPolygon, onPin, mode }: { onPolygon: (p: Polygon) => void; onPin: (latlng: [number, number]) => void; mode: 'draw' | 'pin' }) {
  const map = useMap();
  const { t } = useTranslation();
  useEffect(() => {
    if (mode !== 'draw') return;
    const items = new L.FeatureGroup().addTo(map);
    const ctl = new L.Control.Draw({
      position: 'topright',
      draw: { polygon: { allowIntersection: false, showArea: true, shapeOptions: { color: '#34D399' } }, rectangle: { shapeOptions: { color: '#34D399' } } as any, polyline: false, circle: false, marker: false, circlemarker: false },
      edit: { featureGroup: items, remove: true },
    });
    map.addControl(ctl);
    const created = (e: any) => {
      items.clearLayers();
      items.addLayer(e.layer);
      const ll = (e.layer as L.Polygon).getLatLngs()[0] as L.LatLng[];
      const ring = ll.map((x) => [x.lng, x.lat] as [number, number]);
      onPolygon({ type: 'Polygon', coordinates: [[...ring, ring[0]]] });
    };
    map.on(L.Draw.Event.CREATED, created);
    // translate the draw toolbar tooltips
    (L as any).drawLocal.draw.toolbar.buttons.polygon = t('farms.drawPolygon');
    (L as any).drawLocal.draw.toolbar.buttons.rectangle = t('farms.drawRect');
    return () => { map.off(L.Draw.Event.CREATED, created); map.removeControl(ctl); items.remove(); };
  }, [map, mode, onPolygon, t]);
  useEffect(() => {
    if (mode !== 'pin') return;
    const click = (e: L.LeafletMouseEvent) => onPin([e.latlng.lat, e.latlng.lng]);
    map.on('click', click);
    return () => { map.off('click', click); };
  }, [map, mode, onPin]);
  return null;
}
export function DrawMap({ center, polygon, pin, mode, onPolygon, onPin, satellite = true, className }: { center: [number, number]; polygon?: Polygon; pin?: [number, number]; mode: 'draw' | 'pin'; onPolygon: (p: Polygon) => void; onPin: (p: [number, number]) => void; satellite?: boolean; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={className} role="region" aria-label={t('farms.mapAria')}>
      <MapContainer center={center} zoom={17} className="h-full w-full rounded-[inherit]" scrollWheelZoom={false}>
        <Tiles satellite={satellite} />
        <DrawControl onPolygon={onPolygon} onPin={onPin} mode={mode} />
        {polygon && <LPolygon positions={toLatLngs(polygon)} pathOptions={{ color: '#34D399', weight: 3 }} />}
        {pin && <CircleMarker center={pin} radius={8} pathOptions={{ color: '#A3E635', fillOpacity: 0.9 }} />}
      </MapContainer>
    </div>
  );
}

export function DistrictMap({ points, className, satellite = true }: { points: { id: string; lat: number; lng: number; score: number; label: string; sub: string; alert?: boolean }[]; className?: string; satellite?: boolean }) {
  const { t } = useTranslation();
  const col = (s: number) => (s >= 80 ? css('healthy') : s >= 60 ? css('warning') : css('disease'));
  return (
    <div className={className} role="region" aria-label={t('admin.mapAria')}>
      <MapContainer center={[25.65, 85.25]} zoom={8} className="h-full w-full rounded-[inherit]" scrollWheelZoom={false}>
        <Tiles satellite={satellite} />
        {points.map((p) => (
          <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={p.alert ? 11 : 8} pathOptions={{ color: p.alert ? '#ffffff' : col(p.score), weight: p.alert ? 3 : 2, fillColor: col(p.score), fillOpacity: 0.85 }}>
            <Tooltip>
              <strong>{p.label}</strong>
              <br />
              {p.sub}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
