import { useState, useEffect, useMemo, useCallback } from 'react';
import QRCode from 'qrcode';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer, Transaction } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatPhoneInput, formatPhoneDisplay } from '../lib/phone';
import { useDigitalReceipt } from '../lib/useDigitalReceipt';
import { buildShareLinks, formatMoney, openReceiptShare } from '../lib/receipt';
import { currencySuffix } from '../lib/currency';
import { ReceiptItem } from '../components/ReceiptTemplate';
import { PageSkeleton, ErrorBanner, useToast, FirstVisitHint } from '../components/ui';

type FilterTab = 'all' | 'debt' | 'payment';

function CustomerDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [editForm, setEditForm] = useState({ name: '', phone: '', notes: '' });
  const [filter, setFilter] = useState<FilterTab>('all');

  useEffect(() => {
    if (id) {
      setError(false);
      loadData(id);
    }
  }, [id, reloadKey]);

  async function loadData(customerId: string) {
    try {
      setLoading(true);
      const detail = await api.getCustomerDetail(customerId);
      setCustomer(detail);
      setTransactions(detail.transactions || []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return t('customerDetail.today');
    if (diffDays === 1) return t('customerDetail.yesterday');
    if (diffDays < 7) return t('customerDetail.daysAgo', { days: diffDays });
    return date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
  }

  const filteredTransactions = useMemo(() => {
    if (filter === 'all') return transactions;
    return transactions.filter((tx) => tx.type === filter);
  }, [transactions, filter]);

  const totalPaid = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'payment')
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [transactions]);

  const [notifying, setNotifying] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const receipt = useDigitalReceipt();

  async function copyText(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (!ok) throw new Error('Nusxalash muvaffaqiyatsiz');
    }
  }

  async function handleNotify() {
    if (!id || !customer) return;
    const outstanding = Math.max((customer.total_debt || 0) - (customer.total_paid || 0), 0);
    if (outstanding <= 0) {
      hapticNotification('error');
      toast(t('receipt.noDebt'), 'error');
      return;
    }
    const lastDebt = transactions.find((tx) => tx.type === 'debt');
    const dueDate = lastDebt?.due_date;
    const items: ReceiptItem[] = [
      { label: t('receipt.debtItem'), value: `${formatMoney(outstanding)} ${currencySuffix()}` },
    ];
    if (lastDebt?.description) {
      items.push({ label: t('receipt.note'), value: lastDebt.description });
    }
    setNotifying(true);
    setNotifySuccess(false);
    receipt.reset();
    try {
      const ok = await receipt.send({
        customer,
        totalLabel: t('receipt.totalLabel'),
        items,
        amount: outstanding,
        status: dueDate
          ? `${t('receipt.dueLabel')}: ${dueDate.slice(0, 10)}`
          : t('receipt.statusNasiya'),
        statusColor: '#E74C3C',
        botMessage: (profile) => {
          const shop = profile.business_name || profile.full_name || '';
          return `${t('receipt.greeting', { name: customer.name })} ${formatMoney(outstanding)} ${currencySuffix()} qarzingiz bor. ${shop}`;
        },
        shareText: (profile) => {
          const shop = profile.business_name || profile.full_name || '';
          return `${t('receipt.greeting', { name: customer.name })}\n${shop}\nQarz: ${formatMoney(outstanding)} ${currencySuffix()}`;
        },
      });
      if (ok) {
        hapticNotification('success');
        if (receipt.mode === 'bot') {
          setNotifySuccess(true);
          setTimeout(() => setNotifySuccess(false), 4000);
        }
      }
    } catch (err: any) {
      hapticNotification('error');
      toast(err?.message || t('receipt.error'), 'error');
    } finally {
      setNotifying(false);
    }
  }

  async function handleSendDebtLink() {
    if (!id || !customer) return;
    setSendingLink(true);
    setLinkSent(false);
    setLinkCopied(false);
    try {
      await api.sendPortalLink(id, 'telegram');
      hapticNotification('success');
      toast(t('toast.sent'), 'success');
      setLinkSent(true);
      setTimeout(() => setLinkSent(false), 4000);
    } catch (telegramErr: any) {
      try {
        const generated = await api.generatePortalLink(id);
        const message = t('customerDetail.portalMessage', {
          name: customer.name,
          link: generated.link,
        });
        await copyText(message);
        hapticNotification('success');
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 5000);
      } catch (copyErr: any) {
        hapticNotification('error');
        alert(copyErr.message || t('customerDetail.portalError'));
      }
    } finally {
      setSendingLink(false);
    }
  }

  function startEdit() {
    if (!customer) return;
    setEditForm({
      name: customer.name,
      phone: formatPhoneDisplay(customer.phone || ''),
      notes: customer.notes || '',
    });
    setSaveError('');
    setEditing(true);
  }

  async function handleSaveEdit() {
    if (!id || !customer) return;
    if (!editForm.name.trim()) return;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await api.updateCustomer(id, {
        name: editForm.name.trim(),
        phone: editForm.phone.trim() || undefined,
        notes: editForm.notes.trim() || undefined,
      });
      setCustomer(updated);
      setEditing(false);
      hapticNotification('success');
      loadData(id);
    } catch (err: any) {
      setSaveError(err?.message || t('customerDetail.saveError'));
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  }

  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const [addingPhone, setAddingPhone] = useState(false);
  const [newPhone, setNewPhone] = useState('');

  async function handleQuickAddPhone() {
    if (!id || !newPhone.trim()) return;
    setSaving(true);
    try {
      const updated = await api.updateCustomer(id, { phone: newPhone.trim() });
      setCustomer(updated);
      setAddingPhone(false);
      setNewPhone('');
      hapticNotification('success');
    } catch (err: any) {
      hapticNotification('error');
      alert(err?.message || t('customerDetail.error'));
    } finally {
      setSaving(false);
    }
  }

  const handleShowQR = useCallback(async () => {
    if (!id) return;
    setQrOpen(true);
    setQrLoading(true);
    try {
      const { link } = await api.generatePortalLink(id);
      const dataUrl = await QRCode.toDataURL(link, {
        width: 280,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      setQrDataUrl(dataUrl);
    } catch {
      toast(t('customerDetail.portalError'), 'error');
      setQrOpen(false);
    } finally {
      setQrLoading(false);
    }
  }, [id, toast, t]);

  if (loading) return <PageSkeleton />;

  if (!customer) {
    if (error) {
      return (
        <div style={{ background: '#F8FAFC' }} className="min-h-dvh">
          <ErrorBanner
            message={t('customerDetail.loadError')}
            onRetry={() => setReloadKey((k) => k + 1)}
            retryLabel={t('common.retry')}
          />
        </div>
      );
    }
    return (
      <div className="min-h-dvh px-5 pt-12 text-center" style={{ background: '#F8FAFC' }}>
        <span className="material-symbols-outlined text-ink-faint/40 text-4xl">person_off</span>
        <p className="text-ink-faint text-[14px] mt-3">{t('customerDetail.customerNotFound')}</p>
      </div>
    );
  }

  const remaining = Math.max((customer.total_debt || 0) - (customer.total_paid || 0), 0);
  const hasDebt = remaining > 0;

  return (
    <div className="min-h-dvh pb-28" style={{ background: '#F8FAFC' }}>
      <div className="px-5 pt-4 space-y-5 max-w-lg mx-auto">
        <FirstVisitHint pageKey="customerDetail" text={t('hints.customerDetail')} />

        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-primary active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
          <span className="text-[15px] font-medium">{t('customerDetail.back')}</span>
        </button>

        {/* Profile Section */}
        {!editing ? (
          <div className="flex flex-col items-center text-center">
            {/* Avatar */}
            <div
              className="w-[72px] h-[72px] rounded-full flex items-center justify-center font-display font-bold text-[28px] text-white shrink-0"
              style={{ background: '#0F766E' }}
            >
              {customer.name.charAt(0).toUpperCase()}
            </div>

            {/* Name */}
            <h1 className="font-display font-bold text-[22px] text-ink mt-3 leading-tight">
              {customer.name}
            </h1>

            {/* Phone */}
            {customer.phone ? (
              <p className="text-[14px] text-ink-soft mt-1">{formatPhoneDisplay(customer.phone)}</p>
            ) : !addingPhone ? (
              <button
                onClick={() => setAddingPhone(true)}
                className="text-[14px] text-primary mt-1 flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                {t('customerDetail.phoneLabel')}
              </button>
            ) : null}

            {/* Quick phone add */}
            {addingPhone && (
              <div className="flex items-center gap-2 mt-2 w-full max-w-xs">
                <input
                  type="tel"
                  inputMode="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(formatPhoneInput(e.target.value))}
                  placeholder="+998 90 123 45 67"
                  className="flex-1 h-10 px-3 rounded-xl text-[14px] text-ink outline-none focus:ring-2 focus:ring-primary/30 bg-surface-muted"
                  autoFocus
                />
                <button
                  onClick={handleQuickAddPhone}
                  disabled={saving || !newPhone.trim()}
                  className="h-10 px-4 bg-primary text-white rounded-xl text-[13px] font-medium disabled:opacity-50 active:scale-[0.97] transition-transform"
                >
                  {saving ? t('customerDetail.saving') : t('customerDetail.save')}
                </button>
                <button
                  onClick={() => { setAddingPhone(false); setNewPhone(''); }}
                  className="h-10 w-10 flex items-center justify-center text-ink-faint"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>
            )}

            {/* Status Badge */}
            <div
              className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-1 rounded-full text-[13px] font-semibold"
              style={hasDebt
                ? { background: '#FEF2F2', color: '#DC2626' }
                : { background: '#F0FDF4', color: '#16A34A' }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: hasDebt ? '#DC2626' : '#16A34A' }}
              />
              {hasDebt ? t('customerDetail.debt') : t('customerDetail.paid')}
            </div>

            {/* Notes */}
            {customer.notes && (
              <p className="text-[13px] text-ink-faint mt-2 max-w-xs leading-relaxed">
                {customer.notes}
              </p>
            )}

            {/* Edit Button */}
            <button
              onClick={startEdit}
              className="mt-3 flex items-center gap-1.5 text-[13px] text-primary font-medium active:scale-[0.97] transition-transform"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              {t('customerDetail.editTitle')}
            </button>
          </div>
        ) : (
          /* Edit Form */
          <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-[16px] text-ink">{t('customerDetail.editTitle')}</h3>
              <button onClick={() => setEditing(false)} className="p-2 text-ink-faint rounded-xl" aria-label={t('customerDetail.cancel')}>
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div>
              <label className="text-[12px] font-medium text-ink-faint uppercase tracking-wider">
                {t('customerDetail.nameLabel')} <span className="text-owed">*</span>
              </label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={t('customerDetail.namePlaceholder')}
                className="w-full h-12 mt-1 px-4 rounded-xl text-[15px] text-ink outline-none focus:ring-2 focus:ring-primary/30 bg-surface-muted"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-ink-faint uppercase tracking-wider">{t('customerDetail.phoneLabel')}</label>
              <input
                type="tel"
                inputMode="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm((prev) => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
                placeholder="+998 90 123 45 67"
                className="w-full h-12 mt-1 px-4 rounded-xl text-[15px] text-ink outline-none focus:ring-2 focus:ring-primary/30 bg-surface-muted"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-ink-faint uppercase tracking-wider">{t('customerDetail.notesLabel')}</label>
              <textarea
                value={editForm.notes}
                onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder={t('customerDetail.notesPlaceholder')}
                rows={2}
                className="w-full mt-1 px-4 py-3 rounded-xl text-[14px] text-ink outline-none resize-none focus:ring-2 focus:ring-primary/30 bg-surface-muted"
              />
            </div>
            {saveError && (
              <div className="flex items-start gap-2 rounded-xl p-3" style={{ background: '#FBE6E2' }}>
                <span className="material-symbols-outlined text-owed text-lg mt-0.5">error</span>
                <span className="text-[13px] font-medium text-owed leading-relaxed">{saveError}</span>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => setEditing(false)}
                className="flex-1 py-3.5 rounded-xl font-medium text-[15px] text-ink-soft active:scale-[0.97] transition-transform bg-surface-muted"
              >
                {t('customerDetail.cancel')}
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving || !editForm.name.trim()}
                className="flex-1 py-3.5 bg-primary text-white rounded-xl font-medium text-[15px] disabled:opacity-50 active:scale-[0.97] transition-transform shadow-button"
              >
                {saving ? t('customerDetail.saving') : t('customerDetail.save')}
              </button>
            </div>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-4 shadow-card">
            <p className="text-[12px] text-ink-faint font-medium uppercase tracking-wider">
              {t('customerDetail.remainingDebt')}
            </p>
            <p className="font-display font-bold text-[20px] tabular-nums mt-1 break-words text-owed">
              {formatMoney(remaining)}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 shadow-card">
            <p className="text-[12px] text-ink-faint font-medium uppercase tracking-wider">
              {t('customerDetail.totalDebtLabel')}
            </p>
            <p className="font-display font-bold text-[20px] text-ink tabular-nums mt-1 break-words">
              {formatMoney(customer.total_debt)}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate(`/add?customer=${id}&type=payment`)}
            className="h-12 bg-primary text-white rounded-2xl font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform shadow-button"
          >
            <span className="material-symbols-outlined text-lg">payments</span>
            {t('customerDetail.addPaymentBtn')}
          </button>
          <button
            onClick={handleNotify}
            disabled={notifying}
            className="h-12 rounded-2xl font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-50 bg-surface-muted text-text-secondary"
          >
            {notifying ? (
              <span className="material-symbols-outlined text-lg animate-spin">sync</span>
            ) : notifySuccess ? (
              <span className="material-symbols-outlined text-lg" style={{ color: '#3E8E5A' }}>check</span>
            ) : (
              <span className="material-symbols-outlined text-lg">notifications</span>
            )}
            {notifySuccess ? t('customerDetail.reminderSent') : t('customerDetail.sendReminder')}
          </button>
          <button
            onClick={() => navigate(`/add?customer=${id}&type=debt`)}
            className="h-12 rounded-2xl font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform bg-owed-bg text-owed"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            {t('customerDetail.addDebtBtn')}
          </button>
          <button
            onClick={handleSendDebtLink}
            disabled={sendingLink}
            className="h-12 rounded-2xl font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-50 bg-primary/10 text-primary"
          >
            {sendingLink ? (
              <span className="material-symbols-outlined text-lg animate-spin">sync</span>
            ) : (linkSent || linkCopied) ? (
              <span className="material-symbols-outlined text-lg" style={{ color: '#3E8E5A' }}>check</span>
            ) : (
              <span className="material-symbols-outlined text-lg">link</span>
            )}
            {linkSent ? t('customerDetail.linkSent') : linkCopied ? t('customerDetail.linkCopied') : t('customerDetail.sendLink')}
          </button>
        </div>

        {/* QR Code Button */}
        <button
          onClick={handleShowQR}
          className="w-full h-12 rounded-2xl font-medium text-[14px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform border border-border bg-white text-text-secondary"
        >
          <span className="material-symbols-outlined text-lg">qr_code_2</span>
          {t('customerDetail.showQR', 'QR ko\'rish')}
        </button>

        {/* QR Modal */}
        {qrOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => setQrOpen(false)}>
            <div className="bg-white rounded-3xl p-6 mx-5 max-w-sm w-full space-y-4 animate-slide-up" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-text-primary">{customer?.name}</h3>
                <button onClick={() => setQrOpen(false)} className="w-9 h-9 flex items-center justify-center rounded-xl text-text-hint hover:bg-surface-muted active:scale-[0.97] transition-all">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <div className="flex justify-center">
                {qrLoading ? (
                  <div className="w-[280px] h-[280px] rounded-2xl bg-surface-muted flex items-center justify-center">
                    <span className="material-symbols-outlined text-4xl text-text-hint animate-spin">sync</span>
                  </div>
                ) : qrDataUrl ? (
                  <img src={qrDataUrl} alt="QR Code" className="w-[280px] h-[280px] rounded-2xl" />
                ) : null}
              </div>
              <p className="text-center text-[13px] text-text-hint">
                {t('customerDetail.qrHint', 'Mijoz QR kodni skanerlash orqali portalga kirishi mumkin')}
              </p>
            </div>
          </div>
        )}

        {/* Digital receipt result */}
        {receipt.mode === 'bot' && !notifying && (
          <div className="rounded-2xl p-4 flex items-center gap-3 animate-fade-in bg-paid-bg">
            <span className="material-symbols-outlined text-paid text-lg">check_circle</span>
            <p className="text-[14px] font-semibold text-paid flex-1">{t('receipt.sentToBot')}</p>
            <button onClick={() => receipt.reset()} className="p-1 text-ink-faint" aria-label={t('common.close')}>
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        )}

        {receipt.mode === 'share' && receipt.imageUrl && receipt.shareText && (
          <div className="bg-white rounded-2xl p-4 shadow-card space-y-3 animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
              <p className="text-[14px] font-semibold text-ink flex-1">{t('receipt.shareReady')}</p>
              <button onClick={() => receipt.reset()} className="p-1 text-ink-faint" aria-label={t('common.close')}>
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
              <button
                onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).telegram)}
                className="h-11 rounded-xl bg-primary text-white text-[14px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform shadow-button"
              >
                <span className="material-symbols-outlined text-lg">send</span>
                {t('receipt.sendInTelegram')}
              </button>
              <button
                onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).whatsapp)}
                className="h-11 rounded-xl bg-paid text-white text-[14px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
              >
                <span className="material-symbols-outlined text-lg">chat</span>
                {t('receipt.sendInWhatsApp')}
              </button>
            </div>
            <button
              onClick={async () => {
                try {
                  await copyText(`${receipt.shareText}\n${receipt.imageUrl}`);
                  toast(t('receipt.copied'), 'success');
                } catch {
                  toast(t('receipt.error'), 'error');
                }
              }}
              className="w-full h-11 rounded-xl text-[13px] font-medium text-ink-soft flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform bg-surface-muted"
            >
              <span className="material-symbols-outlined text-lg">content_copy</span>
              {t('receipt.copyLink')}
            </button>
          </div>
        )}

        {/* Transaction History */}
        <section>
          <h2 className="font-display font-bold text-[16px] text-ink mb-3">{t('customerDetail.transactionHistory')}</h2>

          {/* Filter Tabs */}
          {transactions.length > 0 && (
            <div className="flex gap-2 mb-4">
              {([
                { key: 'all', label: t('customerDetail.allTransactions') },
                { key: 'debt', label: t('customerDetail.debtTransactions') },
                { key: 'payment', label: t('customerDetail.paymentTransactions') },
              ] as { key: FilterTab; label: string }[]).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className="px-4 py-2 rounded-full text-[13px] font-medium active:scale-[0.97] transition-all"
                  style={filter === tab.key
                    ? { background: '#0F766E', color: '#FFFFFF' }
                    : { background: '#F1F5F9', color: '#475569' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {filteredTransactions.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center shadow-card">
              <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3 bg-primary/10">
                <span className="material-symbols-outlined text-primary text-2xl">receipt_long</span>
              </div>
              <p className="text-[14px] text-ink-soft mt-1">{t('customerDetail.noActions')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTransactions.map((tx) => {
                const isDebt = tx.type === 'debt';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-4 bg-white rounded-2xl shadow-card"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: isDebt ? '#FEF2F2' : '#F0FDF4' }}
                      >
                        <span className={`material-symbols-outlined text-lg ${isDebt ? 'text-owed' : 'text-paid'}`}>
                          {isDebt ? 'arrow_upward' : 'arrow_downward'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[14px] text-ink">
                          {isDebt ? t('customerDetail.debtAdded') : t('customerDetail.paymentReceived')}
                        </p>
                        <p className="text-[12px] text-ink-faint mt-0.5">
                          {formatDate(tx.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-display font-bold text-[15px] tabular-nums ${isDebt ? 'text-owed' : 'text-paid'}`}>
                        {isDebt ? '+' : '-'}{formatMoney(tx.amount)}
                      </p>
                      {tx.source && (
                        <p className="text-[11px] text-ink-faint mt-0.5">{tx.source}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Summary */}
        {transactions.length > 0 && (
          <div className="text-center pb-4">
            <p className="text-[13px] text-ink-faint leading-relaxed">
              {t('customerDetail.transactionHistory')}: {customer.name} {t('customerDetail.history')} —{' '}
              {t('customerDetail.allTransactions').toLowerCase()} {transactions.length} ta yozuv,{' '}
              {formatMoney(totalPaid)} {currencySuffix()} {t('customerDetail.paid').toLowerCase()}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default CustomerDetailPage;
