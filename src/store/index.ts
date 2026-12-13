import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Booking, Farm, Farmer, Lang, Notification, Rates, Role, Scan, SentAlert, Service, Slot, Thresholds, Drone, Operator } from '@/types';
import { buildSeed, DEMO_FARM_ID, DEMO_FARMER_ID } from '@/data/seed';
import { DEFAULT_RATES, priceFor } from '@/services/pricing';
import { DEFAULT_THRESHOLDS } from '@/services/weather/safety';
import { DEMO_FOLLOWUP_PROFILE, DEMO_PROFILE, generateScan, randomProfile } from '@/services/ai/scanGenerator';
import { treatedShare } from '@/services/ai/health';
import { M2_PER_ACRE } from '@/lib/geo';
import { hashStr, uid } from '@/lib/random';
import type { MockScenario } from '@/services/weather';

export type Theme = 'dark' | 'light';
export interface Settings {
  lang: Lang; theme: Theme; voice: boolean; textSize: 'md' | 'lg'; aiMode: 'mock' | 'api'; apiBase: string;
  weatherMode: 'live' | 'mock'; mockScenario: MockScenario; thresholds: Thresholds; rates: Rates;
}
/** Mission timeline (ms): drone on the way → scanning → AI analysing. Spray: on the way → spraying. */
export const MISSION = { enRoute: 2500, scan: 12000, analyse: 3000, spray: 8000 };

interface Mission { bookingId: string; startedAt: number; kind: 'scan' | 'spray' }
interface State {
  farmers: Farmer[]; farms: Farm[]; scans: Scan[]; bookings: Booking[]; drones: Drone[]; operators: Operator[];
  notifications: Notification[]; sentAlerts: SentAlert[]; missions: Mission[];
  settings: Settings;
  session: { role: Role; onboarded: boolean; farmerId: string; farmId: string };
  // actions
  setRole: (r: Role) => void;
  setSettings: (p: Partial<Settings>) => void;
  completeOnboarding: (p: { name: string; village: string; phone: string }) => void;
  logout: () => void;
  selectFarm: (id: string) => void;
  addFarm: (f: Omit<Farm, 'id' | 'farmerId'>) => string;
  createBooking: (p: { farmId: string; service: Service; date: string; slot: Slot; via: Booking['createdVia']; payment: Booking['payment']; bulkFarms?: number }) => Booking;
  acceptBooking: (id: string, operatorId?: string) => void;
  rescheduleBooking: (id: string, date: string, slot: Slot) => void;
  startMission: (id: string, kind?: 'scan' | 'spray') => void;
  tickMissions: () => void;
  runFollowUp: (farmId: string) => Scan | null;
  addUploadedScan: (s: Scan) => void;
  notify: (role: Role, key: string, params?: Notification['params'], link?: string) => void;
  markRead: (role: Role) => void;
  sendAlert: (a: Omit<SentAlert, 'id' | 'at'>) => void;
  resetDemo: () => void;
}

const isMobile = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
const defaultSettings = (): Settings => ({
  lang: 'en', theme: isMobile() ? 'light' : 'dark', voice: true, textSize: 'md', aiMode: 'mock', apiBase: 'http://localhost:8000/api',
  weatherMode: 'live', mockScenario: 'auto', thresholds: DEFAULT_THRESHOLDS, rates: DEFAULT_RATES,
});
const fresh = () => ({ ...buildSeed(), notifications: [] as Notification[], sentAlerts: [] as SentAlert[], missions: [] as Mission[] });

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      settings: defaultSettings(),
      session: { role: 'farmer', onboarded: false, farmerId: DEMO_FARMER_ID, farmId: DEMO_FARM_ID },

      setRole: (role) => set((s) => ({ session: { ...s.session, role } })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      completeOnboarding: ({ name, village, phone }) =>
        set((s) => ({
          session: { ...s.session, onboarded: true },
          farmers: s.farmers.map((f) => (f.id === s.session.farmerId ? { ...f, name: name || f.name, village: village || f.village, phone: phone || f.phone, language: s.settings.lang } : f)),
        })),
      logout: () => set((s) => ({ session: { ...s.session, onboarded: false } })),
      selectFarm: (id) => set((s) => ({ session: { ...s.session, farmId: id } })),
      addFarm: (f) => {
        const id = `FM-${String(get().farms.length + 1).padStart(2, '0')}-${uid('N').slice(-4)}`;
        const farmerId = get().session.farmerId;
        set((s) => ({
          farms: [...s.farms, { ...f, id, farmerId }],
          farmers: s.farmers.map((x) => (x.id === farmerId ? { ...x, farmIds: [...x.farmIds, id] } : x)),
          session: { ...s.session, farmId: id },
        }));
        return id;
      },
      createBooking: ({ farmId, service, date, slot, via, payment, bulkFarms }) => {
        const farm = get().farms.find((f) => f.id === farmId)!;
        const b: Booking = {
          id: `BK-${2000 + get().bookings.length}`, farmId, service, date, slot, price: priceFor(farm.areaAcres, service, get().settings.rates, bulkFarms).total,
          status: 'booked', progress: 0, createdVia: via, createdAt: new Date().toISOString(), payment,
        };
        set((s) => ({ bookings: [...s.bookings, b] }));
        get().notify('operator', 'notif.newJob', { id: b.id, farm: farm.name }, '/operator');
        return b;
      },
      acceptBooking: (id, operatorId = 'OP-1') => {
        const op = get().operators.find((o) => o.id === operatorId)!;
        set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, status: 'assigned', operatorId, droneId: op.droneId } : b)) }));
        get().notify('farmer', 'notif.assigned', { id, name: op.name }, `/farmer/track/${id}`);
      },
      rescheduleBooking: (id, date, slot) => set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, date, slot } : b)) })),
      startMission: (id, kind = 'scan') => {
        const b = get().bookings.find((x) => x.id === id);
        if (!b) return;
        const droneId = b.droneId ?? 'DR-1';
        set((s) => ({
          missions: [...s.missions.filter((m) => m.bookingId !== id), { bookingId: id, startedAt: Date.now(), kind }],
          bookings: s.bookings.map((x) => (x.id === id ? { ...x, status: 'en_route', progress: 0, droneId, operatorId: x.operatorId ?? 'OP-1' } : x)),
          drones: s.drones.map((d) => (d.id === droneId ? { ...d, status: 'in_mission' } : d)),
        }));
        get().notify('farmer', 'notif.onTheWay', { id }, `/farmer/track/${id}`);
      },
      tickMissions: () => {
        const now = Date.now();
        const { missions } = get();
        if (!missions.length) return;
        for (const m of missions) {
          const b = get().bookings.find((x) => x.id === m.bookingId);
          if (!b) continue;
          const t = now - m.startedAt;
          if (m.kind === 'spray') {
            if (t < MISSION.enRoute) continue;
            if (t < MISSION.enRoute + MISSION.spray) {
              const progress = Math.round(((t - MISSION.enRoute) / MISSION.spray) * 100);
              set((s) => ({ bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, status: 'spraying', progress } : x)) }));
              continue;
            }
            set((s) => ({
              missions: s.missions.filter((x) => x.bookingId !== b.id),
              bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, status: 'completed', progress: 100 } : x)),
              drones: s.drones.map((d) => (d.id === b.droneId ? { ...d, status: 'available', batteryPct: Math.max(20, d.batteryPct - 22) } : d)),
            }));
            get().notify('farmer', 'notif.sprayDone', { id: b.id }, '/farmer/history');
            continue;
          }
          if (t < MISSION.enRoute) continue;
          if (t < MISSION.enRoute + MISSION.scan) {
            const progress = Math.round(((t - MISSION.enRoute) / MISSION.scan) * 100);
            set((s) => ({ bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, status: 'scanning', progress } : x)) }));
            continue;
          }
          if (t < MISSION.enRoute + MISSION.scan + MISSION.analyse) {
            if (b.status !== 'analysing') set((s) => ({ bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, status: 'analysing', progress: 100 } : x)) }));
            continue;
          }
          // done → generate the scan from the (mock) AI
          const farm = get().farms.find((f) => f.id === b.farmId)!;
          const profile = farm.id === DEMO_FARM_ID ? DEMO_PROFILE : randomProfile(farm.crop, hashStr(b.id));
          const scan = generateScan(farm, profile, { seed: farm.id === DEMO_FARM_ID ? 14 : hashStr(b.id), bookingId: b.id });
          set((s) => ({
            missions: s.missions.filter((x) => x.bookingId !== b.id),
            scans: [...s.scans, scan],
            farms: s.farms.map((f) => (f.id === farm.id ? { ...f, lastScanId: scan.id } : f)),
            bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, status: 'report_ready', progress: 100, scanId: scan.id, treatedAreaM2: treatedShare(scan.grid, scan.cells) * farm.areaAcres * M2_PER_ACRE } : x)),
            drones: s.drones.map((d) => (d.id === b.droneId ? { ...d, status: 'available', batteryPct: Math.max(20, d.batteryPct - 18) } : d)),
          }));
          get().notify('farmer', 'notif.reportReady', { farm: farm.name, score: scan.healthScore }, `/farmer/map/${farm.id}`);
          get().notify('admin', 'notif.adminScan', { farm: farm.name, score: scan.healthScore }, '/admin');
        }
      },
      runFollowUp: (farmId) => {
        const farm = get().farms.find((f) => f.id === farmId);
        if (!farm) return null;
        const profile = farm.id === DEMO_FARM_ID ? DEMO_FOLLOWUP_PROFILE : { ...randomProfile(farm.crop, hashStr(farmId + 'fu'), 'low'), pestPct: 0 };
        const scan = generateScan(farm, profile, { seed: hashStr(farmId + get().scans.length), kind: 'followup' });
        set((s) => ({
          scans: [...s.scans, scan],
          farms: s.farms.map((f) => (f.id === farmId ? { ...f, lastScanId: scan.id } : f)),
          bookings: s.bookings.map((b) => (b.farmId === farmId && b.service === 'spray' && b.status !== 'completed' ? { ...b, status: 'completed', progress: 100 } : b)),
        }));
        get().notify('farmer', 'notif.followup', { farm: farm.name, score: scan.healthScore }, '/farmer/history');
        return scan;
      },
      addUploadedScan: (scan) => set((s) => ({ scans: [...s.scans, scan], farms: s.farms.map((f) => (f.id === scan.farmId ? { ...f, lastScanId: scan.id } : f)) })),
      notify: (role, key, params, link) => set((s) => ({ notifications: [{ id: uid('N'), role, key, params, link, at: new Date().toISOString(), read: false }, ...s.notifications].slice(0, 60) })),
      markRead: (role) => set((s) => ({ notifications: s.notifications.map((n) => (n.role === role ? { ...n, read: true } : n)) })),
      sendAlert: (a) => set((s) => ({ sentAlerts: [{ ...a, id: uid('AL'), at: new Date().toISOString() }, ...s.sentAlerts] })),
      resetDemo: () => set((s) => ({ ...fresh(), session: { ...s.session, farmId: DEMO_FARM_ID, farmerId: DEMO_FARMER_ID } })),
    }),
    { name: 'agrivision-v1', version: 1 },
  ),
);

// selectors
export const useFarmer = () => useStore((s) => s.farmers.find((f) => f.id === s.session.farmerId)!);
export const useMyFarms = () => {
  const farmerId = useStore((s) => s.session.farmerId);
  const farms = useStore((s) => s.farms);
  return farms.filter((f) => f.farmerId === farmerId);
};
export const scanById = (scans: Scan[], id?: string) => scans.find((s) => s.id === id);
export const farmScans = (scans: Scan[], farmId: string) => scans.filter((s) => s.farmId === farmId).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
