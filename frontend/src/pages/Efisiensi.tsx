import React, { useEffect, useState } from 'react';
import {
  Code2,
  Cpu,
  Database,
  HardDrive,
  Layers,
  Minimize2,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import { Badge, Card, Section } from '../components/ui';
import { fmtNum } from '../format';
import type { EfficiencyData } from '../types';

const DECISION_ICONS = [Cpu, Zap, Layers, Minimize2, HardDrive, Database, Code2];

export default function Efisiensi() {
  const [data, setData] = useState<EfficiencyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .efficiency()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat metrik efisiensi.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="py-16 text-xs text-muted">Memuat metrik efisiensi…</div>;
  if (error || !data) return <div className="py-8 text-sm text-brick">{error ?? 'Data tidak tersedia.'}</div>;

  const gzipRatio = Math.max(4, Math.min(100, (data.transfer.gzip_bytes / Math.max(data.transfer.raw_bytes, 1)) * 100));

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
          Hemat Energi & Efisiensi AI
        </h1>
        <p className="text-xs text-muted mt-1">
          Pengukuran nyata ukuran model AI, kecepatan proses tanpa GPU, hemat kuota GZip, dan keputusan desain ramah lingkungan.
        </p>
      </div>

      {/* Plain-language summary callout */}
      <Card className="p-5 bg-sand/55 border-pine/20 space-y-1.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-pine">
          Penjelasan Singkat untuk Awam
        </div>
        <p className="text-sm text-ink leading-relaxed">
          AI di OrganiQ Vita sengaja dirancang sangat ringan — ukuran 4 modelnya hanya{' '}
          <strong className="font-mono">{fmtNum(data.total_model_size_kb, 1)} KB</strong> (lebih kecil dari 1 foto kamera HP)
          dan bisa berjalan cepat di laptop/server biasa tanpa kartu grafis GPU mahal. Hasilnya: lebih hemat listrik,
          lebih hemat kuota internet, dan lebih ramah lingkungan.
        </p>
      </Card>

      {/* Top 3 visual scorecards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-muted">Total ukuran 4 model AI</div>
              <div className="font-serif text-3xl font-medium text-ink mt-1 tabular-nums">
                {fmtNum(data.total_model_size_kb, 1)}{' '}
                <span className="font-mono text-sm font-normal text-muted">KB</span>
              </div>
            </div>
            <span className="w-9 h-9 rounded-lg bg-moss-soft flex items-center justify-center">
              <HardDrive className="w-4 h-4 text-moss" />
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="h-2 rounded bg-sand overflow-hidden">
              <div className="h-full bg-moss rounded" style={{ width: '4%' }} />
            </div>
            <p className="text-muted">
              Kompresi <span className="font-mono text-ink">{data.compression}</span> · dibanding ±450 MB model GPU (ilustratif).
            </p>
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-muted">Hemat kuota data (GZip)</div>
              <div className="font-serif text-3xl font-medium text-moss mt-1 tabular-nums">
                −{fmtNum(data.transfer.reduction_pct, 1)}%
              </div>
            </div>
            <span className="w-9 h-9 rounded-lg bg-moss-soft flex items-center justify-center">
              <Minimize2 className="w-4 h-4 text-moss" />
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-muted">
                <span>Mentah</span>
                <span>{fmtNum(data.transfer.raw_bytes)} B</span>
              </div>
              <div className="h-1.5 rounded bg-sand overflow-hidden">
                <div className="h-full bg-ink/30 rounded" style={{ width: '100%' }} />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-moss">
                <span>GZip (lv 6)</span>
                <span>{fmtNum(data.transfer.gzip_bytes)} B</span>
              </div>
              <div className="h-1.5 rounded bg-sand overflow-hidden">
                <div className="h-full bg-moss rounded" style={{ width: `${gzipRatio}%` }} />
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-muted">Kecepatan analisis AI</div>
              <div className="font-serif text-3xl font-medium text-ink mt-1 tabular-nums">
                {fmtNum(data.inference.avg_latency_ms, 2)}{' '}
                <span className="font-mono text-sm font-normal text-muted">ms</span>
              </div>
            </div>
            <span className="w-9 h-9 rounded-lg bg-sand flex items-center justify-center">
              <Zap className="w-4 h-4 text-pine" />
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-line text-xs">
            <div>
              <dt className="text-muted">Energi / panggilan</dt>
              <dd className="font-mono tabular-nums font-medium text-ink">{fmtNum(data.inference.avg_energy_mwh, 4)} mWh</dd>
            </div>
            <div>
              <dt className="text-muted">Cache hit rate</dt>
              <dd className="font-mono tabular-nums font-medium text-ink">
                {fmtNum(data.cache.hit_rate_pct, 1)}% ({data.cache.cache_hits}/{data.cache.total_requests})
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Models Table */}
      <Section
        title="Model yang digunakan"
        description={`Dilatih pada ${fmtNum(data.dataset_samples)} sampel sintetis deterministik · total waktu latih ${fmtNum(data.total_train_time_ms, 1)} ms.`}
      >
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-linen/60 text-xs uppercase tracking-wide text-muted">
                <th className="py-3 px-4 font-medium">Model</th>
                <th className="py-3 px-3 font-medium">Algoritma</th>
                <th className="py-3 px-3 font-medium text-right">Ukuran</th>
                <th className="py-3 px-3 font-medium text-right">Waktu latih</th>
                <th className="py-3 px-4 font-medium">Metrik evaluasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {data.models.map((m) => (
                <tr key={m.key}>
                  <td className="py-3 px-4 font-medium text-ink">{m.name}</td>
                  <td className="py-3 px-3 text-xs text-muted">{m.algorithm}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">{fmtNum(m.size_kb, 1)} KB</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">{fmtNum(m.train_time_ms, 1)} ms</td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-ink">{m.metric_label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </Section>

      {/* Illustrative comparison */}
      <Section
        title="Perbandingan ilustratif"
        description={data.inference.assumption_note}
      >
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-linen/60 text-xs uppercase tracking-wide text-muted">
                <th className="py-3 px-4 font-medium">Pendekatan</th>
                <th className="py-3 px-3 font-medium">Perangkat</th>
                <th className="py-3 px-3 font-medium text-right">Latensi</th>
                <th className="py-3 px-3 font-medium text-right">Ukuran model</th>
                <th className="py-3 px-3 font-medium text-right">Energi</th>
                <th className="py-3 px-3 font-medium text-right">Emisi</th>
                <th className="py-3 px-4 font-medium">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {data.comparison_illustrative.map((row, idx) => (
                <tr key={row.label} className={idx === 0 ? 'bg-moss-soft/35' : ''}>
                  <td className="py-3 px-4 font-medium text-ink">
                    {row.label}{' '}
                    {idx === 0 && <Badge tone="moss" className="ml-1">Aktif</Badge>}
                  </td>
                  <td className="py-3 px-3 text-xs text-muted">{row.device}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{fmtNum(row.latency_ms, 1)} ms</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{row.model_size}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{fmtNum(row.energy_mwh, 4)} mWh</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{fmtNum(row.co2_mg, 4)} mg CO₂e</td>
                  <td className="py-3 px-4 text-xs text-muted">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </Section>

      {/* Design decisions */}
      <Section title="Keputusan desain hemat energi">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.design_decisions.map((item, idx) => {
            const Icon = DECISION_ICONS[idx % DECISION_ICONS.length];
            return (
              <Card key={idx} className="p-4 flex items-start gap-3">
                <span className="w-8 h-8 rounded-lg bg-sand flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-pine" />
                </span>
                <p className="text-sm text-ink leading-relaxed">{item}</p>
              </Card>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
