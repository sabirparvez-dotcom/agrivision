import type { Rates, Service } from '@/types';
export const DEFAULT_RATES: Rates = { scan: 400, scan_treat: 900, spray: 600, fpoDiscountPct: 15, fpoMinFarms: 5 }; // SAMPLE ₹ per acre
export const priceFor = (acres: number, service: Service, rates: Rates, bulkFarms = 1) => {
  const base = acres * rates[service];
  const discount = bulkFarms >= rates.fpoMinFarms ? (base * rates.fpoDiscountPct) / 100 : 0;
  return { base: Math.round(base), discount: Math.round(discount), total: Math.round(base - discount) };
};
