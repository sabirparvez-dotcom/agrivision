import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import type { Scan } from '@/types';
import { Sheet, Button } from '@/components/ui';
import { HealthRing, ZoneChip } from '@/components/viz';
import { healthLabel } from '@/services/ai/health';
import { speak } from '@/services/voice/speech';
import { useStore } from '@/store';

/** "Every number explained": the score in simple words, with the formula. */
export function HealthExplain({ open, onClose, scan }: { open: boolean; onClose: () => void; scan: Scan }) {
  const { t, i18n } = useTranslation();
  const voice = useStore((s) => s.settings.voice);
  const s = scan.summary;
  const text = t('explain.body', { score: scan.healthScore, label: t(`health.label.${healthLabel(scan.healthScore)}`), healthy: s.healthyPct, disease: s.diseasePct, water: s.waterStressPct });
  return (
    <Sheet open={open} onClose={onClose} title={t('explain.title')}>
      <div className="space-y-4">
        <div className="flex justify-center"><HealthRing score={scan.healthScore} size={130} /></div>
        <p className="text-base leading-relaxed">{text}</p>
        <div className="flex flex-wrap gap-2">
          <ZoneChip type="healthy" pct={s.healthyPct} />
          <ZoneChip type="disease" pct={s.diseasePct} />
          <ZoneChip type="water" pct={s.waterStressPct} />
          {s.pestPct > 0 && <ZoneChip type="pest" pct={s.pestPct} />}
        </div>
        <div className="rounded-xl bg-surface-2 p-3 text-sm text-muted">
          <p className="font-semibold text-text">{t('explain.howTitle')}</p>
          <p className="tnum">{t('explain.formula', { d: s.diseasePct, p: s.pestPct, w: s.waterStressPct, score: scan.healthScore })}</p>
          <p className="mt-1">{t('explain.bands')}</p>
        </div>
        <Button variant="secondary" icon={Volume2} className="w-full" onClick={() => speak(text, i18n.language as never, voice)}>{t('common.listen')}</Button>
      </div>
    </Sheet>
  );
}
