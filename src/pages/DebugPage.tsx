import { useState } from 'react';
import { clearAllCache } from '../lib/api';
import { hapticNotification } from '../lib/telegram';

export default function DebugPage() {
  const [message, setMessage] = useState('');

  const handleClearCache = () => {
    clearAllCache();
    setMessage('✅ Cache tozalandi');
    hapticNotification('success');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Debug Panel</h1>

      <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button
          onClick={handleClearCache}
          style={{ padding: '12px', fontSize: '16px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
        >
          🗑️ Cache tozalash
        </button>

        <button
          onClick={handleReload}
          style={{ padding: '12px', fontSize: '16px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
        >
          🔄 Reload
        </button>

        <button
          onClick={() => {
            clearAllCache();
            window.location.reload();
          }}
          style={{ padding: '12px', fontSize: '16px', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
        >
          ♻️ Cache tozalash + Reload
        </button>
      </div>

      {message && (
        <div style={{ marginTop: '20px', padding: '12px', backgroundColor: '#10b981', color: 'white', borderRadius: '8px' }}>
          {message}
        </div>
      )}

      <div style={{ marginTop: '40px', fontSize: '14px', color: '#666' }}>
        <h3>localStorage ma'lumotlari:</h3>
        <pre style={{ backgroundColor: '#f3f4f6', padding: '12px', borderRadius: '8px', overflow: 'auto', maxHeight: '300px' }}>
          {Object.keys(localStorage)
            .filter(k => k.startsWith('debter_'))
            .map(k => `${k}: ${localStorage.getItem(k)?.substring(0, 100)}...`)
            .join('\n') || '(bo\'sh)'}
        </pre>
      </div>
    </div>
  );
}
