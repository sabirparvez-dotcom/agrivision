export type Lang = 'en' | 'hi' | 'bho';
export type Role = 'farmer' | 'operator' | 'admin';
export type Crop = 'tomato' | 'potato' | 'cauliflower' | 'brinjal' | 'okra' | 'chilli' | 'paddy' | 'wheat';
export type ZoneType = 'healthy' | 'disease' | 'water' | 'pest';
export type Severity = 'low' | 'medium' | 'high';
export type Service = 'scan' | 'scan_treat' | 'spray';
export type BookingStatus = 'booked' | 'assigned' | 'en_route' | 'scanning' | 'analysing' | 'report_ready' | 'spraying' | 'completed' | 'cancelled';
export type Slot = 'morning' | 'afternoon' | 'evening';
export type Problem =
  | 'early_blight' | 'late_blight' | 'leaf_curl' | 'fruit_borer' | 'aphids' | 'water_stress' | 'nitrogen_deficiency'
  | 'yellow_vein_mosaic' | 'black_rot' | 'diamondback_moth' | 'shoot_fruit_borer';

export type LngLat = [number, number]; // [lng, lat] as in GeoJSON
export interface Polygon { type: 'Polygon'; coordinates: LngLat[][] }

export interface Farmer { id: string; name: string; phone: string; village: string; district: string; language: Lang; farmIds: string[] }
export interface Farm { id: string; farmerId: string; name: string; crop: Crop; sowingDate: string; areaAcres: number; boundary: Polygon; lastScanId?: string }

/** Cell states of the scan grid: bit flags so a cell can be both diseased and water-stressed. */
export const CELL = { DISEASE: 1, WATER: 2, PEST: 4 } as const;

export interface Grid { cols: number; rows: number; bbox: [number, number, number, number]; inside: boolean[] } // bbox = [minLng, minLat, maxLng, maxLat]
export interface Zone { id: string; label: string; type: ZoneType; problem?: Problem; cellIdx: number[]; areaM2: number; severity: Severity; confidence: number; detectionIds: string[] }
export interface Detection { id: string; imageId: string; imageUrl: string; bbox: [number, number, number, number]; crop: Crop; problem: Problem; confidence: number; severity: Severity; zoneLabel: string; areaM2: number }
export interface Scan {
  id: string; farmId: string; bookingId?: string; startedAt: string; completedAt: string; kind: 'scan' | 'followup';
  grid: Grid; cells: number[]; healthScore: number; zones: Zone[]; detections: Detection[]; imageIds: string[];
  summary: { healthyPct: number; diseasePct: number; waterStressPct: number; pestPct: number };
}
export interface Booking {
  id: string; farmId: string; service: Service; date: string; slot: Slot; price: number; status: BookingStatus; progress: number;
  operatorId?: string; droneId?: string; createdVia: 'voice' | 'app' | 'fpo'; createdAt: string; scanId?: string; payment: 'upi' | 'pay_at_visit'; treatedAreaM2?: number;
}
export interface Drone { id: string; name: string; model: string; batteryPct: number; status: 'available' | 'in_mission' | 'charging' | 'maintenance'; lastService: string; nextService: string }
export interface Operator { id: string; name: string; droneId: string; rating: number; phone: string }
export interface WeatherNow { windKmh: number; gustKmh: number; rainProb6h: number; tempC: number; humidity: number; source: 'live' | 'mock'; fetchedAt: string }
export interface HourForecast { time: string; windKmh: number; rainProb: number; tempC: number; humidity: number }
export interface Notification { id: string; role: Role; key: string; params?: Record<string, string | number>; link?: string; at: string; read: boolean }
export interface SentAlert { id: string; channel: 'sms' | 'whatsapp'; clusterKey: string; recipients: number; at: string }
export interface Thresholds { unsafeRain: number; unsafeWind: number; unsafeTemp: number; cautionRain: number; cautionWind: number; cautionTemp: number; cautionHumidity: number }
export interface Rates { scan: number; scan_treat: number; spray: number; fpoDiscountPct: number; fpoMinFarms: number }
