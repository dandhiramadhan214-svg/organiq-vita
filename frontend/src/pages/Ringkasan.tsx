import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  Compass,
  Droplets,
  Flame,
  Radio,
  RefreshCw,
  Scale,
  Sprout,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { api } from '../api';
import { FarmMap } from '../components/FarmMap';
import { ArcGauge, RangeBar, TrendChart } from '../components/charts';
import { Badge, Button, Card, CropIcon, StatusDot, pestTone, soilTone } from '../components/ui';
import { fmtDateTime, fmtNum, fmtShortDate } from '../format';
import type { Block, OverviewData, SensorReading, TaskItem } from '../types';

type TabId = 'ringkasan' | 'lahan' | 'kompos' | 'catatan' | 'laporan' | 'efisiensi';
type TaskFilter = 'Semua' | 'Tinggi' | 'Kompos';
type ChartMetric = 'soil_moisture' | 'ph' | 'soil_temp';

const QUICKSTART_KEY = 'organiq_vita_hide_quickstart_v1';

const TASK_ICON: Record<TaskItem['kind'], React.ComponentType<{ className?: string }>> = {
  sensor: Radio,
  soil: Sprout,
  pest: Bug,
  irrigation: Droplets,
  compost: Flame,
};

export default function Ringkasan({
  onMutate,
  onNavigate,
  onOpenBlock,
  onOpenGuide,
}: {
  onMutate?: () => void;
  onNavigate?: (tab: TabId) => void;
  onOpenBlock?: (blockId: number) => void;
  onOpenGuide?: () => void;
}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('Semua');
  const [metric, setMetric] = useState<ChartMetric>('soil_moisture');
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hideQuickstart, setHideQuickstart] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(QUICKSTART_KEY) === '1';
    } catch {
      return false;
    }
  });

  const dismissQuickstart = () => {
    setHideQuickstart(true);
    try {
      window.localStorage.setItem(QUICKSTART_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const ov = await api.overview();
      setData(ov);
      setSelectedCode((prev) => {
        if (prev && ov.blocks.some((b) => b.code === prev)) return prev;
        const critical = ov.blocks.find((b) => b.soil_status === 'Kritis' || b.pest_risk === 'Tinggi');
        return critical?.code ?? ov.blocks[0]?.code ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data kebun.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const selectedBlock: Block | undefined = data?.blocks.find((b) => b.code === selectedCode) ?? data?.blocks[0];

  useEffect(() => {
    if (!selectedBlock) return;
    let active = true;
    api
      .blockReadings(selectedBlock.id, 14)
      .then((rows) => {
        if (active) setReadings(rows);
      })
      .catch(() => {
        if (active) setReadings([]);
      });
    return () => {
      active = false;
    };
  }, [selectedBlock?.id, selectedBlock?.reading_at]);

  const handleSimulate = async () => {
    setSimulating(true);
    setNotice(null);
    try {
      const res = await api.simulateSensors();
      await loadOverview();
      onMutate?.();
      setNotice(`Data sensor baru diambil untuk ${res.updated_blocks} blok (${fmtNum(res.batch_latency_ms, 1)} ms).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil data sensor.');
    } finally {
      setSimulating(false);
    }
  };

  const microclimate = useMemo(() => {
    if (!data || data.blocks.length === 0) {
      return { avgAirTemp: 0, avgHumidity: 0, avgMoisture: 0, healthScore: 0, actionCodes: [] as string[] };
    }
    const bl = data.blocks;
    const validMoist = bl.filter((b) => !(b.is_anomaly && b.anomaly_kind === 'sensor'));
    const avgAirTemp = bl.reduce((s, b) => s + b.air_temp, 0) / bl.length;
    const avgHumidity = bl.reduce((s, b) => s + b.air_humidity, 0) / bl.length;
    const avgMoisture =
      validMoist.length > 0
        ? validMoist.reduce((s, b) => s + b.soil_moisture, 0) / validMoist.length
        : 0;
    const scoreSum = bl.reduce((s, b) => {
      let pts = 100;
      if (b.soil_status === 'Kritis') pts -= 40;
      else if (b.soil_status === 'Perlu perhatian') pts -= 18;
      if (b.pest_risk === 'Tinggi') pts -= 30;
      else if (b.pest_risk === 'Sedang') pts -= 12;
      if (b.is_anomaly) pts -= 20;
      return s + Math.max(15, pts);
    }, 0);
    const actionCodes = Array.from(
      new Set(
        data.tasks
          .filter((t) => t.block_code && (t.priority === 'Tinggi' || t.priority === 'Sedang'))
          .map((t) => t.block_code),
      ),
    );
    return {
      avgAirTemp,
      avgHumidity,
      avgMoisture,
      healthScore: Math.round(scoreSum / bl.length),
      actionCodes,
    };
  }, [data]);

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    if (taskFilter === 'Tinggi') return data.tasks.filter((t) => t.priority === 'Tinggi');
    if (taskFilter === 'Kompos') return data.tasks.filter((t) => t.kind === 'compost');
    return data.tasks;
  }, [data, taskFilter]);

  if (loading) return <div className="py-16 text-xs text-muted">Memuat ringkasan kebun…</div>;
  if (error || !data) {
    return (
      <Card className="p-6 space-y-3">
        <p className="text-sm text-brick">{error ?? 'Data tidak tersedia.'}</p>
        <Button onClick={loadOverview}>Muat ulang</Button>
      </Card>
    );
  }

  const { farm, summary, blocks, piles, tasks } = data;

  const chartConfig: Record<
    ChartMetric,
    { label: string; unit: string; bandMin: number; bandMax: number; bandLabel: string; domain: [number, number]; stroke: string }
  > = {
    soil_moisture: {
      label: 'Kelembapan tanah',
      unit: '%',
      bandMin: 50,
      bandMax: 75,
      bandLabel: 'ideal 50–75%',
      domain: [20, 100],
      stroke: '#3E6234',
    },
    ph: {
      label: 'pH tanah',
      unit: '',
      bandMin: 6.0,
      bandMax: 7.0,
      bandLabel: 'ideal 6,0–7,0',
      domain: [4.5, 8.0],
      stroke: '#B4690E',
    },
    soil_temp: {
      label: 'Suhu tanah',
      unit: ' °C',
      bandMin: 15,
      bandMax: 25,
      bandLabel: 'ideal 15–25 °C',
      domain: [12, 30],
      stroke: '#7A5434',
    },
  };
  const cc = chartConfig[metric];
  const chartData = readings.map((r) => ({
    label: fmtShortDate(r.recorded_at),
    value: r[metric],
  }));

  const highestPestBlock = blocks.find((b) => `${b.code} ${b.crop}` === summary.highest_pest_block);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Ringkasan Kebun
          </h1>
          <p className="text-xs text-muted mt-1">
            Pemantauan harian {farm.name} · Pembacaan terakhir{' '}
            <span className="font-mono tabular-nums text-ink">{fmtDateTime(summary.last_reading_at)}</span>
            {data.cache_status === 'HIT' && (
              <span className="ml-2 text-moss font-medium">· Data tersimpan (hemat server)</span>
            )}
          </p>
        </div>
        <Button variant="primary" onClick={handleSimulate} disabled={simulating}>
          <RefreshCw className={`w-3.5 h-3.5 ${simulating ? 'animate-spin' : ''}`} />
          {simulating ? 'Memperbarui data…' : 'Perbarui data sensor'}
        </Button>
      </div>

      {!hideQuickstart && (
        <Card className="p-4 bg-sand/55 border-pine/20 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-pine shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-ink">Mulai dari sini — Panduan Singkat</h2>
                <p className="text-xs text-muted">
                  Baru pertama kali mencoba? Ikuti 4 langkah singkat di bawah ini.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenGuide && (
                <button
                  onClick={onOpenGuide}
                  className="text-xs font-medium text-pine hover:underline whitespace-nowrap"
                >
                  Buka kamus istilah
                </button>
              )}
              <button
                onClick={dismissQuickstart}
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink px-1.5 py-1 rounded-md hover:bg-surface/60 transition"
                aria-label="Sembunyikan panduan singkat"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sembunyikan</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <button
              onClick={() => document.getElementById('denah-kebun')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="text-left rounded-lg border border-line bg-surface hover:border-pine/50 px-3 py-2 text-xs font-medium text-ink transition flex items-center justify-between gap-2"
            >
              <span>1. Klik kotak di denah</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
            </button>
            <button
              onClick={() => onNavigate?.('lahan')}
              className="text-left rounded-lg border border-line bg-surface hover:border-pine/50 px-3 py-2 text-xs font-medium text-ink transition flex items-center justify-between gap-2"
            >
              <span>2. Coba ubah data tanah</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
            </button>
            <button
              onClick={() => onNavigate?.('catatan')}
              className="text-left rounded-lg border border-line bg-surface hover:border-pine/50 px-3 py-2 text-xs font-medium text-ink transition flex items-center justify-between gap-2"
            >
              <span>3. Tes cek pupuk organik</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
            </button>
            <button
              onClick={() => onNavigate?.('efisiensi')}
              className="text-left rounded-lg border border-line bg-surface hover:border-pine/50 px-3 py-2 text-xs font-medium text-ink transition flex items-center justify-between gap-2"
            >
              <span>4. Lihat AI hemat energi</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
            </button>
          </div>
        </Card>
      )}

      {notice && (
        <div className="text-xs text-moss bg-moss-soft border border-moss/25 rounded-lg px-3.5 py-2.5">
          {notice}
        </div>
      )}

      {/* TOP BENTO ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Matte Deep-Pine Hero Card */}
        <div className="lg:col-span-5 bg-pine text-linen rounded-xl p-5 relative overflow-hidden border border-pine flex flex-col justify-between min-h-[210px]">
          {/* Subtle botanical contour SVG background */}
          <svg
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full opacity-40 pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M -10 150 Q 90 95 190 125 T 340 80" fill="none" stroke="#2A4734" strokeWidth="1.8" />
            <path d="M -10 170 Q 110 120 210 148 T 340 110" fill="none" stroke="#2A4734" strokeWidth="1.2" />
            <circle cx="285" cy="24" r="64" fill="none" stroke="#2A4734" strokeWidth="1.2" />
            <circle cx="285" cy="24" r="42" fill="none" stroke="#2A4734" strokeWidth="1" />
          </svg>

          <div className="relative flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-pine-muted font-medium">
                {farm.location} · ±{fmtNum(farm.elevation_m)} mdpl
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-medium text-linen mt-1 leading-snug">
                {farm.name}
              </h2>
              <p className="text-xs text-pine-muted mt-1">
                {summary.total_blocks} blok sayur aktif · {piles.length} tumpukan kompos
              </p>
            </div>
            <ArcGauge
              value={microclimate.healthScore}
              min={0}
              max={100}
              unit=""
              label="Skor kebun"
              size={112}
              dark
            />
          </div>

          {/* Microclimate strip inside hero */}
          <div className="relative mt-4 pt-4 border-t border-white/15 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="flex items-center gap-1 text-pine-muted">
                <Thermometer className="w-3.5 h-3.5" /> Suhu udara
              </div>
              <div className="font-mono tabular-nums text-base font-medium text-linen mt-0.5">
                {fmtNum(microclimate.avgAirTemp, 1)} °C
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-pine-muted">
                <Wind className="w-3.5 h-3.5" /> Lembap udara
              </div>
              <div className="font-mono tabular-nums text-base font-medium text-linen mt-0.5">
                {fmtNum(microclimate.avgHumidity, 0)}%
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-pine-muted">
                <Droplets className="w-3.5 h-3.5" /> Lembap tanah
              </div>
              <div className="font-mono tabular-nums text-base font-medium text-linen mt-0.5">
                {fmtNum(microclimate.avgMoisture, 0)}%
              </div>
            </div>
          </div>
        </div>

        {/* Asymmetric 3-card metrics grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Blok perlu tindakan</span>
              <span className="w-8 h-8 rounded-lg bg-ochre-soft flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-ochre" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-serif text-3xl font-medium text-ink tabular-nums">
                {summary.need_action_count}
              </span>
              <span className="text-xs text-muted">dari {summary.total_blocks} blok</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {microclimate.actionCodes.slice(0, 5).map((code) => (
                <button
                  key={code}
                  onClick={() => setSelectedCode(code)}
                  className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-sand text-ink hover:bg-pine hover:text-linen transition"
                >
                  {code}
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Risiko hama & penyakit</span>
              <span className="w-8 h-8 rounded-lg bg-brick-soft flex items-center justify-center">
                <Bug className="w-4 h-4 text-brick" />
              </span>
            </div>
            <div className="mt-3">
              <button
                onClick={() => {
                  const code = summary.highest_pest_block.split(' ')[0];
                  if (blocks.some((b) => b.code === code)) setSelectedCode(code);
                }}
                className="font-serif text-2xl font-medium text-ink hover:text-pine transition text-left"
              >
                {summary.highest_pest_block}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted truncate">{highestPestBlock?.pest_threat || '-'}</span>
              <Badge tone={summary.highest_pest_risk === 'Tinggi' ? 'brick' : summary.highest_pest_risk === 'Sedang' ? 'ochre' : 'moss'}>
                {summary.highest_pest_risk}
              </Badge>
            </div>
          </Card>

          <Card className="sm:col-span-2 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-0 sm:divide-x divide-line">
            <div className="sm:pr-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-muted flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-soil" /> Kompos siap pakai
                </div>
                <div className="font-serif text-2xl font-medium text-ink mt-1">
                  {summary.ready_compost_code}
                  <span className="font-mono text-sm font-normal text-muted ml-2">
                    {fmtNum(summary.ready_compost_volume_m3, 1)} m³
                  </span>
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  Prioritas aplikasi ke blok dengan N rendah
                </div>
              </div>
              <a
                href="#kompos"
                className="text-xs font-medium text-soil hover:underline whitespace-nowrap"
              >
                Lihat →
              </a>
            </div>
            <div className="sm:pl-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-muted flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-moss" /> Perkiraan panen 14 hari
                </div>
                <div className="font-serif text-2xl font-medium text-ink mt-1 tabular-nums">
                  {fmtNum(summary.harvest_14d_kg, 0)}{' '}
                  <span className="font-mono text-sm font-normal text-muted">kg</span>
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  Model Random Forest · perlu verifikasi lapangan
                </div>
              </div>
              <a
                href="#lahan"
                className="text-xs font-medium text-moss hover:underline whitespace-nowrap"
              >
                Detail →
              </a>
            </div>
          </Card>
        </div>
      </div>

      {/* MIDDLE ROW: Map (8) + Task List (4) */}
      <div id="denah-kebun" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch scroll-mt-6">
        <Card className="lg:col-span-8 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">Denah Kebun Organik</h2>
              <p className="text-xs text-muted">
                Klik salah satu kotak tanaman (A1–B4) untuk melihat kondisi tanah, nutrisi, dan saran perawatannya.
              </p>
            </div>
            {selectedBlock && (
              <Badge tone="pine">
                Dipilih: {selectedBlock.code} · {selectedBlock.crop}
              </Badge>
            )}
          </div>
          <FarmMap
            blocks={blocks}
            piles={piles}
            selectedCode={selectedBlock?.code ?? null}
            onSelectBlock={(b) => setSelectedCode(b.code)}
          />
        </Card>

        <Card className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-line">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">Perlu dikerjakan</h2>
              <p className="text-xs text-muted">{tasks.length} tugas dari sensor, model & kompos</p>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1.5 py-2.5">
            {(['Semua', 'Tinggi', 'Kompos'] as TaskFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setTaskFilter(f)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                  taskFilter === f
                    ? 'bg-pine text-linen'
                    : 'bg-sand/70 text-muted hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-2 overflow-y-auto max-h-[370px] pr-1 flex-1">
            {filteredTasks.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">Tidak ada tugas pada filter ini.</p>
            ) : (
              filteredTasks.map((t, idx) => {
                const Icon = TASK_ICON[t.kind] ?? Sprout;
                const borderColor =
                  t.priority === 'Tinggi'
                    ? 'border-l-brick'
                    : t.priority === 'Sedang'
                    ? 'border-l-ochre'
                    : 'border-l-moss';
                return (
                  <button
                    key={`${t.target}-${t.title}-${idx}`}
                    onClick={() => {
                      if (t.block_code) setSelectedCode(t.block_code);
                      else window.location.hash = 'kompos';
                    }}
                    className={`w-full text-left rounded-lg border border-line border-l-[3px] ${borderColor} bg-linen/50 hover:bg-linen px-3 py-2.5 transition`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-ink leading-snug">{t.title}</span>
                          <span className="font-mono text-[10px] text-muted shrink-0">{t.target}</span>
                        </div>
                        <p className="text-[11px] text-muted mt-0.5 leading-relaxed">{t.reason}</p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* BOTTOM ROW: Selected Block Inspector (5) + 14-day Trend Chart (7) */}
      {selectedBlock && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <Card className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-line">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-sand flex items-center justify-center shrink-0">
                  <CropIcon crop={selectedBlock.crop} className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-medium text-ink leading-tight">
                    {selectedBlock.code} · {selectedBlock.crop}
                  </h3>
                  <p className="text-xs text-muted">
                    {fmtNum(selectedBlock.area_m2)} m² · umur {selectedBlock.age_days} hr · {selectedBlock.organic_status}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusDot tone={soilTone(selectedBlock.soil_status)} label={`Tanah: ${selectedBlock.soil_status}`} />
                <StatusDot tone={pestTone(selectedBlock.pest_risk)} label={`Hama/penyakit: ${selectedBlock.pest_risk}`} />
              </div>
            </div>

            {selectedBlock.is_anomaly && (
              <div className="rounded-lg border border-brick/25 bg-brick-soft px-3 py-2 text-xs text-ink flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-brick shrink-0 mt-0.5" />
                <span>{selectedBlock.anomaly_note}</span>
              </div>
            )}

            <div className="flex items-center gap-4">
              <ArcGauge
                value={selectedBlock.soil_moisture}
                min={0}
                max={100}
                idealMin={50}
                idealMax={75}
                unit="%"
                label="Kelembapan"
                size={128}
              />
              <div className="flex-1 space-y-2.5">
                <RangeBar label="pH tanah" value={selectedBlock.ph} max={9} idealMin={6.0} idealMax={7.0} digits={1} />
                <RangeBar label="Nitrogen (N)" value={selectedBlock.n} max={140} idealMin={60} unit="mg/kg" />
                <RangeBar label="Fosfor (P)" value={selectedBlock.p} max={80} idealMin={30} unit="mg/kg" />
                <RangeBar label="Kalium (K)" value={selectedBlock.k} max={240} idealMin={120} unit="mg/kg" />
              </div>
            </div>

            <div className="pt-3 border-t border-line space-y-2.5 text-xs text-muted">
              <div className="space-y-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>
                    Perkiraan panen:{' '}
                    <strong className="font-mono text-ink">
                      {fmtNum(selectedBlock.predicted_yield_kg, 0)} kg
                    </strong>{' '}
                    ({selectedBlock.harvest_in_days} hr lagi)
                  </span>
                  <span className="font-mono">
                    Keyakinan AI: Tanah {fmtNum(selectedBlock.soil_conf, 0)}% · Hama {fmtNum(selectedBlock.pest_conf, 0)}%
                  </span>
                </div>
                <p>Hasil model perlu diverifikasi di lapangan.</p>
              </div>
              {onOpenBlock && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpenBlock(selectedBlock.id)}
                  className="w-full"
                >
                  Lihat saran perawatan & ubah data →
                </Button>
              )}
            </div>
          </Card>

          <Card className="lg:col-span-7 p-5 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4">
              <div>
                <h3 className="font-serif text-lg font-medium text-ink">
                  Tren 14 hari — {selectedBlock.code} {selectedBlock.crop}
                </h3>
                <p className="text-xs text-muted">
                  Area hijau putus-putus menandai rentang optimal {cc.bandLabel}.
                </p>
              </div>
              <div className="flex items-center gap-1 bg-sand/70 p-1 rounded-lg">
                {(
                  [
                    { k: 'soil_moisture', lbl: 'Kelembapan' },
                    { k: 'ph', lbl: 'pH' },
                    { k: 'soil_temp', lbl: 'Suhu' },
                  ] as { k: ChartMetric; lbl: string }[]
                ).map((m) => (
                  <button
                    key={m.k}
                    onClick={() => setMetric(m.k)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                      metric === m.k
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {m.lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 flex items-center">
              {chartData.length > 0 ? (
                <TrendChart
                  data={chartData}
                  unit={cc.unit}
                  bandMin={cc.bandMin}
                  bandMax={cc.bandMax}
                  bandLabel={cc.bandLabel}
                  yDomain={cc.domain}
                  stroke={cc.stroke}
                  height={230}
                />
              ) : (
                <div className="py-12 w-full text-xs text-muted text-center">Belum ada riwayat pembacaan.</div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
