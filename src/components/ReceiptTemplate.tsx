export interface ReceiptItem {
  label: string;
  value: string;
}

export interface ReceiptData {
  shopName: string;
  ownerName?: string;
  ownerPhone?: string;
  customerName: string;
  date: string;
  items: ReceiptItem[];
  total: number;
  totalLabel: string;
  status?: string;
  statusColor?: string;
  qrDataUrl?: string;
  receiptId?: string;
  legalText?: string;
  brandText?: string;
  brandUrl?: string;
}

const GREEN = '#27AE60';
const RED = '#E74C3C';

/**
 * Digital receipt (IOU) rendered as plain HTML with inline styles so that
 * html2canvas can snapshot it into a PNG without relying on Tailwind / CSS vars.
 */
export function ReceiptTemplate({ data }: { data: ReceiptData }) {
  const formattedTotal = new Intl.NumberFormat('uz-UZ').format(data.total);

  return (
    <div
      style={{
        width: 360,
        boxSizing: 'border-box',
        background: '#ffffff',
        color: '#111111',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
        padding: '20px 18px 16px',
      }}
    >
      {/* Header */}
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 0.4, lineHeight: 1.25 }}>
          {data.shopName}
        </div>
        {(data.ownerName || data.ownerPhone) && (
          <div style={{ fontSize: 11, color: '#555555', marginTop: 4, lineHeight: 1.4 }}>
            {[data.ownerName && `Ega: ${data.ownerName}`, data.ownerPhone && `Tel: ${data.ownerPhone}`]
              .filter(Boolean)
              .join(' • ')}
          </div>
        )}
        <div style={{ fontSize: 11, color: '#666666', marginTop: 3 }}>
          {data.date}
          {data.receiptId ? ` • Chek №${data.receiptId}` : ''}
        </div>
      </div>

      <div style={{ borderTop: '1px dashed #bbbbbb', margin: '12px 0 12px' }} />

      {/* Body */}
      <div style={{ fontSize: 11, color: '#888888', letterSpacing: 1, textTransform: 'uppercase' }}>
        Mijoz
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, marginTop: 3 }}>{data.customerName}</div>

      {data.items.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {data.items.map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                fontSize: 13,
                lineHeight: 1.5,
                marginTop: 2,
              }}
            >
              <span style={{ color: '#333333', paddingRight: 12 }}>{item.label}</span>
              <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{item.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Total */}
      <div style={{ marginTop: 14, background: '#f2f7f3', border: '1px solid #dcebe0', padding: '10px 12px' }}>
        <div style={{ fontSize: 11, color: '#555555', letterSpacing: 1, textTransform: 'uppercase' }}>
          {data.totalLabel}
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, marginTop: 2, color: '#111111', fontVariantNumeric: 'tabular-nums' }}>
          {formattedTotal} <span style={{ fontSize: 14, fontWeight: 700, color: GREEN }}>SO'M</span>
        </div>
      </div>

      {/* Status */}
      {data.status && (
        <div
          style={{
            marginTop: 10,
            fontSize: 13,
            fontWeight: 600,
            color: data.statusColor || '#111111',
          }}
        >
          {data.status}
        </div>
      )}

      {/* Footer */}
      <div style={{ borderTop: '1px dashed #bbbbbb', margin: '14px 0 12px' }} />

      <div style={{ fontSize: 10.5, color: '#555555', lineHeight: 1.5, textAlign: 'justify' }}>
        {data.legalText || 'Ushbu raqamli hujjat Debter AI tizimi orqali avtomatik shakllantirildi va to\'liq yuridik kuchga ega.'}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#111111' }}>
          Powered by <span style={{ color: RED }}>Debter AI</span>
          <div style={{ fontSize: 10, color: '#888888', fontWeight: 400, marginTop: 1 }}>
            {data.brandUrl || 'debter.uz'}
          </div>
        </div>
        {data.qrDataUrl && (
          <img
            src={data.qrDataUrl}
            alt="QR"
            width={56}
            height={56}
            style={{ display: 'block' }}
          />
        )}
      </div>
    </div>
  );
}

export default ReceiptTemplate;
