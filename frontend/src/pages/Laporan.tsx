import React, { useCallback, useEffect, useState } from 'react';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { Badge, Button, Card, Select, StatusDot, pestTone, soilTone } from '../components/ui';
import { fmtDate, fmtDateTime, fmtMonth, fmtNum } from '../format';
import type { ReportData } from '../types';

export default function Laporan() {
  const [month, setMonth] = useState<string>('');
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (m?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.report(m || undefined);
      setData(res);
      if (!m) setMonth(res.month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleMonthChange = (next: string) => {
    setMonth(next);
    load(next);
  };

  if (loading && !data) return <div className="py-16 text-xs text-muted">Menyusun laporan…</div>;
  if (error || !data) return <div className="py-8 text-sm text-brick">{error ?? 'Laporan tidak tersedia.'}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Laporan Bulanan
          </h1>
          <p className="text-xs text-muted mt-1">
            Ringkasan siap cetak PDF atau ekspor jejak audit CSV untuk pemeriksaan Lembaga Sertifikasi Organik.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <Select value={month} onChange={(e) => handleMonthChange(e.target.value)}>
              {data.available_months.map((m) => (
                <option key={m} value={m}>{fmtMonth(m)}</option>
              ))}
            </Select>
          </div>
          <Button onClick={() => api.downloadFile('/api/logs/export-csv', 'jejak_audit_sni6729_organiq_vita.csv')}>
            <Download className="w-3.5 h-3.5" /> Ekspor CSV
          </Button>
          <Button variant="primary" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" /> Cetak / PDF
          </Button>
        </div>
      </div>

      {/* Editorial printable report */}
      <Card className="p-6 sm:p-10 space-y-8 print-sheet">
        <header className="pb-5 border-b border-line flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-moss font-semibold">
              Laporan Bulanan · SNI 6729:2016
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink mt-1">
              {data.farm.name}
            </h2>
            <p className="text-xs text-muted mt-1">
              Periode {fmtMonth(data.month)} · {data.farm.location} · ±{fmtNum(data.farm.elevation_m)} mdpl
            </p>
          </div>
          <p className="text-xs text-muted font-mono tabular-nums">
            Dibuat {fmtDateTime(data.generated_at)}
          </p>
        </header>

        {/* 1. Ringkasan */}
        <section className="space-y-3 print-section">
          <h3 className="font-serif text-lg font-medium text-ink">1. Ringkasan kebun</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg bg-linen p-3.5 border border-line">
              <div className="text-xs text-muted">Blok aktif</div>
              <div className="font-serif text-2xl font-medium text-ink mt-0.5 tabular-nums">{data.summary.total_blocks}</div>
            </div>
            <div className="rounded-lg bg-linen p-3.5 border border-line">
              <div className="text-xs text-muted">Perlu tindakan</div>
              <div className="font-serif text-2xl font-medium text-ochre mt-0.5 tabular-nums">{data.summary.need_action_count}</div>
            </div>
            <div className="rounded-lg bg-linen p-3.5 border border-line">
              <div className="text-xs text-muted">Total panen</div>
              <div className="font-serif text-2xl font-medium text-ink mt-0.5 tabular-nums">{fmtNum(data.total_harvest_kg, 0)} kg</div>
            </div>
            <div className="rounded-lg bg-linen p-3.5 border border-line">
              <div className="text-xs text-muted">Kompos siap</div>
              <div className="font-serif text-2xl font-medium text-moss mt-0.5">{data.summary.ready_compost_code}</div>
            </div>
          </div>
        </section>

        {/* 2. Panen per tanaman */}
        <section className="space-y-3 print-section">
          <h3 className="font-serif text-lg font-medium text-ink">2. Hasil panen per tanaman</h3>
          {data.harvest_by_crop.length === 0 ? (
            <p className="text-xs text-muted">Belum ada catatan panen pada bulan ini.</p>
          ) : (
            <div className="h-[220px] w-full rounded-lg border border-line bg-linen/40 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.harvest_by_crop} margin={{ top: 10, right: 16, bottom: 4, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="#E3DED3" strokeDasharray="3 3" />
                  <XAxis dataKey="crop" tick={{ fontSize: 12, fill: '#68645D' }} axisLine={{ stroke: '#E3DED3' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#68645D', fontFamily: 'IBM Plex Mono, monospace' }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E3DED3',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`${fmtNum(val, 0)} kg`, 'Panen']}
                  />
                  <Bar dataKey="kg" fill="#3E6234" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 3. Kepatuhan SNI 6729 */}
        <section className="space-y-3 print-section">
          <h3 className="font-serif text-lg font-medium text-ink">3. Input dan kepatuhan SNI 6729</h3>
          <div className="flex flex-wrap gap-2">
            <Badge tone="moss">Sesuai: {data.compliance_counts['Sesuai'] ?? 0}</Badge>
            <Badge tone="ochre">Perlu cek: {data.compliance_counts['Perlu cek'] ?? 0}</Badge>
            <Badge tone="brick">Tidak sesuai: {data.compliance_counts['Tidak sesuai'] ?? 0}</Badge>
          </div>
          {data.flagged_logs.length > 0 && (
            <div className="overflow-x-auto border border-line rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-muted bg-linen/70">
                    <th className="py-2.5 px-3 font-medium">Tanggal</th>
                    <th className="py-2.5 px-3 font-medium">Blok</th>
                    <th className="py-2.5 px-3 font-medium">Input</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-xs">
                  {data.flagged_logs.map((lg) => (
                    <tr key={lg.id}>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">{fmtDate(lg.date)}</td>
                      <td className="py-2.5 px-3 font-mono">{lg.block_code ?? '-'}</td>
                      <td className="py-2.5 px-3 font-medium text-ink">{lg.input_name}</td>
                      <td className="py-2.5 px-3">
                        <Badge tone={lg.compliance === 'Tidak sesuai' ? 'brick' : 'ochre'}>{lg.compliance}</Badge>
                      </td>
                      <td className="py-2.5 px-3 text-muted">{lg.compliance_reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 4. Kondisi blok */}
        <section className="space-y-3 print-section">
          <h3 className="font-serif text-lg font-medium text-ink">4. Kondisi blok dan tindakan terbuka</h3>
          <div className="overflow-x-auto border border-line rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted bg-linen/70">
                  <th className="py-2.5 px-3 font-medium">Blok</th>
                  <th className="py-2.5 px-3 font-medium">Tanaman</th>
                  <th className="py-2.5 px-3 font-medium">Status tanah</th>
                  <th className="py-2.5 px-3 font-medium">Hama & Penyakit</th>
                  <th className="py-2.5 px-3 font-medium text-right">Perkiraan panen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {data.blocks.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 px-3 font-mono font-semibold">{b.code}</td>
                    <td className="py-2.5 px-3">{b.crop}</td>
                    <td className="py-2.5 px-3"><StatusDot tone={soilTone(b.soil_status)} label={b.soil_status} /></td>
                    <td className="py-2.5 px-3"><StatusDot tone={pestTone(b.pest_risk)} label={b.pest_risk} /></td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                      {fmtNum(b.predicted_yield_kg, 0)} kg ({b.harvest_in_days} hr)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Dampak lingkungan */}
        <section className="space-y-3 print-section">
          <h3 className="font-serif text-lg font-medium text-ink">5. Dampak lingkungan</h3>
          <div className="overflow-x-auto border border-line rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted bg-linen/70">
                  <th className="py-2.5 px-3 font-medium">Indikator</th>
                  <th className="py-2.5 px-3 font-medium text-right">Nilai</th>
                  <th className="py-2.5 px-3 font-medium">Dasar perhitungan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {data.sustainability.map((row) => (
                  <tr key={row.indikator}>
                    <td className="py-2.5 px-3 text-ink font-medium whitespace-nowrap">{row.indikator}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                      {fmtNum(row.nilai, row.nilai % 1 ? 1 : 0)} {row.satuan}
                    </td>
                    <td className="py-2.5 px-3 text-muted">{row.dasar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. Efisiensi ringkas */}
        <section className="space-y-3 print-section pt-4 border-t border-line">
          <h3 className="font-serif text-lg font-medium text-ink">6. Efisiensi komputasi ringkas</h3>
          <p className="text-xs text-muted leading-relaxed">
            Total ukuran 4 model terkompresi{' '}
            <span className="font-mono tabular-nums text-ink font-medium">{fmtNum(data.efficiency_summary.total_model_size_kb, 1)} KB</span>, rata-rata
            latensi inferensi{' '}
            <span className="font-mono tabular-nums text-ink font-medium">{fmtNum(data.efficiency_summary.avg_latency_ms, 2)} ms</span>{' '}
            (<span className="font-mono tabular-nums text-ink">{fmtNum(data.efficiency_summary.avg_energy_mwh, 4)} mWh</span>,{' '}
            <span className="font-mono tabular-nums text-ink">{fmtNum(data.efficiency_summary.avg_co2_mg, 4)} mg CO₂e</span>), kompresi GZip
            mengurangi ukuran payload <span className="font-mono tabular-nums text-ink font-medium">{fmtNum(data.efficiency_summary.gzip_reduction_pct, 1)}%</span>,
            dan cache hit rate <span className="font-mono tabular-nums text-ink font-medium">{fmtNum(data.efficiency_summary.cache_hit_rate_pct, 1)}%</span>.
          </p>
          <div className="flex items-center gap-2 text-xs text-ink bg-linen rounded-lg px-3.5 py-2.5 border border-line">
            <ShieldCheck className="w-4 h-4 text-moss shrink-0" />
            <span>{data.verification_note}</span>
          </div>
        </section>
      </Card>
    </div>
  );
}
