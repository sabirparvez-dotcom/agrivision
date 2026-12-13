import type { Booking, Crop, Drone, Farm, Farmer, Lang, LngLat, Operator, Scan } from '@/types';
import { rectangleAround } from '@/lib/geo';
import { rng } from '@/lib/random';
import { DEMO_PROFILE, generateScan, randomProfile, type ScanProfile } from '@/services/ai/scanGenerator';
import { priceFor, DEFAULT_RATES } from '@/services/pricing';
import { addDays, isoDate } from '@/lib/format';

export const DEMO_FARMER_ID = 'FR-01';
export const DEMO_FARM_ID = 'FM-01';

export const DISTRICTS: { name: string; center: LngLat }[] = [
  { name: 'Patna', center: [85.137, 25.594] },
  { name: 'Nalanda', center: [85.523, 25.197] },
  { name: 'Vaishali', center: [85.217, 25.686] },
  { name: 'Muzaffarpur', center: [85.39, 26.12] },
  { name: 'Bhojpur', center: [84.663, 25.556] },
  { name: 'Samastipur', center: [85.781, 25.863] },
];

// name, phone, village, district, language, [lng,lat], farms [crop, acres, label]
const PEOPLE: [string, string, string, string, Lang, LngLat, [Crop, number][]][] = [
  ['Ramesh Kumar', '9801234567', 'Rahui', 'Nalanda', 'bho', [85.5885, 25.2768], [['tomato', 2.0], ['potato', 1.2]]],
  ['Sunita Devi', '9934521876', 'Harnaut', 'Nalanda', 'hi', [85.533, 25.367], [['potato', 1.5], ['cauliflower', 0.8]]],
  ['Rajesh Yadav', '9709876543', 'Bihar Sharif', 'Nalanda', 'bho', [85.49, 25.21], [['potato', 3.0], ['brinjal', 1.0]]],
  ['Manoj Paswan', '9572345612', 'Silao', 'Nalanda', 'hi', [85.426, 25.083], [['tomato', 0.9]]],
  ['Priya Kumari', '9631209876', 'Asthawan', 'Nalanda', 'hi', [85.632, 25.229], [['tomato', 1.5], ['okra', 1.0]]],
  ['Arvind Singh', '9835012345', 'Masaurhi', 'Patna', 'en', [85.034, 25.355], [['wheat', 5.0], ['potato', 2.5]]],
  ['Sanjay Mahto', '9771234098', 'Hajipur', 'Vaishali', 'bho', [85.217, 25.69], [['cauliflower', 1.2]]],
  ['Kavita Kumari', '9608765432', 'Bidupur', 'Vaishali', 'hi', [85.33, 25.65], [['chilli', 0.6]]],
  ['Dinesh Prasad', '9431987650', 'Kanti', 'Muzaffarpur', 'hi', [85.29, 26.2], [['paddy', 4.0], ['potato', 1.8]]],
  ['Ram Babu Sahni', '9852340987', 'Mushahari', 'Muzaffarpur', 'bho', [85.4, 26.13], [['brinjal', 0.8]]],
  ['Lalita Devi', '9546789012', 'Koilwar', 'Bhojpur', 'bho', [84.795, 25.555], [['tomato', 1.0], ['paddy', 3.0]]],
  ['Vikash Kumar', '9939012876', 'Pusa', 'Samastipur', 'en', [85.675, 25.985], [['okra', 2.0], ['chilli', 0.5]]],
];

/** Farms with a recent Late Blight outbreak near Bihar Sharif (FPO alert scenario). */
const LATE_BLIGHT_FARMS = ['FM-02', 'FM-03', 'FM-05', 'FM-07', 'FM-08'];

export interface SeedData { farmers: Farmer[]; farms: Farm[]; scans: Scan[]; bookings: Booking[]; drones: Drone[]; operators: Operator[] }

export function buildSeed(now = new Date()): SeedData {
  const r = rng(2026);
  const farmers: Farmer[] = [];
  const farms: Farm[] = [];
  let fi = 0;
  PEOPLE.forEach(([name, phone, village, district, language, pos, crops], k) => {
    const id = `FR-${String(k + 1).padStart(2, '0')}`;
    const farmIds: string[] = [];
    crops.forEach(([crop, area], j) => {
      fi++;
      const fid = `FM-${String(fi).padStart(2, '0')}`;
      farmIds.push(fid);
      const center: LngLat = [pos[0] + j * 0.0032 + r.float(-0.001, 0.001), pos[1] - j * 0.0024 + r.float(-0.001, 0.001)];
      const sowing = addDays(now, -r.int(45, 95));
      farms.push({ id: fid, farmerId: id, name: `${village} – ${crop}`, crop, sowingDate: isoDate(sowing), areaAcres: area, boundary: rectangleAround(center, area, 1.6 + j * 0.2) });
    });
    farmers.push({ id, name, phone, village, district, language, farmIds });
  });

  const scans: Scan[] = [];
  const bookings: Booking[] = [];
  const addScan = (farm: Farm, profile: ScanProfile, daysAgo: number, seed: number) => {
    const at = addDays(now, -daysAgo);
    at.setHours(8 + (seed % 3), 15, 0, 0);
    const bid = `BK-${1000 + bookings.length}`;
    const s = generateScan(farm, profile, { seed, bookingId: bid, at });
    scans.push(s);
    bookings.push({
      id: bid, farmId: farm.id, service: 'scan', date: isoDate(at), slot: 'morning', price: priceFor(farm.areaAcres, 'scan', DEFAULT_RATES).total, status: 'completed', progress: 100,
      operatorId: seed % 2 ? 'OP-1' : 'OP-2', droneId: seed % 2 ? 'DR-1' : 'DR-3', createdVia: (['app', 'voice', 'fpo'] as const)[seed % 3], createdAt: addDays(at, -1).toISOString(), scanId: s.id, payment: 'pay_at_visit',
    });
    farm.lastScanId = s.id;
  };

  // demo farm: steady decline as Early Blight appears, latest = deck scenario (82)
  const demo = farms.find((f) => f.id === DEMO_FARM_ID)!;
  addScan(demo, { diseasePct: 0.6, waterPct: 10, pestPct: 0, diseaseProblem: 'early_blight', diseaseQuadrant: 'B', waterQuadrant: 'D' }, 84, 11);
  addScan(demo, { diseasePct: 1.8, waterPct: 12, pestPct: 1.2, diseaseProblem: 'early_blight', pestProblem: 'aphids', diseaseQuadrant: 'B', waterQuadrant: 'D', pestQuadrant: 'C' }, 56, 12);
  addScan(demo, { diseasePct: 3.6, waterPct: 15, pestPct: 0, diseaseProblem: 'early_blight', diseaseQuadrant: 'B', waterQuadrant: 'D' }, 28, 13);
  addScan(demo, DEMO_PROFILE, 1, 14);

  // 36 more scans across the other 19 farms (2 each, two get one) — latest within the last 3 weeks
  let seed = 100;
  farms.filter((f) => f.id !== DEMO_FARM_ID).forEach((f, k) => {
    const blight = LATE_BLIGHT_FARMS.includes(f.id);
    const count = k < 17 ? 2 : 1;
    const improving = !blight && k % 3 === 0;
    for (let i = 0; i < count; i++) {
      const latest = i === count - 1;
      const days = latest ? (blight ? r.int(1, 8) : r.int(3, 20)) : r.int(40, 85);
      let p = randomProfile(f.crop, seed, latest && !improving ? (blight ? 'high' : 'medium') : improving && latest ? 'low' : 'medium');
      if (blight && latest) p = { ...p, diseasePct: Math.round(r.float(6, 12) * 10) / 10, diseaseProblem: 'late_blight' };
      addScan(f, p, days, seed++);
    }
  });

  const drones: Drone[] = [
    { id: 'DR-1', name: 'Kisan Eye 1', model: 'AV-Scout X4 · RGB + multispectral', batteryPct: 92, status: 'available', lastService: isoDate(addDays(now, -21)), nextService: isoDate(addDays(now, 39)) },
    { id: 'DR-2', name: 'Kisan Spray 1', model: 'AV-Spray T10 · 10 L tank', batteryPct: 46, status: 'charging', lastService: isoDate(addDays(now, -12)), nextService: isoDate(addDays(now, 48)) },
    { id: 'DR-3', name: 'Kisan Eye 2', model: 'AV-Scout X4 · RGB', batteryPct: 18, status: 'maintenance', lastService: isoDate(addDays(now, -64)), nextService: isoDate(addDays(now, 1)) },
  ];
  const operators: Operator[] = [
    { id: 'OP-1', name: 'Amit Kumar', droneId: 'DR-1', rating: 4.8, phone: '9905512345' },
    { id: 'OP-2', name: 'Rohit Singh', droneId: 'DR-2', rating: 4.6, phone: '9973312876' },
  ];

  // today's job queue for the operator
  const today = isoDate(now);
  const q = (farmId: string, service: Booking['service'], slot: Booking['slot'], status: Booking['status'], via: Booking['createdVia']) => {
    const f = farms.find((x) => x.id === farmId)!;
    bookings.push({ id: `BK-${1000 + bookings.length}`, farmId, service, date: today, slot, price: priceFor(f.areaAcres, service, DEFAULT_RATES).total, status, progress: 0, createdVia: via, createdAt: addDays(now, -1).toISOString(), payment: 'pay_at_visit', ...(status === 'assigned' ? { operatorId: 'OP-1', droneId: 'DR-1' } : {}) });
  };
  q('FM-03', 'scan', 'morning', 'booked', 'fpo');
  q('FM-18', 'scan_treat', 'afternoon', 'assigned', 'app');
  q('FM-14', 'scan', 'evening', 'booked', 'voice');
  return { farmers, farms, scans, bookings, drones, operators };
}
