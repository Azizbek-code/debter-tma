import { Transaction } from '../lib/api';

interface DebtCardProps {
  transaction: Transaction;
}

function DebtCard({ transaction }: DebtCardProps) {
  const isDebt = transaction.type === 'debt';

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  function formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Bugun';
    if (diffDays === 1) return 'Kecha';
    if (diffDays < 7) return `${diffDays} kun oldin`;
    return date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
  }

  return (
    <div className="flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-2xl shadow-card">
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
            {isDebt ? 'Qarz' : "To'lov"}
          </p>
          {transaction.description && (
            <p className="text-[13px] text-text-hint mt-0.5 line-clamp-1">{transaction.description}</p>
          )}
        </div>
      </div>
      <div className="text-right">
        <p className={`font-bold text-[15px] tabular-nums ${isDebt ? 'text-error' : 'text-success'}`}>
          {isDebt ? '+' : '-'}{formatMoney(transaction.amount)} UZS
        </p>
        <p className="text-[11px] text-text-hint mt-0.5">{formatDate(transaction.created_at)}</p>
      </div>
    </div>
  );
}

export default DebtCard;
