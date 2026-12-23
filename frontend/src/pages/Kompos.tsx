import React, { useCallback, useEffect, useState } from 'react';
import { Flame, Plus, RotateCw, Thermometer } from 'lucide-react';
import { api } from '../api';
import { TrendChart } from '../components/charts';
import { Badge, Button, Card, Field, Input, Modal } from '../components/ui';
import { fmtNum, fmtShortDate } from '../format';
import type { CompostPile, CompostReading } from '../types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function Kompos({ onMutate }: { onMutate?: () => void }) {
  const [piles, setPiles] = useState<CompostPile[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [readings, setReadings] = useState<CompostReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newModal, setNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    code: 'K4',
    materials: '',
    started_on: todayIso(),
    volume_m3: 1.0,
    core_temp: 28,
    moisture: 55,
    cn_ratio: 26,
  });

  const [logModal, setLogModal] = useState(false);
  const [logForm, setLogForm] = useState({
    recorded_on: todayIso(),
    core_temp: 58,
    moisture: 52,
    turned: false,
  });

  const loadPiles = useCallback(async () => {
    setError(null);
    try {
      const list = await api.compost();
      setPiles(list);
      setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data kompos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPiles();
  }, [loadPiles]);

  const selected = piles.find((p) => p.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    let active = true;
    api
      .compostReadings(selected.id)
      .then((rows) => {
        if (active) setReadings(rows);
      })
      .catch(() => {
        if (active) setReadings([]);
      });
    return () => {
      active = false;
    };
  }, [selected?.id, selected?.core_temp, selected?.last_turned_on]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const created = await api.createCompost(newForm);
      setNewModal(false);
      setSelectedId(created.id);
      setNotice(`Tumpukan ${created.code} ditambahkan.`);
      await loadPiles();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat tumpukan kompos.');
    }
  };

  const handleLogReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setNotice(null);
    try {
      await api.addCompostReading(selected.id, logForm);
      setLogModal(false);
      setNotice(`Pengukuran suhu ${selected.code} dicatat.`);
      await loadPiles();
      onMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pengukuran.');
    }
  };

  if (loading) return <div className="py-16 text-xs text-muted">Memuat data kompos…</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Manajemen Kompos
          </h1>
          <p className="text-xs text-muted mt-1">
            Pantau kematangan kompos dari limbah kebun. Suhu panas alami 55–65 °C membantu membunuh bibit penyakit secara alami.
          </p>
        </div>
        <div className="flex gap-2">
          {selected && (
            <Button
              onClick={() => {
                setLogForm({
                  recorded_on: todayIso(),
                  core_temp: selected.core_temp,
                  moisture: selected.moisture,
                  turned: false,
                });
                setLogModal(true);
              }}
            >
              <Thermometer className="w-3.5 h-3.5" /> Catat pengukuran
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => {
              setNewForm({ ...newForm, code: `K${piles.length + 1}` });
              setNewModal(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Tumpukan baru
          </Button>
        </div>
      </div>

      {error && <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3.5 py-2.5">{error}</div>}
      {notice && <div className="text-xs text-moss bg-moss-soft border border-moss/20 rounded-lg px-3.5 py-2.5">{notice}</div>}

      {/* Stage guide bar */}
      <Card className="p-3.5 bg-sand/50 border-line">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
          <span className="font-semibold text-ink">Tahap Kompos:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-ochre" />
            <strong className="text-ink">1. Mesofilik:</strong> tahap awal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-soil" />
            <strong className="text-ink">2. Termofilik (55–65 °C):</strong> panas aktif, perlu dibalik
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-moss" />
            <strong className="text-ink">3. Siap pakai:</strong> sudah dingin & matang
          </span>
        </div>
      </Card>

      {/* Visual Compost Bay Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {piles.map((p) => {
          const isSelected = selectedId === p.id;
          const isReady = p.stage === 'Siap pakai';
          // Scale 20..75 C for thermometer bar
          const tempPct = Math.max(2, Math.min(98, ((p.core_temp - 20) / 55) * 100));
          const zoneLeft = ((55 - 20) / 55) * 100;
          const zoneWidth = ((65 - 55) / 55) * 100;

          return (
            <Card
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`p-5 cursor-pointer transition space-y-4 ${
                isSelected ? 'border-soil ring-1 ring-soil/30' : 'hover:border-soil/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isReady ? 'bg-moss-soft text-moss' : 'bg-soil-soft text-soil'
                    }`}
                  >
                    <Flame className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-serif text-lg font-medium text-ink leading-tight">
                      Tumpukan {p.code}
                    </div>
                    <div className="text-[11px] text-muted">
                      Umur {p.age_days} hr · {fmtNum(p.volume_m3, 1)} m³
                    </div>
                  </div>
                </div>
                <Badge tone={isReady ? 'moss' : 'soil'}>{p.stage}</Badge>
              </div>

              <p className="text-xs text-muted line-clamp-2 min-h-[32px]">{p.materials}</p>

              {/* Thermometer bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Suhu inti</span>
                  <span className="font-mono tabular-nums font-semibold text-ink">
                    {fmtNum(p.core_temp, 0)} °C
                  </span>
                </div>
                <div className="relative h-2.5 rounded bg-sand overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-soil/25 border-x border-soil/40"
                    style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }}
                    title="Fase termofilik 55–65 °C"
                  />
                  <div
                    className="absolute top-0 bottom-0 w-1.5 -ml-0.5 rounded-sm bg-soil"
                    style={{ left: `${tempPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-muted">
                  <span>20 °C</span>
                  <span>Termofilik 55–65</span>
                  <span>75 °C</span>
                </div>
              </div>

              {/* Metrics trio */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line text-center text-xs">
                <div>
                  <div className="text-[10px] text-muted">Kelembapan</div>
                  <div className={`font-mono tabular-nums font-medium mt-0.5 ${p.moisture < 40 || p.moisture > 65 ? 'text-ochre' : 'text-ink'}`}>
                    {fmtNum(p.moisture, 0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted">Rasio C:N (kering:hijau)</div>
                  <div className={`font-mono tabular-nums font-medium mt-0.5 ${p.cn_ratio > 30 ? 'text-ochre' : 'text-ink'}`}>
                    {fmtNum(p.cn_ratio, 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted">Dibalik</div>
                  <div className="font-mono tabular-nums font-medium text-ink mt-0.5">
                    {p.days_since_turn} hr
                  </div>
                </div>
              </div>

              <div className="text-[11px] bg-linen rounded-lg px-2.5 py-2 flex items-center gap-1.5 text-ink">
                <RotateCw className="w-3 h-3 text-soil shrink-0" />
                <span className="truncate">
                  {p.tasks.length > 0 ? p.tasks[0].title : 'Lanjutkan pemantauan rutin'}
                </span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Curve + Checklist */}
      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <Card className="lg:col-span-8 p-5 space-y-3">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">
                Kurva suhu inti — {selected.code}
              </h2>
              <p className="text-xs text-muted">
                Pita hijau 55–65 °C menandai fase termofilik. Titik cokelat menunjukkan hari pembalikan tumpukan.
              </p>
            </div>
            <TrendChart
              data={readings.map((r) => ({
                label: fmtShortDate(r.recorded_on),
                value: r.core_temp,
                highlight: r.turned,
              }))}
              unit=" °C"
              bandMin={55}
              bandMax={65}
              bandLabel="fase termofilik"
              yDomain={[20, 75]}
              stroke="#7A5434"
              height={250}
            />
          </Card>

          <Card className="lg:col-span-4 p-5 space-y-3">
            <div className="pb-2.5 border-b border-line">
              <h2 className="font-serif text-lg font-medium text-ink">
                Jadwal & Tindakan {selected.code}
              </h2>
              <p className="text-xs text-muted">
                Volume {fmtNum(selected.volume_m3, 1)} m³ · terakhir dibalik {selected.days_since_turn} hari lalu
              </p>
            </div>
            {selected.tasks.length === 0 ? (
              <p className="text-xs text-muted py-4">Parameter berada dalam rentang normal.</p>
            ) : (
              <div className="space-y-2.5">
                {selected.tasks.map((t, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg border border-line border-l-[3px] bg-linen/60 p-3 text-xs ${
                      t.priority === 'Tinggi'
                        ? 'border-l-brick'
                        : t.priority === 'Sedang'
                        ? 'border-l-ochre'
                        : 'border-l-moss'
                    }`}
                  >
                    <div className="font-semibold text-ink">{t.title}</div>
                    <p className="text-muted mt-0.5 leading-relaxed">{t.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal open={newModal} onClose={() => setNewModal(false)} title="Tumpukan kompos baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kode">
              <Input required value={newForm.code} onChange={(e) => setNewForm({ ...newForm, code: e.target.value })} />
            </Field>
            <Field label="Tanggal mulai">
              <Input type="date" required value={newForm.started_on} onChange={(e) => setNewForm({ ...newForm, started_on: e.target.value })} />
            </Field>
          </div>
          <Field label="Campuran bahan">
            <Input
              required
              placeholder="Contoh: jerami padi + kotoran sapi + sisa sayur"
              value={newForm.materials}
              onChange={(e) => setNewForm({ ...newForm, materials: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Volume (m³)">
              <Input type="number" step="0.1" required value={newForm.volume_m3} onChange={(e) => setNewForm({ ...newForm, volume_m3: Number(e.target.value) })} />
            </Field>
            <Field label="Suhu (°C)">
              <Input type="number" step="0.5" required value={newForm.core_temp} onChange={(e) => setNewForm({ ...newForm, core_temp: Number(e.target.value) })} />
            </Field>
            <Field label="Kelembapan (%)">
              <Input type="number" step="1" required value={newForm.moisture} onChange={(e) => setNewForm({ ...newForm, moisture: Number(e.target.value) })} />
            </Field>
            <Field label="Rasio C:N">
              <Input type="number" step="1" required value={newForm.cn_ratio} onChange={(e) => setNewForm({ ...newForm, cn_ratio: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" onClick={() => setNewModal(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan</Button>
          </div>
        </form>
      </Modal>

      <Modal open={logModal} onClose={() => setLogModal(false)} title={selected ? `Catat pengukuran — ${selected.code}` : 'Catat pengukuran'}>
        <form onSubmit={handleLogReading} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Field label="Tanggal">
              <Input type="date" required value={logForm.recorded_on} onChange={(e) => setLogForm({ ...logForm, recorded_on: e.target.value })} />
            </Field>
            <Field label="Suhu inti (°C)">
              <Input type="number" step="0.5" required value={logForm.core_temp} onChange={(e) => setLogForm({ ...logForm, core_temp: Number(e.target.value) })} />
            </Field>
            <Field label="Kelembapan (%)">
              <Input type="number" step="1" required value={logForm.moisture} onChange={(e) => setLogForm({ ...logForm, moisture: Number(e.target.value) })} />
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-ink pt-1">
            <input
              type="checkbox"
              checked={logForm.turned}
              onChange={(e) => setLogForm({ ...logForm, turned: e.target.checked })}
              className="accent-moss w-4 h-4"
            />
            Tumpukan dibalik pada tanggal ini
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" onClick={() => setLogModal(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
