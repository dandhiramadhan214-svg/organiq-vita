import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Download,
  Droplets,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sprout,
  Upload,
} from 'lucide-react';
import { api } from '../api';
import { ArcGauge, RangeBar, TrendChart } from '../components/charts';
import {
  Badge,
  Button,
  Card,
  CropIcon,
  Drawer,
  Field,
  Input,
  Modal,
  Section,
  Select,
  StatusDot,
  pestTone,
  soilTone,
} from '../components/ui';
import { fmtDateTime, fmtNum, fmtShortDate } from '../format';
import type { Block, BlockPayload, CropType, OrganicStatus, ReadingPayload, SensorReading } from '../types';

const CROPS: CropType[] = [
  'Selada', 'Pakcoy', 'Bayam', 'Kangkung', 'Tomat', 'Cabai Rawit', 'Wortel', 'Brokoli',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_BLOCK: BlockPayload = {
  code: 'C1',
  crop: 'Selada',
  area_m2: 100,
  planted_on: todayIso(),
  organic_status: 'Organik',
  conversion_started_on: null,
};

const SCENARIO_PRESETS: { label: string; hint: string; data: ReadingPayload }[] = [
  {
    label: 'Kondisi Subur (Ideal)',
    hint: 'Lembap & nutrisi seimbang',
    data: {
      soil_moisture: 62,
      soil_temp: 20,
      air_temp: 22,
      air_humidity: 72,
      ph: 6.5,
      ec: 1.1,
      n: 85,
      p: 45,
      k: 165,
      leaf_wetness_h: 3,
      rain_7d: 25,
    },
  },
  {
    label: 'Tanah Kering (Perlu Siram)',
    hint: 'Kelembapan rendah 32%',
    data: {
      soil_moisture: 32,
      soil_temp: 24,
      air_temp: 26,
      air_humidity: 60,
      ph: 6.4,
      ec: 0.9,
      n: 65,
      p: 32,
      k: 140,
      leaf_wetness_h: 2,
      rain_7d: 5,
    },
  },
  {
    label: 'Rawan Hama & Penyakit',
    hint: 'Sangat lembap & daun basah lama',
    data: {
      soil_moisture: 78,
      soil_temp: 22,
      air_temp: 24,
      air_humidity: 92,
      ph: 6.2,
      ec: 1.0,
      n: 70,
      p: 35,
      k: 145,
      leaf_wetness_h: 13,
      rain_7d: 95,
    },
  },
];

export default function Lahan({
  onMutate,
  initialBlockId,
  onClearInitialBlock,
}: {
  onMutate?: () => void;
  initialBlockId?: number | null;
  onClearInitialBlock?: () => void;
}) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Kritis' | 'Perlu perhatian' | 'Baik'>('Semua');

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<Block | null>(null);
  const [blockForm, setBlockForm] = useState<BlockPayload>(EMPTY_BLOCK);

  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [readingForm, setReadingForm] = useState<ReadingPayload>({
    soil_moisture: 60,
    soil_temp: 21,
    air_temp: 23,
    air_humidity: 78,
    ph: 6.4,
    ec: 1.0,
    n: 65,
    p: 32,
    k: 140,
    leaf_wetness_h: 5,
    rain_7d: 30,
  });

  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadBlocks = useCallback(async () => {
    setError(null);
    try {
      const list = await api.blocks();
      setBlocks(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar blok.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  useEffect(() => {
    if (initialBlockId && blocks.some((b) => b.id === initialBlockId)) {
      setSelectedId(initialBlockId);
      onClearInitialBlock?.();
    }
  }, [initialBlockId, blocks, onClearInitialBlock]);

  const selected = blocks.find((b) => b.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    let active = true;
    api
      .blockReadings(selected.id, 14)
      .then((rows) => {
        if (active) setReadings(rows);
      })
      .catch(() => {
        if (active) setReadings([]);
      });
    return () => {
      active = false;
    };
  }, [selected?.id, selected?.reading_at]);

  const filtered = useMemo(() => {
    return blocks.filter((b) => {
      if (statusFilter !== 'Semua' && b.soil_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return b.code.toLowerCase().includes(q) || b.crop.toLowerCase().includes(q);
      }
      return true;
    });
  }, [blocks, statusFilter, search]);

  const openCreateBlock = () => {
    setEditingBlock(null);
    setBlockForm({ ...EMPTY_BLOCK, code: `C${blocks.length + 1}` });
    setBlockModalOpen(true);
  };

  const openEditBlock = (b: Block) => {
    setEditingBlock(b);
    setBlockForm({
      code: b.code,
      crop: b.crop,
      area_m2: b.area_m2,
      planted_on: b.planted_on,
      organic_status: b.organic_status,
      conversion_started_on: b.conversion_started_on,
      map_x: b.map_x,
      map_y: b.map_y,
      map_w: b.map_w,
      map_h: b.map_h,
    });
    setBlockModalOpen(true);
  };

  const saveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const payload: BlockPayload = {
        ...blockForm,
        conversion_started_on:
          blockForm.organic_status === 'Masa konversi'
            ? blockForm.conversion_started_on || todayIso()
            : null,
      };
      if (editingBlock) {
        await api.updateBlock(editingBlock.id, payload);
        setNotice(`Blok ${payload.code} diperbarui.`);
      } else {
        const created = await api.createBlock(payload);
        setNotice(`Blok ${created.code} ditambahkan.`);
      }
      setBlockModalOpen(false);
      await loadBlocks();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan blok.');
    }
  };

  const removeBlock = async (b: Block) => {
    if (!window.confirm(`Hapus blok ${b.code} ${b.crop}?`)) return;
    setNotice(null);
    try {
      await api.deleteBlock(b.id);
      setSelectedId(null);
      setNotice(`Blok ${b.code} dihapus.`);
      await loadBlocks();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus blok.');
    }
  };

  const openAddReading = (b: Block) => {
    setReadingForm({
      soil_moisture: b.soil_moisture,
      soil_temp: b.soil_temp,
      air_temp: b.air_temp,
      air_humidity: b.air_humidity,
      ph: b.ph,
      ec: b.ec,
      n: b.n,
      p: b.p,
      k: b.k,
      leaf_wetness_h: b.leaf_wetness_h,
      rain_7d: b.rain_7d,
    });
    setReadingModalOpen(true);
  };

  const saveReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setNotice(null);
    try {
      await api.addReading(selected.id, readingForm);
      setReadingModalOpen(false);
      setNotice(`Pembacaan sensor ${selected.code} disimpan dan dianalisis ulang.`);
      await loadBlocks();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pembacaan.');
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);
    setError(null);
    try {
      const res = await api.importReadingsCsv(file);
      setNotice(
        `Impor CSV selesai: ${res.processed} pembacaan diproses${
          res.errors.length ? `, ${res.errors.length} baris dilewati.` : '.'
        }`,
      );
      await loadBlocks();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (loading) return <div className="py-16 text-xs text-muted">Memuat daftar lahan…</div>;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Lahan & Tanaman
          </h1>
          <p className="text-xs text-muted mt-1">
            Klik kartu atau baris tanaman untuk melihat kesehatan tanah, saran perawatan organik, dan mencoba simulasi data sensor.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => api.downloadFile('/api/readings/csv-template', 'template_pembacaan_sensor.csv')}>
            <Download className="w-3.5 h-3.5" /> Template CSV
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" /> Impor CSV
          </Button>
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
          <Button variant="primary" onClick={openCreateBlock}>
            <Plus className="w-3.5 h-3.5" /> Tambah blok
          </Button>
        </div>
      </div>

      {error && <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3.5 py-2.5">{error}</div>}
      {notice && <div className="text-xs text-moss bg-moss-soft border border-moss/20 rounded-lg px-3.5 py-2.5">{notice}</div>}

      {/* Filter & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Cari kode atau tanaman…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1 bg-sand/70 p-1 rounded-lg">
            {(['Semua', 'Kritis', 'Perlu perhatian', 'Baik'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition whitespace-nowrap ${
                  statusFilter === st ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex items-center gap-1 bg-sand/70 p-1 rounded-lg self-start sm:self-auto">
          <button
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition ${
              viewMode === 'grid' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Kartu
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition ${
              viewMode === 'table' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Tabel
          </button>
        </div>
      </div>

      {/* GRID VIEW (default, inspired by usetania/tania-core & Farmable) */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((b) => {
            const moistOk = b.soil_moisture >= 50 && b.soil_moisture <= 75;
            const barColor = moistOk ? 'bg-moss' : b.soil_moisture < 40 || b.soil_moisture > 85 ? 'bg-brick' : 'bg-ochre';
            return (
              <Card
                key={b.id}
                onClick={() => setSelectedId(b.id)}
                className={`p-4 cursor-pointer transition hover:border-pine/50 flex flex-col justify-between gap-3 ${
                  selectedId === b.id ? 'ring-2 ring-pine/30 border-pine' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-lg bg-sand/80 flex items-center justify-center shrink-0">
                        <CropIcon crop={b.crop} className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="font-mono text-xs font-semibold text-muted">{b.code}</div>
                        <div className="font-serif text-base font-medium text-ink leading-tight">{b.crop}</div>
                      </div>
                    </div>
                    <Badge tone={b.organic_status === 'Masa konversi' ? 'ochre' : 'moss'}>
                      {b.organic_status === 'Masa konversi' ? `Konversi ${b.conversion_month ?? 0}/24` : 'Organik'}
                    </Badge>
                  </div>

                  {b.is_anomaly && (
                    <div className="text-[11px] bg-brick-soft text-brick rounded-md px-2 py-1 flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span className="truncate">Anomali sensor</span>
                    </div>
                  )}
                </div>

                {/* Moisture mini bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Kelembapan</span>
                    <span className={`font-mono tabular-nums font-medium ${moistOk ? 'text-ink' : 'text-brick'}`}>
                      {fmtNum(b.soil_moisture, 0)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-sand overflow-hidden">
                    <div className={`h-full ${barColor}`} style={{ width: `${Math.min(100, b.soil_moisture)}%` }} />
                  </div>
                </div>

                {/* NPK & pH chips */}
                <div className="grid grid-cols-4 gap-1 text-center text-[11px] font-mono tabular-nums">
                  <div className="bg-linen rounded px-1 py-1">
                    <div className="text-[9px] text-muted">pH</div>
                    <div className={b.ph < 6 || b.ph > 7 ? 'text-brick font-semibold' : 'text-ink'}>{fmtNum(b.ph, 1)}</div>
                  </div>
                  <div className="bg-linen rounded px-1 py-1">
                    <div className="text-[9px] text-muted">N</div>
                    <div className={b.n < 60 ? 'text-ochre font-semibold' : 'text-ink'}>{fmtNum(b.n)}</div>
                  </div>
                  <div className="bg-linen rounded px-1 py-1">
                    <div className="text-[9px] text-muted">P</div>
                    <div className={b.p < 30 ? 'text-ochre font-semibold' : 'text-ink'}>{fmtNum(b.p)}</div>
                  </div>
                  <div className="bg-linen rounded px-1 py-1">
                    <div className="text-[9px] text-muted">K</div>
                    <div className={b.k < 120 ? 'text-ochre font-semibold' : 'text-ink'}>{fmtNum(b.k)}</div>
                  </div>
                </div>

                {/* Status footer */}
                <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2 text-xs">
                  <StatusDot tone={soilTone(b.soil_status)} label={b.soil_status} />
                  <span className="font-mono tabular-nums text-muted">
                    Hama: <strong className={b.pest_risk === 'Tinggi' ? 'text-brick' : b.pest_risk === 'Sedang' ? 'text-ochre' : 'text-moss'}>{b.pest_risk}</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted -mt-1.5">
                  <span>{fmtNum(b.area_m2)} m² · {b.age_days} hr</span>
                  <span className="font-mono tabular-nums">Panen {fmtNum(b.predicted_yield_kg, 0)} kg</span>
                </div>
              </Card>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-10 text-center text-xs text-muted">
              Tidak ada blok yang cocok dengan filter.
            </div>
          )}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-linen/60 text-xs uppercase tracking-wide text-muted">
                <th className="py-3 px-4 font-medium">Blok</th>
                <th className="py-3 px-3 font-medium">Tanaman</th>
                <th className="py-3 px-3 font-medium">Status organik</th>
                <th className="py-3 px-3 font-medium text-right">Umur</th>
                <th className="py-3 px-3 font-medium text-right">Kelembapan</th>
                <th className="py-3 px-3 font-medium text-right">pH</th>
                <th className="py-3 px-3 font-medium text-right">N-P-K</th>
                <th className="py-3 px-3 font-medium">Status tanah</th>
                <th className="py-3 px-3 font-medium">Hama/Penyakit</th>
                <th className="py-3 px-4 font-medium text-right">Perkiraan panen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {filtered.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`cursor-pointer hover:bg-linen/60 transition ${
                    selectedId === b.id ? 'bg-moss-soft/50' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold">
                    {b.code}
                    {b.is_anomaly && <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-brick align-middle" title="Anomali sensor" />}
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1.5">
                      <CropIcon crop={b.crop} className="w-3.5 h-3.5" />
                      {b.crop}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <Badge tone={b.organic_status === 'Masa konversi' ? 'ochre' : 'moss'}>
                      {b.organic_status === 'Masa konversi' && b.conversion_month !== null
                        ? `Konversi ${b.conversion_month}/24 bln`
                        : b.organic_status}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{b.age_days} hr</td>
                  <td className={`py-3 px-3 font-mono tabular-nums text-right ${b.soil_moisture < 50 || b.soil_moisture > 75 ? 'text-brick font-medium' : ''}`}>
                    {fmtNum(b.soil_moisture, 0)}%
                  </td>
                  <td className={`py-3 px-3 font-mono tabular-nums text-right ${b.ph < 6 || b.ph > 7 ? 'text-brick font-medium' : ''}`}>
                    {fmtNum(b.ph, 1)}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right text-xs">
                    {fmtNum(b.n)}-{fmtNum(b.p)}-{fmtNum(b.k)}
                  </td>
                  <td className="py-3 px-3">
                    <StatusDot tone={soilTone(b.soil_status)} label={b.soil_status} />
                  </td>
                  <td className="py-3 px-3">
                    <StatusDot tone={pestTone(b.pest_risk)} label={b.pest_risk} />
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right font-medium">
                    {fmtNum(b.predicted_yield_kg, 0)} kg
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Block Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `${selected.code} · ${selected.crop}` : ''}
        subtitle={
          selected
            ? `${fmtNum(selected.area_m2)} m² · umur ${selected.age_days} hari · update ${fmtDateTime(selected.reading_at)}`
            : undefined
        }
      >
        {selected && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => openAddReading(selected)}>
                Input pembacaan
              </Button>
              <Button size="sm" onClick={() => openEditBlock(selected)}>Edit blok</Button>
              <Button size="sm" variant="danger" onClick={() => removeBlock(selected)}>
                Hapus
              </Button>
            </div>

            {selected.organic_status === 'Masa konversi' && selected.conversion_month !== null && (
              <div className="rounded-lg border border-ochre/25 bg-ochre-soft px-3.5 py-2.5 text-xs text-ink">
                <strong>Masa konversi SNI 6729:</strong> bulan ke-{selected.conversion_month} dari 24 bulan sebelum sertifikasi organik penuh.
              </div>
            )}

            {selected.is_anomaly && (
              <div className="rounded-lg border border-brick/25 bg-brick-soft px-3.5 py-2.5 text-xs text-ink flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-brick shrink-0 mt-0.5" />
                <span>{selected.anomaly_note}</span>
              </div>
            )}

            <Section title="Hasil analisis model">
              <div className="bg-linen/70 border border-line rounded-lg p-3.5 space-y-2.5 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted">Status tanah</span>
                  <StatusDot tone={soilTone(selected.soil_status)} label={`${selected.soil_status} (${fmtNum(selected.soil_conf, 0)}%)`} />
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-line">
                  <span className="text-muted">Risiko Hama/Penyakit</span>
                  <StatusDot tone={pestTone(selected.pest_risk)} label={`${selected.pest_risk} (${fmtNum(selected.pest_conf, 0)}%)`} />
                </div>
                <div className="text-xs text-muted">Ancaman utama: <span className="text-ink">{selected.pest_threat}</span></div>
                <div className="flex justify-between items-center pt-2 border-t border-line">
                  <span className="text-muted">Perkiraan panen</span>
                  <span className="font-mono tabular-nums font-medium">
                    {fmtNum(selected.predicted_yield_kg, 0)} kg · {selected.harvest_in_days} hr lagi
                  </span>
                </div>
                <p className="text-[11px] text-muted pt-1">Hasil model perlu diverifikasi di lapangan.</p>
              </div>
            </Section>

            <Section title="Nutrisi & kelembapan vs target ideal">
              <div className="flex justify-center pb-2">
                <ArcGauge
                  value={selected.soil_moisture}
                  min={0}
                  max={100}
                  idealMin={50}
                  idealMax={75}
                  unit="%"
                  label="Kelembapan tanah"
                  size={140}
                />
              </div>
              <div className="space-y-3">
                <RangeBar label="pH tanah (asam/basa)" value={selected.ph} max={9} idealMin={6.0} idealMax={7.0} digits={1} />
                <RangeBar label="EC (kadar mineral)" value={selected.ec} max={3} idealMin={0.4} idealMax={1.8} unit="dS/m" digits={2} />
                <RangeBar label="Nitrogen (N · daun)" value={selected.n} max={140} idealMin={60} unit="mg/kg" />
                <RangeBar label="Fosfor (P · akar)" value={selected.p} max={80} idealMin={30} unit="mg/kg" />
                <RangeBar label="Kalium (K · buah)" value={selected.k} max={240} idealMin={120} unit="mg/kg" />
              </div>
            </Section>

            <Section title="Rekomendasi tindakan organik">
              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-line p-3 space-y-2">
                  <div className="font-semibold text-ink flex items-center gap-1.5">
                    <Sprout className="w-3.5 h-3.5 text-moss" /> Pemupukan organik
                  </div>
                  {selected.recommendations.fertilizer.length === 0 ? (
                    <p className="text-muted">Nutrisi N, P, K dan pH berada dalam rentang cukup.</p>
                  ) : (
                    selected.recommendations.fertilizer.map((r, i) => (
                      <div key={i} className="border-l-2 border-moss pl-2.5">
                        <div className="font-medium text-ink">{r.title}</div>
                        <p className="text-muted mt-0.5 leading-relaxed">{r.detail}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-lg border border-line p-3 space-y-2">
                  <div className="font-semibold text-ink flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-ochre" /> Pengairan
                  </div>
                  {selected.recommendations.irrigation.length === 0 ? (
                    <p className="text-muted">Tidak ada penyesuaian irigasi saat ini.</p>
                  ) : (
                    selected.recommendations.irrigation.map((r, i) => (
                      <div key={i} className="border-l-2 border-ochre pl-2.5">
                        <div className="font-medium text-ink">{r.title}</div>
                        <p className="text-muted mt-0.5 leading-relaxed">{r.detail}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-lg border border-line p-3 space-y-2">
                  <div className="font-semibold text-ink flex items-center gap-1.5">
                    <Bug className="w-3.5 h-3.5 text-brick" /> Pengendalian Hama & Penyakit (Alami)
                  </div>
                  {selected.recommendations.pest.length === 0 ? (
                    <p className="text-muted">Risiko rendah; lanjutkan pemantauan rutin.</p>
                  ) : (
                    selected.recommendations.pest.map((r, i) => (
                      <div key={i} className="border-l-2 border-brick pl-2.5">
                        <div className="font-medium text-ink">{r.title}</div>
                        <p className="text-muted mt-0.5 leading-relaxed">{r.detail}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </Section>

            <Section title="Tren kelembapan 14 hari">
              <TrendChart
                data={readings.map((r) => ({ label: fmtShortDate(r.recorded_at), value: r.soil_moisture }))}
                unit="%"
                bandMin={50}
                bandMax={75}
                yDomain={[20, 100]}
                height={155}
              />
            </Section>

            <Section title="Tren pH 14 hari">
              <TrendChart
                data={readings.map((r) => ({ label: fmtShortDate(r.recorded_at), value: r.ph }))}
                bandMin={6.0}
                bandMax={7.0}
                yDomain={[4.5, 8.0]}
                stroke="#B4690E"
                height={155}
              />
            </Section>
          </>
        )}
      </Drawer>

      {/* Block Create/Edit Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title={editingBlock ? `Edit blok ${editingBlock.code}` : 'Tambah blok baru'}
      >
        <form onSubmit={saveBlock} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kode blok">
              <Input required value={blockForm.code} onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })} />
            </Field>
            <Field label="Tanaman">
              <Select value={blockForm.crop} onChange={(e) => setBlockForm({ ...blockForm, crop: e.target.value as CropType })}>
                {CROPS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Luas (m²)">
              <Input type="number" required value={blockForm.area_m2} onChange={(e) => setBlockForm({ ...blockForm, area_m2: Number(e.target.value) })} />
            </Field>
            <Field label="Tanggal tanam">
              <Input type="date" required value={blockForm.planted_on} onChange={(e) => setBlockForm({ ...blockForm, planted_on: e.target.value })} />
            </Field>
            <Field label="Status organik">
              <Select
                value={blockForm.organic_status}
                onChange={(e) => setBlockForm({ ...blockForm, organic_status: e.target.value as OrganicStatus })}
              >
                <option value="Organik">Organik</option>
                <option value="Masa konversi">Masa konversi</option>
              </Select>
            </Field>
            {blockForm.organic_status === 'Masa konversi' && (
              <Field label="Mulai konversi">
                <Input
                  type="date"
                  value={blockForm.conversion_started_on ?? ''}
                  onChange={(e) => setBlockForm({ ...blockForm, conversion_started_on: e.target.value })}
                />
              </Field>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" onClick={() => setBlockModalOpen(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Sensor Reading Modal */}
      <Modal
        open={readingModalOpen}
        onClose={() => setReadingModalOpen(false)}
        title={selected ? `Input pembacaan sensor — ${selected.code}` : 'Input pembacaan'}
      >
        <form onSubmit={saveReading} className="space-y-4">
          <div className="rounded-lg border border-line bg-linen/70 p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Pilih contoh kondisi (1 klik)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setReadingForm({ ...preset.data })}
                  className="text-left rounded-lg border border-line bg-surface hover:border-pine/55 hover:bg-moss-soft/30 px-2.5 py-2 transition"
                >
                  <div className="text-xs font-semibold text-ink leading-snug">{preset.label}</div>
                  <div className="text-[10.5px] text-muted mt-0.5 leading-snug">{preset.hint}</div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted">
              Pilih contoh di atas atau ubah angkanya sendiri, lalu klik Simpan untuk melihat hasil analisis AI.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Kelembapan (%)">
              <Input type="number" step="0.1" required value={readingForm.soil_moisture} onChange={(e) => setReadingForm({ ...readingForm, soil_moisture: Number(e.target.value) })} />
            </Field>
            <Field label="Suhu tanah (°C)">
              <Input type="number" step="0.1" required value={readingForm.soil_temp} onChange={(e) => setReadingForm({ ...readingForm, soil_temp: Number(e.target.value) })} />
            </Field>
            <Field label="pH">
              <Input type="number" step="0.1" required value={readingForm.ph} onChange={(e) => setReadingForm({ ...readingForm, ph: Number(e.target.value) })} />
            </Field>
            <Field label="EC (dS/m)">
              <Input type="number" step="0.05" required value={readingForm.ec} onChange={(e) => setReadingForm({ ...readingForm, ec: Number(e.target.value) })} />
            </Field>
            <Field label="N (mg/kg)">
              <Input type="number" step="1" required value={readingForm.n} onChange={(e) => setReadingForm({ ...readingForm, n: Number(e.target.value) })} />
            </Field>
            <Field label="P (mg/kg)">
              <Input type="number" step="1" required value={readingForm.p} onChange={(e) => setReadingForm({ ...readingForm, p: Number(e.target.value) })} />
            </Field>
            <Field label="K (mg/kg)">
              <Input type="number" step="1" required value={readingForm.k} onChange={(e) => setReadingForm({ ...readingForm, k: Number(e.target.value) })} />
            </Field>
            <Field label="Suhu udara (°C)">
              <Input type="number" step="0.1" required value={readingForm.air_temp} onChange={(e) => setReadingForm({ ...readingForm, air_temp: Number(e.target.value) })} />
            </Field>
            <Field label="Kelembapan udara (%)">
              <Input type="number" step="0.1" required value={readingForm.air_humidity} onChange={(e) => setReadingForm({ ...readingForm, air_humidity: Number(e.target.value) })} />
            </Field>
            <Field label="Basah daun (jam)">
              <Input type="number" step="0.5" required value={readingForm.leaf_wetness_h} onChange={(e) => setReadingForm({ ...readingForm, leaf_wetness_h: Number(e.target.value) })} />
            </Field>
            <Field label="Hujan 7 hari (mm)">
              <Input type="number" step="1" required value={readingForm.rain_7d} onChange={(e) => setReadingForm({ ...readingForm, rain_7d: Number(e.target.value) })} />
            </Field>
          </div>
          <p className="text-xs text-muted">Menyimpan pembacaan baru akan menjalankan ulang 4 model lokal secara otomatis.</p>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" onClick={() => setReadingModalOpen(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan & lihat hasil AI</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
