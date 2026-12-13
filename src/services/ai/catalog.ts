import type { Crop, Problem, ZoneType } from '@/types';

export const CROPS: Crop[] = ['tomato', 'potato', 'cauliflower', 'brinjal', 'okra', 'chilli', 'paddy', 'wheat'];

/** Problems the mock model can report for each crop (spec §8). Water stress and nitrogen deficiency apply to every crop. */
export const CROP_PROBLEMS: Record<Crop, Problem[]> = {
  tomato: ['early_blight', 'late_blight', 'leaf_curl', 'fruit_borer', 'aphids'],
  potato: ['late_blight', 'early_blight', 'aphids'],
  brinjal: ['shoot_fruit_borer', 'aphids'],
  okra: ['yellow_vein_mosaic', 'aphids'],
  cauliflower: ['black_rot', 'diamondback_moth'],
  chilli: ['leaf_curl', 'aphids', 'nitrogen_deficiency'],
  paddy: ['nitrogen_deficiency'],
  wheat: ['nitrogen_deficiency', 'aphids'],
};

export const PROBLEM_TYPE: Record<Problem, ZoneType> = {
  early_blight: 'disease', late_blight: 'disease', leaf_curl: 'disease', yellow_vein_mosaic: 'disease', black_rot: 'disease',
  fruit_borer: 'pest', aphids: 'pest', diamondback_moth: 'pest', shoot_fruit_borer: 'pest',
  water_stress: 'water', nitrogen_deficiency: 'disease',
};

/** Sample treatment library. Chemical product names stay in Latin script (as on labels); the organic option text is the
 *  i18n key treatOrg.<problem> and the advice is treat.<problem>.what. `organic` below is the English reference only.
 *  Doses are SAMPLE values for a prototype — the UI always says to confirm with the local agri officer / KVK. */
export interface TreatmentSpec { organic: string; chemical: string | null; dosePerLitre: string; costPerAcre: number; litresPerAcre: number; actWithinDays: number }
export const TREATMENTS: Record<Problem, TreatmentSpec> = {
  early_blight: { organic: 'Neem oil 1500 ppm', chemical: 'Mancozeb 75% WP', dosePerLitre: '5 ml (neem) · 2.5 g (Mancozeb)', costPerAcre: 1450, litresPerAcre: 10, actWithinDays: 3 },
  late_blight: { organic: 'Bordeaux mixture 1%', chemical: 'Metalaxyl 8% + Mancozeb 64% WP', dosePerLitre: '10 g (Bordeaux) · 2 g (Metalaxyl+Mancozeb)', costPerAcre: 1800, litresPerAcre: 10, actWithinDays: 2 },
  leaf_curl: { organic: 'Neem oil + yellow sticky traps', chemical: 'Imidacloprid 17.8% SL (whitefly)', dosePerLitre: '5 ml (neem) · 0.3 ml (Imidacloprid)', costPerAcre: 1250, litresPerAcre: 10, actWithinDays: 4 },
  fruit_borer: { organic: 'Bt (Bacillus thuringiensis) + pheromone traps', chemical: 'Emamectin benzoate 5% SG', dosePerLitre: '2 g (Bt) · 0.4 g (Emamectin)', costPerAcre: 1600, litresPerAcre: 10, actWithinDays: 3 },
  aphids: { organic: 'Neem oil or mild soap solution', chemical: 'Thiamethoxam 25% WG', dosePerLitre: '5 ml (neem) · 0.25 g (Thiamethoxam)', costPerAcre: 950, litresPerAcre: 10, actWithinDays: 5 },
  water_stress: { organic: 'Targeted irrigation + mulching', chemical: null, dosePerLitre: '25–30 mm', costPerAcre: 400, litresPerAcre: 0, actWithinDays: 2 },
  nitrogen_deficiency: { organic: 'Vermicompost / jeevamrut', chemical: 'Urea 2% foliar spray', dosePerLitre: '20 g (urea)', costPerAcre: 700, litresPerAcre: 10, actWithinDays: 7 },
  yellow_vein_mosaic: { organic: 'Remove infected plants + neem oil + yellow traps', chemical: 'Thiamethoxam 25% WG (whitefly)', dosePerLitre: '5 ml (neem) · 0.25 g (Thiamethoxam)', costPerAcre: 1100, litresPerAcre: 10, actWithinDays: 3 },
  black_rot: { organic: 'Remove infected leaves + Bordeaux mixture 1%', chemical: 'Copper oxychloride 50% WP', dosePerLitre: '10 g (Bordeaux) · 3 g (Copper oxychloride)', costPerAcre: 1300, litresPerAcre: 10, actWithinDays: 3 },
  diamondback_moth: { organic: 'Bt + pheromone traps', chemical: 'Spinosad 45% SC', dosePerLitre: '2 g (Bt) · 0.3 ml (Spinosad)', costPerAcre: 1500, litresPerAcre: 10, actWithinDays: 3 },
  shoot_fruit_borer: { organic: 'Cut and destroy affected shoots + pheromone traps', chemical: 'Emamectin benzoate 5% SG', dosePerLitre: '0.4 g (Emamectin)', costPerAcre: 1600, litresPerAcre: 10, actWithinDays: 3 },
};
