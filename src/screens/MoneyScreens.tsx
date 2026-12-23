import { useMemo, useState } from 'react';
import { useStore } from '../store/store';
import { activeCategories, alive, balanceOf, budgetFor, budgetUsage, categoryName, expenseByCategory, sumByType, transactionsOfMonth, walletBalances, walletLabel } from '../core/finance';
import { parseAmount, validateTransfer } from '../core/money';
import { walletSetupFor } from '../core/migrate';
import { withWalletSetup } from '../core/demo';
import { upsertById } from '../core/upsert';
import { formatDateShort, formatRupiah, formatSigned, formatTime, monthKey, monthLabel, monthShortLabel } from '../core/format';
import { localDateKey } from '../core/id';
import { Button, Card, Chip, Dialog, EmptyState, Field, HeroHeader, IconButton, Panel, ProgressBar, SectionTitle, SelectInput, Sheet, Tag, TextArea, TextInput } from '../components/ui';
import { Icon, categoryIcon } from '../components/Icon';
import type { Route } from '../lib/router';
import type { PaymentType, TransactionType } from '../core/types';

/* ---------------- Beranda Keuangan (P19, varian label) ---------------- */

export function MoneyScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const ym = monthKey(new Date());
  const txs = transactionsOfMonth(state, ym);
  const usage = budgetUsage(state, ym);
  const recent = [...txs].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 3);
  const wallets = walletBalances(state);
  const setup = walletSetupFor(state, state.currentUserId);

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-surface border-b border-border-subtle">
        <div className="max-w-[390px] mx-auto w-full px-5 pt-5 pb-4 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-headline-lg text-text">Keuangan</h1>
            <p className="text-label-sm text-text-muted">IDR</p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ name: 'budget' })}
            className="min-h-[48px] px-3.5 rounded-button border border-border-control bg-surface text-label-md text-text"
          >
            Atur anggaran
          </button>
        </div>
      </header>

      <main className="flex-1 bg-background px-5 py-4 pb-32 flex flex-col gap-5">
        <div className="max-w-[390px] mx-auto w-full flex flex-col gap-5">
          <section aria-label="Saldo dompet" className="grid grid-cols-2 gap-3 items-stretch">
            {(['cash', 'cashless'] as const).map((w) => (
              <Card key={w} className="p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <Icon name={w === 'cash' ? 'wallet' : 'signal'} size={20} />
                  <span className="text-label-md text-text-secondary">{walletLabel[w]}</span>
                </div>
                <span className="text-title-md text-text tabular-nums">{formatRupiah(wallets[w])}</span>
              </Card>
            ))}
          </section>
          <div className="flex items-center justify-end gap-2 -mt-2">
            {setup.isDemo && <Tag>Contoh</Tag>}
            <button type="button" onClick={() => navigate({ name: 'opening' })} className="min-h-[40px] px-2 text-label-md text-primary">
              Atur saldo awal
            </button>
          </div>

          <Button variant="secondary" onClick={() => navigate({ name: 'transfer' })}>
            <Icon name="transfer" size={20} /> Transfer antar-dompet
          </Button>

          <section aria-label="Ringkasan bulan ini" className="grid grid-cols-2 gap-3 items-stretch">
            <Card className="p-4 flex flex-col gap-1.5">
              <span className="text-label-sm text-text-muted">Pemasukan</span>
              <span className="text-title-md text-success tabular-nums">{formatSigned(sumByType(txs, 'income'), 'income')}</span>
            </Card>
            <Card className="p-4 flex flex-col gap-1.5">
              <span className="text-label-sm text-text-muted">Pengeluaran</span>
              <span className="text-title-md text-text tabular-nums">{formatSigned(sumByType(txs, 'expense'), 'expense')}</span>
            </Card>
          </section>

          <section aria-labelledby="money-budget">
            <Card className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 id="money-budget" className="text-title-md text-text">Anggaran bulan ini</h2>
                {usage && <span className="text-label-md text-primary tabular-nums">{usage.percent}%</span>}
              </div>
              {usage ? (
                <>
                  <ProgressBar value={usage.percent} label="Pemakaian anggaran" />
                  <div className="flex items-center justify-between gap-2 text-body-sm tabular-nums flex-wrap">
                    <span className="text-text-secondary">Terpakai {formatRupiah(usage.used)} dari {formatRupiah(usage.limit)}</span>
                    <span className={usage.over ? 'text-danger text-label-sm' : 'text-label-sm text-text'}>
                      {usage.over ? `Terlampaui ${formatRupiah(usage.used - usage.limit)}` : `Sisa ${formatRupiah(usage.remaining)}`}
                    </span>
                  </div>
                  <button type="button" onClick={() => navigate({ name: 'budget' })} className="text-left min-h-[40px] text-label-md text-primary">
                    Kelola anggaran
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => navigate({ name: 'budget' })} className="text-left min-h-[40px] text-body-sm text-primary">
                  Belum ada anggaran bulan ini. Atur anggaran.
                </button>
              )}
            </Card>
          </section>

          <section aria-labelledby="money-recent" className="flex flex-col gap-3">
            <SectionTitle
              action={
                <button type="button" onClick={() => navigate({ name: 'transactions' })} className="min-h-[48px] px-2 text-label-md text-primary rounded-tag">
                  Lihat semua
                </button>
              }
            >
              <span id="money-recent">Transaksi terbaru</span>
            </SectionTitle>
            {recent.length === 0 ? (
              <EmptyState
                icon="wallet"
                title="Belum ada transaksi. Catat pemasukan atau pengeluaran pertamamu."
                action={
                  <button type="button" onClick={() => navigate({ name: 'transactionForm' })} className="min-h-[48px] px-3 text-label-md text-primary">
                    Catat transaksi
                  </button>
                }
              />
            ) : (
              <Card className="divide-y divide-border-subtle overflow-hidden">
                {recent.map((t) => (
                  <button key={t.id} type="button" onClick={() => navigate({ name: 'transactionDetail', params: { id: t.id } })} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-muted">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-primary shrink-0">
                        <Icon name={categoryIcon(categoryName(state, t.categoryId))} size={20} />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-label-lg text-text truncate">{t.note || categoryName(state, t.categoryId)}</span>
                        <span className="text-body-sm text-text-secondary tabular-nums flex items-center gap-1.5 flex-wrap">
                          {new Date(t.occurredAt).getDate()} {monthShortLabel(monthKey(new Date(t.occurredAt)))} • {walletLabel[t.paymentType]}
                          {t.isDemo && <Tag>Contoh</Tag>}
                        </span>
                      </div>
                    </div>
                    <span className="text-label-lg text-text tabular-nums shrink-0">{formatSigned(t.amountMinor, t.type)}</span>
                  </button>
                ))}
              </Card>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => navigate({ name: 'report' })}>
              Laporan
            </Button>
            <Button variant="secondary" onClick={() => navigate({ name: 'categories' })}>
              Kategori
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---------------- Semua transaksi (P21) ---------------- */

export function TransactionsScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const ym = monthKey(new Date());
  const [type, setType] = useState<'semua' | TransactionType>('semua');
  const [payment, setPayment] = useState<'semua' | PaymentType>('semua');
  const [filterOpen, setFilterOpen] = useState(false);

  const list = transactionsOfMonth(state, ym)
    .filter((t) => (type === 'semua' || t.type === type) && (payment === 'semua' || t.paymentType === payment))
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const groups = new Map<string, typeof list>();
  for (const t of list) {
    const key = localDateKey(new Date(t.occurredAt));
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Semua transaksi" />
      <Panel>
        <div className="flex items-center gap-2 flex-wrap">
          <Chip selected={type === 'semua' && payment === 'semua'} onClick={() => { setType('semua'); setPayment('semua'); }}>
            Semua
          </Chip>
          {(['income', 'expense'] as const).map((t) => (
            <Chip key={t} selected={type === t} onClick={() => setType(t)}>
              {t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
            </Chip>
          ))}
          <button type="button" onClick={() => setFilterOpen(true)} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-label-md border border-border-subtle bg-surface text-text-secondary">
            <Icon name="filter" size={16} />
            {payment === 'semua' ? 'Filter' : walletLabel[payment]}
          </button>
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon="wallet"
            title="Belum ada transaksi pada bulan ini."
            action={
              <button type="button" onClick={() => navigate({ name: 'transactionForm' })} className="min-h-[48px] px-3 text-label-md text-primary">
                Catat transaksi
              </button>
            }
          />
        ) : (
          [...groups.entries()].map(([date, items]) => (
            <section key={date} className="flex flex-col gap-2" aria-label={formatDateShort(`${date}T00:00:00`)}>
              <h2 className="text-label-md text-text-muted">{formatDateShort(`${date}T00:00:00`)}</h2>
              <Card className="divide-y divide-border-subtle overflow-hidden">
                {items.map((t) => (
                  <button key={t.id} type="button" onClick={() => navigate({ name: 'transactionDetail', params: { id: t.id } })} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-muted">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-primary shrink-0">
                        <Icon name={categoryIcon(categoryName(state, t.categoryId))} size={20} />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-label-lg text-text truncate">{t.note || categoryName(state, t.categoryId)}</span>
                        <span className="text-body-sm text-text-secondary flex items-center gap-1.5 flex-wrap">
                          {categoryName(state, t.categoryId)} • {walletLabel[t.paymentType]}
                          {t.isDemo && <Tag>Contoh</Tag>}
                        </span>
                      </div>
                    </div>
                    <span className="text-label-lg text-text tabular-nums shrink-0">{formatSigned(t.amountMinor, t.type)}</span>
                  </button>
                ))}
              </Card>
            </section>
          ))
        )}
      </Panel>

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter transaksi">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-label-md text-text">Dompet</span>
            <div className="flex flex-wrap gap-2">
              {(['semua', 'cash', 'cashless'] as const).map((p) => (
                <Chip key={p} selected={payment === p} onClick={() => setPayment(p)}>
                  {p === 'semua' ? 'Semua' : walletLabel[p]}
                </Chip>
              ))}
            </div>
          </div>
          <Button onClick={() => setFilterOpen(false)}>Terapkan filter</Button>
        </div>
      </Sheet>
    </div>
  );
}

/* ---------------- Catat / edit transaksi (P22 + P24) ---------------- */

export function TransactionFormScreen({ id, type: initialType, navigate }: { id?: string; type?: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const editing = useMemo(() => state.transactions.find((t) => t.id === id && !t.deletedAt), [state.transactions, id]);
  const [draftId] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<TransactionType>(editing?.type ?? (initialType === 'income' ? 'income' : 'expense'));
  const [amount, setAmount] = useState(editing ? String(editing.amountMinor) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '');
  const [date, setDate] = useState(editing ? localDateKey(new Date(editing.occurredAt)) : localDateKey(new Date()));
  const [paymentType, setPaymentType] = useState<PaymentType>(editing?.paymentType ?? 'cashless');
  const [note, setNote] = useState(editing?.note ?? '');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const categories = activeCategories(state).filter((c) => c.transactionType === type);
  const selectedCategory = categories.find((c) => c.id === categoryId);
  const parsedAmount = parseAmount(amount);
  const amountNumber = parsedAmount.ok ? parsedAmount.value : 0;
  const wallets = walletBalances(state);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!parsedAmount.ok) e.amount = parsedAmount.error;
    if (!categoryId) e.category = 'Kategori perlu dipilih';
    if (!date) e.date = 'Tanggal perlu diisi';
    if (date > localDateKey(new Date())) e.date = 'Tanggal tidak boleh di masa depan';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (!parsedAmount.ok) return;
    const amountValue = parsedAmount.value;

    const ts = new Date().toISOString();
    const base = editing ? new Date(editing.occurredAt) : new Date();
    const [y, m, d] = date.split('-').map(Number);
    const occurredAt = new Date(y, m - 1, d, base.getHours(), base.getMinutes()).toISOString();
    const result = update((s) =>
      editing
        ? {
            ...s,
            transactions: s.transactions.map((t) =>
              t.id === editing.id ? { ...t, type, amountMinor: amountValue, categoryId, occurredAt, paymentType, note: note.trim() || undefined, updatedAt: ts } : t,
            ),
          }
        : {
            ...s,
            transactions: upsertById(s.transactions, {
              id: draftId,
              ownerUid: s.currentUserId ?? '',
              createdAt: ts,
              updatedAt: ts,
              type,
              amountMinor: amountValue,
              currencyCode: 'IDR',
              occurredAt,
              categoryId,
              paymentType,
              note: note.trim() || undefined,
            }),
          },
    );
    if (result === 'saved') navigate({ name: 'money' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title={editing ? 'Edit transaksi' : 'Catat transaksi'} />

      <main className="flex-1 bg-background px-5 py-5 pb-32 flex flex-col gap-4">
        <form onSubmit={submit} noValidate className="max-w-[390px] mx-auto w-full flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Jenis transaksi">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={type === t}
                onClick={() => {
                  setType(t);
                  setCategoryId('');
                }}
                className={`min-h-[48px] rounded-button text-label-md border ${
                  type === t ? 'bg-primary-container text-on-primary-container border-primary' : 'bg-surface text-text-secondary border-border-subtle'
                }`}
              >
                {t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
              </button>
            ))}
          </div>

          <Card className="p-5 flex flex-col gap-4">
            <Field label="Nominal (IDR)" htmlFor="tx-amount" error={errors.amount}>
              <TextInput
                id="tx-amount"
                inputMode="numeric"
                value={amount}
                invalid={!!errors.amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 25000"
              />
            </Field>
            {amountNumber > 0 && <p className="text-body-sm text-text-secondary tabular-nums -mt-2">{formatRupiah(amountNumber)}</p>}

            <div className="flex flex-col gap-1.5">
              <span className="text-label-md text-text">Kategori</span>
              <button type="button" onClick={() => setCategoryOpen(true)} aria-haspopup="dialog" className="w-full min-h-[52px] px-4 rounded-input bg-surface border border-border-control flex items-center justify-between text-body-md">
                <span className={selectedCategory ? 'text-text' : 'text-text-muted'}>{selectedCategory?.name ?? 'Pilih kategori'}</span>
                <Icon name="chevronDown" size={20} className="text-text-secondary" />
              </button>
              {errors.category && <p className="text-body-sm text-danger">{errors.category}</p>}
            </div>

            <Field label="Tanggal" htmlFor="tx-date" error={errors.date}>
              <TextInput id="tx-date" type="date" value={date} max={localDateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
            </Field>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-md text-text mb-1">Dompet</legend>
              <div className="flex gap-2">
                {(['cash', 'cashless'] as const).map((p) => (
                  <Chip key={p} selected={paymentType === p} onClick={() => setPaymentType(p)}>
                    {walletLabel[p]} • {formatRupiah(wallets[p])}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <Field label="Catatan" htmlFor="tx-note">
              <TextArea id="tx-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
            </Field>
          </Card>

          <Button type="submit" className="rounded-full">Simpan transaksi</Button>
        </form>
      </main>

      <Sheet open={categoryOpen} onClose={() => setCategoryOpen(false)} title="Pilih kategori">
        {categories.length === 0 ? (
          <div className="flex flex-col gap-3 py-2">
            <p className="text-body-md text-text-secondary">Belum ada kategori {type === 'expense' ? 'pengeluaran' : 'pemasukan'}.</p>
            <Button variant="secondary" onClick={() => navigate({ name: 'categoryForm' })}>
              Tambah kategori
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategoryId(c.id);
                  setCategoryOpen(false);
                }}
                aria-pressed={categoryId === c.id}
                className={`min-h-[88px] rounded-input border p-2 flex flex-col items-center justify-center gap-1.5 ${
                  categoryId === c.id ? 'bg-primary-container border-primary text-on-primary-container' : 'bg-surface border-border-subtle text-text-secondary'
                }`}
              >
                <Icon name={categoryIcon(c.name)} size={22} />
                <span className="text-label-md text-center break-words leading-tight">{c.name}</span>
                {categoryId === c.id && <Icon name="check" size={14} />}
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => navigate({ name: 'categories' })} className="mt-3 min-h-[48px] text-label-md text-primary w-full text-left">
          Kelola kategori
        </button>
      </Sheet>
    </div>
  );
}

/* ---------------- Detail transaksi (P23) ---------------- */

export function TransactionDetailScreen({ id, navigate }: { id: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const t = state.transactions.find((x) => x.id === id && !x.deletedAt);
  if (!t) {
    return (
      <div className="flex flex-col min-h-full">
        <HeroHeader back={() => navigate({ name: 'money' })} title="Detail transaksi" />
        <Panel>
          <Card className="p-5 text-body-md text-text-secondary">Transaksi ini sudah dihapus atau tidak ditemukan.</Card>
        </Panel>
      </div>
    );
  }
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader
        back={() => navigate({ name: 'money' })}
        title="Detail transaksi"
        right={<IconButton icon="edit" label="Edit transaksi" onClick={() => navigate({ name: 'transactionForm', params: { id: t.id } })} />}
      />
      <Panel>
        <div className="flex flex-col gap-1 px-1">
          <span className="text-body-sm text-text-muted inline-flex items-center gap-2">
            {t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
            {t.isDemo && <Tag>Contoh</Tag>}
          </span>
          <h1 className="text-display-lg text-text tabular-nums">{formatSigned(t.amountMinor, t.type)}</h1>
          <span className="text-body-md text-text-secondary">{categoryName(state, t.categoryId)}</span>
        </div>

        <Card className="p-5 flex flex-col gap-4">
          <Row label="Tanggal">
            <span className="tabular-nums">{formatDateShort(t.occurredAt)} • {formatTime(new Date(t.occurredAt))}</span>
          </Row>
          <Row label="Dompet">{walletLabel[t.paymentType]}</Row>
          <Row label="Catatan">{t.note || 'Tidak ada catatan'}</Row>
        </Card>

        <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
          Hapus transaksi
        </Button>
      </Panel>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus transaksi ini?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                update((s) => ({ ...s, transactions: s.transactions.map((x) => (x.id === t.id ? { ...x, deletedAt: new Date().toISOString() } : x)) }));
                navigate({ name: 'money' });
              }}
            >
              Hapus
            </Button>
          </>
        }
      >
        {formatSigned(t.amountMinor, t.type)} pada {formatDateShort(t.occurredAt)} akan dihapus dari saldo dan laporan.
      </Dialog>
    </div>
  );
}

/* ---------------- Kelola kategori (P25, P26) ---------------- */

export function CategoriesScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const categories = alive(state.categories);
  const used = (id: string) => alive(state.transactions).some((t) => t.categoryId === id);
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Kelola kategori" />
      <Panel>
        <p className="text-body-sm text-text-secondary px-1">
          Kategori yang sudah dipakai transaksi diarsipkan, bukan dihapus, agar riwayat tetap utuh.
        </p>
        {(['expense', 'income'] as const).map((type) => (
          <section key={type} className="flex flex-col gap-2" aria-label={type === 'expense' ? 'Pengeluaran' : 'Pemasukan'}>
            <h2 className="text-title-md text-text">{type === 'expense' ? 'Pengeluaran' : 'Pemasukan'}</h2>
            {categories.filter((c) => c.transactionType === type).length === 0 ? (
              <Card className="p-4 text-body-sm text-text-secondary">Belum ada kategori.</Card>
            ) : (
              <Card className="divide-y divide-border-subtle overflow-hidden">
                {categories
                  .filter((c) => c.transactionType === type)
                  .map((c) => (
                    <div key={c.id} className="flex items-center gap-3 p-3">
                      <span className="w-10 h-10 rounded-full bg-surface-muted text-primary inline-flex items-center justify-center shrink-0">
                        <Icon name={categoryIcon(c.name)} size={20} />
                      </span>
                      <button type="button" onClick={() => navigate({ name: 'categoryForm', params: { id: c.id } })} className="flex-1 text-left text-body-md text-text min-h-[48px] flex items-center gap-2 flex-wrap">
                        {c.name}
                        {c.isDemo && <Tag>Contoh</Tag>}
                        {c.archivedAt && <Tag>Arsip</Tag>}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          update((s) => ({
                            ...s,
                            categories: s.categories.map((x) => {
                              if (x.id !== c.id) return x;
                              if (c.archivedAt) return { ...x, archivedAt: undefined };
                              if (used(c.id)) return { ...x, archivedAt: new Date().toISOString() };
                              return { ...x, deletedAt: new Date().toISOString() };
                            }),
                          }))
                        }
                        aria-label={`${c.archivedAt ? 'Pulihkan' : used(c.id) ? 'Arsipkan' : 'Hapus'} kategori ${c.name}`}
                        className="min-h-[48px] px-3 text-label-md text-text-secondary"
                      >
                        {c.archivedAt ? 'Pulihkan' : used(c.id) ? 'Arsipkan' : 'Hapus'}
                      </button>
                    </div>
                  ))}
              </Card>
            )}
          </section>
        ))}
        <Button variant="secondary" onClick={() => navigate({ name: 'categoryForm' })}>
          Tambah kategori
        </Button>
      </Panel>
    </div>
  );
}

export function CategoryFormScreen({ id, navigate }: { id?: string; navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const editing = state.categories.find((c) => c.id === id);
  const [draftId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<TransactionType>(editing?.transactionType ?? 'expense');
  const [error, setError] = useState('');

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError('Nama kategori perlu diisi');
      return;
    }
    const ts = new Date().toISOString();
    const result = update((s) =>
      editing
        ? { ...s, categories: s.categories.map((c) => (c.id === editing.id ? { ...c, name: name.trim(), transactionType: type, updatedAt: ts } : c)) }
        : {
            ...s,
            categories: upsertById(s.categories, { id: draftId, ownerUid: s.currentUserId ?? '', createdAt: ts, updatedAt: ts, name: name.trim(), transactionType: type }),
          },
    );
    if (result === 'saved') navigate({ name: 'categories' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'categories' })} title={editing ? 'Edit kategori' : 'Tambah kategori'} />
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Nama kategori" htmlFor="cat-name" error={error}>
              <TextInput id="cat-name" value={name} invalid={!!error} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Makan" />
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-md text-text mb-1">Jenis transaksi</legend>
              <div className="flex gap-2">
                {(['expense', 'income'] as const).map((t) => (
                  <Chip key={t} selected={type === t} onClick={() => setType(t)}>
                    {t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
                  </Chip>
                ))}
              </div>
            </fieldset>
            {editing && <p className="text-body-sm text-text-muted">Mengubah jenis kategori yang sudah dipakai transaksi tidak memindahkan riwayat secara otomatis.</p>}
          </Card>
          <Button type="submit">Simpan kategori</Button>
        </form>
      </Panel>
    </div>
  );
}

/* ---------------- Anggaran (P27, P28) ---------------- */

export function BudgetScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const ym = monthKey(new Date());
  const usage = budgetUsage(state, ym);
  const budget = budgetFor(state, ym);
  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Anggaran" />
      <Panel>
        <div className="flex flex-col gap-1 px-1">
          <span className="text-body-sm text-text-muted inline-flex items-center gap-2">
            {monthLabel(ym)}
            {budget?.isDemo && <Tag>Contoh</Tag>}
          </span>
          <h1 className="text-headline-lg text-text">Anggaran total bulanan</h1>
        </div>

        {usage ? (
          <Card className="p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-label-sm text-text-muted">Batas</span>
              <span className="text-title-md text-text tabular-nums">{formatRupiah(usage.limit)}</span>
            </div>
            <ProgressBar value={usage.percent} label="Pemakaian anggaran" />
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-label-sm text-text-muted">Terpakai</span>
                <span className="text-label-md text-text tabular-nums">{formatRupiah(usage.used)}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-label-sm text-text-muted">{usage.over ? 'Kelebihan' : 'Sisa'}</span>
                <span className={`text-label-md tabular-nums ${usage.over ? 'text-danger' : 'text-text'}`}>
                  {formatRupiah(Math.abs(usage.remaining))}
                </span>
              </div>
            </div>
            {usage.over && <Tag tone="danger">Terlampaui {formatRupiah(usage.used - usage.limit)}</Tag>}
            <Button variant="secondary" onClick={() => navigate({ name: 'budgetForm' })}>
              Edit anggaran
            </Button>
          </Card>
        ) : (
          <EmptyState
            icon="wallet"
            title="Belum ada anggaran bulan ini."
            action={
              <button type="button" onClick={() => navigate({ name: 'budgetForm' })} className="min-h-[48px] px-3 text-label-md text-primary">
                Atur anggaran
              </button>
            }
          />
        )}

        <Card className="p-5 flex flex-col gap-2">
          <h2 className="text-title-md text-text">Ringkasan per kategori</h2>
          {expenseByCategory(state, ym).length === 0 ? (
            <p className="text-body-sm text-text-secondary">Belum ada pengeluaran bulan ini.</p>
          ) : (
            expenseByCategory(state, ym).map((row) => (
              <div key={row.categoryId} className="flex items-center justify-between gap-3 text-body-md">
                <span className="text-text-secondary">{categoryName(state, row.categoryId)}</span>
                <span className="text-text tabular-nums">{formatRupiah(row.total)}</span>
              </div>
            ))
          )}
          <p className="text-body-sm text-text-muted">Anggaran per kategori belum dipakai pada versi ini.</p>
        </Card>
      </Panel>
    </div>
  );
}

export function BudgetFormScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update } = useStore();
  const ym = monthKey(new Date());
  const existing = state.budgets.find((b) => b.periodYearMonth === ym && !b.deletedAt);
  const [amount, setAmount] = useState(existing ? String(existing.limitMinor) : '');
  const [error, setError] = useState('');
  const parsed = parseAmount(amount);
  const value = parsed.ok ? parsed.value : 0;

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError('');
    const limitMinor = parsed.value;
    const ts = new Date().toISOString();
    const result = update((s) =>
      existing
        ? { ...s, budgets: s.budgets.map((b) => (b.id === existing.id ? { ...b, limitMinor, updatedAt: ts } : b)) }
        : {
            ...s,
            budgets: [...s.budgets, { id: crypto.randomUUID(), ownerUid: s.currentUserId ?? '', createdAt: ts, updatedAt: ts, periodYearMonth: ym, limitMinor, currencyCode: 'IDR' }],
          },
    );
    if (result === 'saved') navigate({ name: 'budget' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'budget' })} title={existing ? 'Edit anggaran' : 'Atur anggaran'} />
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Bulan" htmlFor="budget-month">
              <SelectInput id="budget-month" value={ym} disabled>
                <option value={ym}>{monthLabel(ym)}</option>
              </SelectInput>
            </Field>
            <Field label="Nominal batas (IDR)" htmlFor="budget-amount" error={error} hint="Anggaran berfungsi sebagai peringatan, bukan larangan mencatat pengeluaran.">
              <TextInput id="budget-amount" inputMode="numeric" value={amount} invalid={!!error} onChange={(e) => setAmount(e.target.value)} placeholder="500000" />
            </Field>
            {value > 0 && <p className="text-body-sm text-text-secondary tabular-nums">{formatRupiah(value)}</p>}
          </Card>
          <Button type="submit">Simpan anggaran</Button>
        </form>
      </Panel>
    </div>
  );
}

/* ---------------- Laporan bulanan (P29) ---------------- */

export function ReportScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state } = useStore();
  const [ym, setYm] = useState(monthKey(new Date()));
  const txs = transactionsOfMonth(state, ym);
  const income = sumByType(txs, 'income');
  const expense = sumByType(txs, 'expense');
  const net = income - expense;
  const byCategory = expenseByCategory(state, ym);
  const max = byCategory[0]?.total ?? 0;
  const balance = balanceOf(state);

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Laporan bulanan" />
      <Panel>
        <div className="flex items-center gap-2">
          <IconButton icon="back" label="Bulan sebelumnya" onClick={() => setYm(shiftMonth(ym, -1))} />
          <span className="flex-1 text-center text-title-md text-text">{monthLabel(ym)}</span>
          <IconButton icon="chevronRight" label="Bulan berikutnya" onClick={() => setYm(shiftMonth(ym, 1))} />
        </div>

        <Card className="p-5 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-label-sm text-text-muted">Pemasukan</span>
              <span className="text-label-md text-success tabular-nums">{formatSigned(income, 'income')}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-label-sm text-text-muted">Pengeluaran</span>
              <span className="text-label-md text-text tabular-nums">{formatSigned(expense, 'expense')}</span>
            </div>
          </div>
          <div className="border-t border-border-subtle pt-3 flex items-center justify-between">
            <span className="text-label-sm text-text-muted">Selisih bersih</span>
            <span className="text-title-md text-text tabular-nums">{net < 0 ? `-${formatRupiah(Math.abs(net))}` : `+${formatRupiah(net)}`}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-label-sm text-text-muted">Saldo akhir tercatat</span>
            <span className="text-label-md text-text tabular-nums">{formatRupiah(balance)}</span>
          </div>
          <p className="text-body-sm text-text-muted">Selisih bersih berbeda dari saldo akhir: saldo mencakup semua transaksi yang pernah dicatat.</p>
        </Card>

        <Card className="p-5 flex flex-col gap-3">
          <h2 className="text-title-md text-text">Pengeluaran per kategori</h2>
          {byCategory.length === 0 ? (
            <p className="text-body-sm text-text-secondary">Belum ada pengeluaran pada bulan ini.</p>
          ) : (
            byCategory.map((row) => (
              <div key={row.categoryId} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="text-text-secondary">{categoryName(state, row.categoryId)}</span>
                  <span className="text-text tabular-nums">{formatRupiah(row.total)}</span>
                </div>
                <div className="h-2 rounded-full bg-progress-track overflow-hidden" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${max > 0 ? Math.round((row.total / max) * 100) : 0}%` }} />
                </div>
              </div>
            ))
          )}
        </Card>
      </Panel>
    </div>
  );
}

/* ---------------- Transfer antar-dompet (P30) ---------------- */

export function TransferScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update, notify } = useStore();
  const wallets = walletBalances(state);
  const [draftId] = useState(() => crypto.randomUUID());
  const [from, setFrom] = useState<PaymentType>('cash');
  const to: PaymentType = from === 'cash' ? 'cashless' : 'cash';
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(localDateKey(new Date()));
  const [error, setError] = useState('');
  const parsed = parseAmount(amount);
  const value = parsed.ok ? parsed.value : 0;
  const after = { ...wallets, [from]: wallets[from] - value, [to]: wallets[to] + value };

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const problem = validateTransfer(wallets, from, to, amount);
    if (problem) return setError(problem);
    if (!parsed.ok) return setError(parsed.error);
    setError('');
    const transferAmount = parsed.value;
    const ts = new Date().toISOString();
    const [y, m, d] = date.split('-').map(Number);
    const occurredAt = new Date(y, m - 1, d, new Date().getHours(), new Date().getMinutes()).toISOString();
    const result = update((s) => ({
      ...s,
      transfers: upsertById(s.transfers, { id: draftId, ownerUid: s.currentUserId ?? '', createdAt: ts, updatedAt: ts, fromWallet: from, toWallet: to, amountMinor: transferAmount, occurredAt }),
    }));
    if (result !== 'saved') return;
    notify(`Transfer ${formatRupiah(transferAmount)} dari ${walletLabel[from]} ke ${walletLabel[to]} tersimpan di perangkat ini`);
    navigate({ name: 'money' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Transfer antar-dompet" />
      <Panel>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-md text-text mb-1">Dompet asal</legend>
              <div className="flex gap-2">
                {(['cash', 'cashless'] as const).map((w) => (
                  <Chip key={w} selected={from === w} onClick={() => setFrom(w)}>
                    {walletLabel[w]} • {formatRupiah(wallets[w])}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <Field label="Nominal (IDR)" htmlFor="transfer-amount" error={error}>
              <TextInput id="transfer-amount" inputMode="numeric" value={amount} invalid={!!error} onChange={(e) => setAmount(e.target.value)} placeholder="50000" />
            </Field>

            <Field label="Tanggal" htmlFor="transfer-date">
              <TextInput id="transfer-date" type="date" value={date} max={localDateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
            </Field>

            <div className="bg-surface-muted rounded-input p-4 flex flex-col gap-2">
              <span className="text-label-md text-text">Pratinjau setelah transfer</span>
              <Row label={`${walletLabel[from]} menjadi`}>
                <span className="tabular-nums">{formatRupiah(after[from])}</span>
              </Row>
              <Row label={`${walletLabel[to]} menjadi`}>
                <span className="tabular-nums">{formatRupiah(after[to])}</span>
              </Row>
              <Row label="Total saldo tetap">
                <span className="tabular-nums">{formatRupiah(wallets.cash + wallets.cashless)}</span>
              </Row>
            </div>
          </Card>
          <Button type="submit">Simpan transfer</Button>
        </form>
      </Panel>
    </div>
  );
}

/* ---------------- Saldo awal dompet (P31) ---------------- */

export function OpeningBalanceScreen({ navigate }: { navigate: (r: Route) => void }) {
  const { state, update, notify } = useStore();
  const setup = walletSetupFor(state, state.currentUserId);
  const [cash, setCash] = useState(setup.openingCash ? String(setup.openingCash) : '');
  const [cashless, setCashless] = useState(setup.openingCashless ? String(setup.openingCashless) : '');
  const [startDate, setStartDate] = useState(setup.startDate ?? localDateKey(new Date()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const cashParsed = parseAmount(cash, { allowZero: true });
  const cashlessParsed = parseAmount(cashless, { allowZero: true });
  const preview = (cashParsed.ok ? cashParsed.value : 0) + (cashlessParsed.ok ? cashlessParsed.value : 0);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!cashParsed.ok) e.cash = cashParsed.error;
    if (!cashlessParsed.ok) e.cashless = cashlessParsed.error;
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (!cashParsed.ok || !cashlessParsed.ok) return;
    const owner = state.currentUserId;
    if (!owner) return;
    const result = update((s) =>
      withWalletSetup(s, owner, { openingCash: cashParsed.value, openingCashless: cashlessParsed.value, startDate }),
    );
    if (result !== 'saved') return;
    notify('Saldo awal dompet tersimpan di perangkat ini');
    navigate({ name: 'money' });
  }

  return (
    <div className="flex flex-col min-h-full">
      <HeroHeader back={() => navigate({ name: 'money' })} title="Saldo awal dompet" />
      <Panel>
        <p className="text-body-sm text-text-secondary px-1">Catat saldo awal untuk mulai memantau uang. Saldo ini ditambahkan ke transaksi yang kamu catat.</p>
        {setup.isDemo && (
          <p className="text-body-sm text-warning bg-warning-container rounded-input px-3 py-2 flex items-center gap-2">
            <Tag>Contoh</Tag>
            <span>Saldo awal ini bagian dari data contoh akun ini.</span>
          </p>
        )}
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Card className="p-5 flex flex-col gap-4">
            <Field label="Saldo awal Cash (IDR)" htmlFor="opening-cash" error={errors.cash}>
              <TextInput id="opening-cash" inputMode="numeric" value={cash} invalid={!!errors.cash} onChange={(e) => setCash(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Saldo awal Cashless (IDR)" htmlFor="opening-cashless" error={errors.cashless}>
              <TextInput id="opening-cashless" inputMode="numeric" value={cashless} invalid={!!errors.cashless} onChange={(e) => setCashless(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Tanggal mulai pencatatan" htmlFor="opening-date">
              <TextInput id="opening-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <p className="text-body-sm text-text-muted tabular-nums">Total saldo awal {formatRupiah(preview)}</p>
          </Card>
          <Button type="submit">Simpan saldo awal</Button>
        </form>
      </Panel>
    </div>
  );
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-body-sm text-text-muted">{label}</span>
      <span className="text-body-md text-text text-right">{children}</span>
    </div>
  );
}
