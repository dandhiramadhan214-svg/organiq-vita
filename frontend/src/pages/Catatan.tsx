import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Download,
  Droplets,
  HelpCircle,
  Plus,
  Scale,
  Shovel,
  Sprout,
} from 'lucide-react';
import { api } from '../api';
import { CategoryBar } from '../components/charts';
import { Badge, Button, Card, Field, Input, Modal, Select } from '../components/ui';
import { fmtDate, fmtNum } from '../format';
import type { ActivityLog, ActivityType, Block, LogPayload } from '../types';

const ACTIVITY_TYPES: ActivityType[] = [
  'Olah Tanah', 'Penanaman', 'Pemupukan', 'Pengendalian OPT', 'Penyiraman', 'Panen',
];

const ACTIVITY_ICON: Record<ActivityType, React.ComponentType<{ className?: string }>> = {
  'Olah Tanah': Shovel,
  Penanaman: Sprout,
  Pemupukan: Sprout,
  'Pengendalian OPT': Bug,
  Penyiraman: Droplets,
  Panen: Scale,
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_LOG: LogPayload = {
  date: todayIso(),
  block_id: null,
  activity_type: 'Pemupukan',
  input_name: '',
  quantity: 0,
  unit: 'kg',
  notes: '',
};

export default function Catatan() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [monthFilter, setMonthFilter] = useState('');
  const [blockFilter, setBlockFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('Semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityLog | null>(null);
  const [form, setForm] = useState<LogPayload>(EMPTY_LOG);
  const [preview, setPreview] = useState<{ status: string; reason: string } | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [lg, bl] = await Promise.all([
        api.logs({
          month: monthFilter || undefined,
          block_id: blockFilter || undefined,
          type: typeFilter,
        }),
        api.blocks(),
      ]);
      setLogs(lg);
      setBlocks(bl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat catatan budidaya.');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, blockFilter, typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Debounced live compliance preview
  useEffect(() => {
    if (!modalOpen) return;
    if (!form.input_name.trim() && !['Penyiraman', 'Panen', 'Olah Tanah'].includes(form.activity_type)) {
      setPreview(null);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .checkCompliance(form.activity_type, form.input_name)
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [modalOpen, form.activity_type, form.input_name]);

  const counts = useMemo(() => {
    let sesuai = 0;
    let cek = 0;
    let tidak = 0;
    for (const lg of logs) {
      if (lg.compliance === 'Sesuai') sesuai++;
      else if (lg.compliance === 'Perlu cek') cek++;
      else tidak++;
    }
    return { sesuai, cek, tidak };
  }, [logs]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_LOG, block_id: blocks[0]?.id ?? null });
    setPreview(null);
    setModalOpen(true);
  };

  const openEdit = (lg: ActivityLog) => {
    setEditing(lg);
    setForm({
      date: lg.date,
      block_id: lg.block_id,
      activity_type: lg.activity_type,
      input_name: lg.input_name,
      quantity: lg.quantity,
      unit: lg.unit,
      notes: lg.notes,
    });
    setPreview({ status: lg.compliance, reason: lg.compliance_reason });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      if (editing) {
        await api.updateLog(editing.id, form);
        setNotice('Catatan budidaya diperbarui.');
      } else {
        await api.createLog(form);
        setNotice('Catatan budidaya ditambahkan.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    }
  };

  const handleDelete = async (lg: ActivityLog) => {
    if (!window.confirm(`Hapus catatan ${lg.activity_type} pada ${fmtDate(lg.date)}?`)) return;
    try {
      await api.deleteLog(lg.id);
      setNotice('Catatan dihapus.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Catatan Kebun
          </h1>
          <p className="text-xs text-muted mt-1">
            Catat pemupukan & perawatan kebun. Sistem otomatis mengecek apakah bahan tersebut aman untuk standar organik (SNI 6729:2016).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => api.downloadFile('/api/logs/export-csv', 'jejak_audit_sni6729_organiq_vita.csv')}>
            <Download className="w-3.5 h-3.5" /> Ekspor CSV (audit)
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-3.5 h-3.5" /> Tambah catatan
          </Button>
        </div>
      </div>

      {error && <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3.5 py-2.5">{error}</div>}
      {notice && <div className="text-xs text-moss bg-moss-soft border border-moss/20 rounded-lg px-3.5 py-2.5">{notice}</div>}

      {/* Tremor-style compliance summary bar */}
      <Card className="p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-ink">Ringkasan Kepatuhan SNI 6729</span>
          <span className="font-mono text-muted">{logs.length} catatan ditampilkan</span>
        </div>
        <CategoryBar
          segments={[
            { label: 'Sesuai', value: counts.sesuai, colorClass: 'bg-moss' },
            { label: 'Perlu cek', value: counts.cek, colorClass: 'bg-ochre' },
            { label: 'Tidak sesuai', value: counts.tidak, colorClass: 'bg-brick' },
          ]}
        />
      </Card>

      {/* Filter bar */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Bulan">
          <Input type="month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} />
        </Field>
        <Field label="Blok">
          <Select value={blockFilter} onChange={(e) => setBlockFilter(e.target.value)}>
            <option value="">Semua blok</option>
            {blocks.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.code} · {b.crop}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Jenis kegiatan">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="Semua">Semua kegiatan</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </Card>

      {/* Table */}
      <Card className="overflow-x-auto">
        {loading ? (
          <div className="p-8 text-xs text-muted">Memuat catatan…</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-linen/60 text-xs uppercase tracking-wide text-muted">
                <th className="py-3 px-4 font-medium">Tanggal</th>
                <th className="py-3 px-3 font-medium">Blok</th>
                <th className="py-3 px-3 font-medium">Kegiatan</th>
                <th className="py-3 px-3 font-medium">Bahan / Input</th>
                <th className="py-3 px-3 font-medium text-right">Jumlah</th>
                <th className="py-3 px-3 font-medium">Kepatuhan</th>
                <th className="py-3 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {logs.map((lg) => {
                const Icon = ACTIVITY_ICON[lg.activity_type] ?? Sprout;
                return (
                  <tr key={lg.id} className="hover:bg-linen/50 transition">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">{fmtDate(lg.date)}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-xs whitespace-nowrap">
                      {lg.block_code ? `${lg.block_code} ${lg.block_crop ?? ''}` : '-'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                        <Icon className="w-3.5 h-3.5 text-muted" />
                        {lg.activity_type}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-ink font-medium">{lg.input_name || '-'}</div>
                      {lg.notes && <div className="text-xs text-muted mt-0.5">{lg.notes}</div>}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap text-xs">
                      {lg.quantity > 0 ? `${fmtNum(lg.quantity, lg.quantity % 1 ? 1 : 0)} ${lg.unit}` : '-'}
                    </td>
                    <td className="py-3 px-3" title={lg.compliance_reason}>
                      <Badge
                        tone={
                          lg.compliance === 'Tidak sesuai'
                            ? 'brick'
                            : lg.compliance === 'Perlu cek'
                            ? 'ochre'
                            : 'moss'
                        }
                      >
                        {lg.compliance}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5 text-xs">
                      <button onClick={() => openEdit(lg)} className="text-muted hover:text-ink underline">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(lg)} className="text-brick hover:underline">
                        Hapus
                      </button>
                    </td>
                  </tr>
                );
              })}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-muted">
                    Tidak ada catatan untuk filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit catatan budidaya' : 'Tambah catatan budidaya'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal">
              <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="Blok">
              <Select
                value={form.block_id !== null ? String(form.block_id) : ''}
                onChange={(e) => setForm({ ...form, block_id: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">Umum / tidak spesifik</option>
                {blocks.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.code} · {b.crop}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Jenis kegiatan">
            <Select
              value={form.activity_type}
              onChange={(e) => setForm({ ...form, activity_type: e.target.value as ActivityType })}
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field
            label="Nama bahan / input"
            hint={
              <div className="space-y-2 mt-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted">Contoh cepat:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        activity_type: 'Pemupukan',
                        input_name: 'Pupuk Urea',
                        quantity: 5,
                        unit: 'kg',
                      }))
                    }
                    className="px-2 py-0.5 rounded-md border border-brick/30 bg-brick-soft/60 text-brick text-[11px] font-medium hover:bg-brick-soft transition"
                  >
                    Pupuk Urea (Kimia)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        activity_type: 'Pemupukan',
                        input_name: 'Kompos matang K1',
                        quantity: 40,
                        unit: 'kg',
                      }))
                    }
                    className="px-2 py-0.5 rounded-md border border-moss/30 bg-moss-soft/60 text-moss text-[11px] font-medium hover:bg-moss-soft transition"
                  >
                    Kompos Matang K1 (Organik)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        activity_type: 'Pemupukan',
                        input_name: 'Pupuk daun Super Grow',
                        quantity: 2,
                        unit: 'L',
                      }))
                    }
                    className="px-2 py-0.5 rounded-md border border-ochre/30 bg-ochre-soft/60 text-ochre text-[11px] font-medium hover:bg-ochre-soft transition"
                  >
                    Pupuk Daun Merk X (Perlu Cek)
                  </button>
                </div>
                {preview && (
                  <div
                    className={`rounded-lg px-2.5 py-2 text-xs flex items-start gap-1.5 border ${
                      preview.status === 'Tidak sesuai'
                        ? 'bg-brick-soft border-brick/20 text-brick'
                        : preview.status === 'Perlu cek'
                        ? 'bg-ochre-soft border-ochre/20 text-ochre'
                        : 'bg-moss-soft border-moss/20 text-moss'
                    }`}
                  >
                    {preview.status === 'Tidak sesuai' ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : preview.status === 'Perlu cek' ? (
                      <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>
                      <strong>{preview.status}</strong> — {preview.reason}
                    </span>
                  </div>
                )}
              </div>
            }
          >
            <Input
              placeholder="Contoh: Kompos matang, Trichoderma harzianum, atau Urea"
              value={form.input_name}
              onChange={(e) => setForm({ ...form, input_name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jumlah">
              <Input
                type="number"
                step="0.1"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </Field>
            <Field label="Satuan">
              <Input
                placeholder="kg / L / bibit"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Catatan tambahan">
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" variant="primary">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
