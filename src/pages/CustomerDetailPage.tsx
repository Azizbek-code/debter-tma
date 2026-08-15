import { useState, useEffect } from 'react';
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

  useEffect(() => {
    if (id) {
      setError(false);
      loadData(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  if (loading) return <PageSkeleton />;

  if (!customer) {
    if (error) {
      return (
        <ErrorBanner
          message={t('customerDetail.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      );
    }
    return (
      <div className="px-5 pt-12 text-center">
        <span className="material-symbols-outlined text-text-hint/40 text-4xl">person_off</span>
        <p className="text-text-hint text-[14px] mt-3">{t('customerDetail.customerNotFound')}</p>
      </div>
    );
  }

  return (
    <div className="px-5 pt-5 pb-28">
      {/* First-visit hint */}
      <FirstVisitHint pageKey="customerDetail" text={t('hints.customerDetail')} className="mb-5" />

      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-primary mb-5 active:scale-[0.97] transition-transform"
      >
        <span className="material-symbols-outlined text-xl">arrow_back</span>
        <span className="text-[14px] font-medium">{t('customerDetail.back')}</span>
      </button>

      {/* Customer Header Card */}
      <section className="bg-white dark:bg-dark-card rounded-2xl p-6 mb-5 shadow-card">
        {!editing ? (
          <>
            <div className="flex items-center gap-4">
              <div className="w-[60px] h-[60px] rounded-full bg-primary flex items-center justify-center shrink-0">
                <span className="text-2xl font-bold text-white">
                  {customer.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="font-bold text-[22px] text-text-primary dark:text-white truncate">{customer.name}</h1>
                {customer.phone ? (
                  <p className="text-[14px] text-text-hint mt-0.5">{formatPhoneDisplay(customer.phone)}</p>
                ) : !addingPhone ? (
                  <button
                    onClick={() => setAddingPhone(true)}
                    className="text-[14px] text-primary mt-0.5 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    Raqam qo'shish
                  </button>
                ) : null}
                {customer.notes && (
                  <p className="text-[13px] text-text-hint mt-1 line-clamp-2">{customer.notes}</p>
                )}
              </div>
              <button
                onClick={startEdit}
                className="w-10 h-10 rounded-full bg-surface-muted dark:bg-dark-input flex items-center justify-center active:scale-[0.95] transition-transform shrink-0"
                aria-label="Mijozni tahrirlash"
              >
                <span className="material-symbols-outlined text-primary text-xl">edit</span>
              </button>
            </div>
            {addingPhone && (
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/30 dark:border-dark-border/30">
                <input
                  type="tel"
                  inputMode="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(formatPhoneInput(e.target.value))}
                  placeholder="+998 90 123 45 67"
                  className="flex-1 h-10 px-3 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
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
                  className="h-10 w-10 flex items-center justify-center text-text-hint"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">Mijoz ma'lumotlarini tahrirlash</h3>
              <button
                onClick={() => setEditing(false)}
                className="p-2 text-text-hint rounded-xl hover:bg-surface-card dark:hover:bg-dark-input"
                aria-label="Bekor qilish"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div>
              <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
                {t('customerDetail.nameLabel')} <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder={t('customerDetail.namePlaceholder')}
                className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">{t('customerDetail.phoneLabel')}</label>
              <input
                type="tel"
                inputMode="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm(prev => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
                placeholder="+998 90 123 45 67"
                className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">{t('customerDetail.notesLabel')}</label>
              <textarea
                value={editForm.notes}
                onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder={t('customerDetail.notesPlaceholder')}
                rows={2}
                className="w-full mt-1 px-4 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none resize-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {saveError && (
              <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
                <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
                <span className="text-[13px] font-medium text-error-dark leading-relaxed">{saveError}</span>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setEditing(false)}
                className="flex-1 py-3.5 rounded-xl font-medium text-[15px] text-text-secondary bg-surface-card dark:bg-dark-input active:scale-[0.97] transition-transform"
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

        {/* Debt Summary */}
        <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-border/50 dark:border-dark-border/50">
          <div className="min-w-0">
            <p className="text-[12px] text-text-hint uppercase tracking-wider">{t('customerDetail.totalDebt')}</p>
            <p className="font-bold text-[22px] min-[420px]:text-[28px] text-error tabular-nums mt-0.5 break-words">
              {formatMoney(customer.total_debt)}
            </p>
          </div>
          <div className="text-right min-w-0">
            <p className="text-[12px] text-text-hint uppercase tracking-wider">{t('customerDetail.paid')}</p>
            <p className="font-bold text-[22px] min-[420px]:text-[28px] text-success tabular-nums mt-0.5 break-words">
              {formatMoney(customer.total_paid)}
            </p>
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <section className="grid grid-cols-4 gap-2 mb-6">
        <button
          onClick={() => navigate(`/add?customer=${id}&type=debt`)}
          className="flex flex-col items-center gap-2 p-3 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-[#ffebee] flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-lg">add</span>
          </div>
          <span className="text-[12px] font-medium text-text-secondary">{t('customerDetail.addDebt')}</span>
        </button>

        <button
          onClick={() => navigate(`/add?customer=${id}&type=payment`)}
          className="flex flex-col items-center gap-2 p-3 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-[#e8f5e9] flex items-center justify-center">
            <span className="material-symbols-outlined text-success text-lg">payments</span>
          </div>
          <span className="text-[12px] font-medium text-text-secondary">{t('customerDetail.payment')}</span>
        </button>

        <button
          onClick={handleNotify}
          disabled={notifying}
          className="flex flex-col items-center gap-2 p-3 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card disabled:opacity-50"
        >
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${notifySuccess ? 'bg-[#e8f5e9]' : 'bg-surface-muted dark:bg-dark-input'}`}>
            {notifying ? (
              <span className="material-symbols-outlined text-primary text-lg animate-spin">sync</span>
            ) : notifySuccess ? (
              <span className="material-symbols-outlined text-success text-lg">check</span>
            ) : (
              <span className="material-symbols-outlined text-text-secondary text-lg">schedule</span>
            )}
          </div>
          <span className="text-[12px] font-medium text-text-secondary">
            {notifySuccess ? t('customerDetail.reminderSent') : t('customerDetail.reminder')}
          </span>
        </button>

        <button
          onClick={handleSendDebtLink}
          disabled={sendingLink}
          className="flex flex-col items-center gap-2 p-3 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card disabled:opacity-50"
        >
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${(linkSent || linkCopied) ? 'bg-[#e8f5e9]' : 'bg-violet-50 dark:bg-violet-900/20'}`}>
            {sendingLink ? (
              <span className="material-symbols-outlined text-violet-500 text-lg animate-spin">sync</span>
            ) : (linkSent || linkCopied) ? (
              <span className="material-symbols-outlined text-success text-lg">check</span>
            ) : (
              <span className="material-symbols-outlined text-violet-500 text-lg">link</span>
            )}
          </div>
          <span className="text-[12px] font-medium text-text-secondary">
            {linkSent ? 'Yuborildi!' : linkCopied ? 'Nusxalandi!' : 'Qarz link'}
          </span>
        </button>
      </section>

      {/* Digital receipt result */}
      {receipt.mode === 'bot' && !notifying && (
        <div className="mb-6 rounded-2xl bg-success-bg dark:bg-green-900/20 p-4 flex items-center gap-3 animate-fade-in">
          <span className="material-symbols-outlined text-success text-lg">check_circle</span>
          <p className="text-[14px] font-semibold text-success-text flex-1">{t('receipt.sentToBot')}</p>
          <button onClick={() => receipt.reset()} className="p-1 text-text-hint" aria-label={t('common.close')}>
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>
      )}

      {receipt.mode === 'share' && receipt.imageUrl && receipt.shareText && (
        <div className="mb-6 rounded-2xl bg-white dark:bg-dark-card p-4 shadow-card space-y-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
            <p className="text-[14px] font-semibold text-text-primary dark:text-white flex-1">
              {t('receipt.shareReady')}
            </p>
            <button onClick={() => receipt.reset()} className="p-1 text-text-hint" aria-label={t('common.close')}>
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
              className="h-11 rounded-xl bg-success text-white text-[14px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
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
            className="w-full h-11 rounded-xl bg-surface-card dark:bg-dark-input text-[13px] font-medium text-text-secondary flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
          >
            <span className="material-symbols-outlined text-lg">content_copy</span>
            {t('receipt.copyLink')}
          </button>
        </div>
      )}

      {/* Transaction History */}
      <section>
        <h2 className="font-semibold text-[17px] text-text-primary dark:text-white mb-3">
          {t('customerDetail.history')}
        </h2>

        {transactions.length === 0 ? (
          <div className="bg-white dark:bg-dark-card rounded-2xl p-10 text-center shadow-card">
            <span className="material-symbols-outlined text-text-hint/40 text-3xl">receipt_long</span>
            <p className="text-[14px] text-text-hint mt-3">{t('customerDetail.noActions')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => {
              const isDebt = tx.type === 'debt';
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-2xl shadow-card"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      isDebt ? 'bg-error-bg' : 'bg-success-bg'
                    }`}>
                      <span className={`material-symbols-outlined text-lg ${isDebt ? 'text-error' : 'text-success'}`}>
                        {isDebt ? 'arrow_upward' : 'arrow_downward'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-[15px] text-text-primary dark:text-white">
                        {isDebt ? t('customerDetail.debt') : t('customerDetail.paymentLabel')}
                      </p>
                      {tx.description && (
                        <p className="text-[13px] text-text-hint mt-0.5 line-clamp-1">{tx.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-[15px] tabular-nums ${isDebt ? 'text-error' : 'text-success'}`}>
                      {isDebt ? '+' : '-'}{formatMoney(tx.amount)}
                    </p>
                    <p className="text-[11px] text-text-hint mt-0.5">{formatDate(tx.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default CustomerDetailPage;
