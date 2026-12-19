import React, { useState, useEffect, useRef, createContext, useContext, useCallback } from 'react';
import { X, Loader2, ArrowUpDown } from 'lucide-react';
import './ui.css';

/* ============================================================================
 * Button
 * ============================================================================ */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`cq-btn cq-btn-${variant} cq-btn-${size} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={14} className="spin-anim" />}
      {children}
    </button>
  );
}

/* ============================================================================
 * Card
 * ============================================================================ */
export function Card({ children, interactive = false, className = '', ...props }) {
  return (
    <div
      className={`cq-card ${interactive ? 'is-interactive' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/* ============================================================================
 * Badge
 * ============================================================================ */
export function Badge({ children, tone = 'neutral', className = '', ...props }) {
  return (
    <span className={`cq-badge cq-badge-${tone} ${className}`} {...props}>
      {children}
    </span>
  );
}

/* ============================================================================
 * Tabs
 * ============================================================================ */
export function Tabs({ items = [], activeId, onChange, className = '' }) {
  return (
    <div className={`cq-tabs ${className}`} role="tablist">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`cq-tab-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(item.id)}
          >
            {Icon && <Icon size={15} />}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== null && (
              <Badge tone={isActive ? 'chapter' : 'neutral'}>{item.badge}</Badge>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * Skeleton
 * ============================================================================ */
export function Skeleton({ width = '100%', height = 16, style = {}, className = '' }) {
  return (
    <div
      className={`cq-skeleton ${className}`}
      style={{ width, height, ...style }}
      aria-hidden="true"
    />
  );
}

/* ============================================================================
 * EmptyState
 * ============================================================================ */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="cq-empty-state">
      {Icon && (
        <div className="cq-empty-icon">
          <Icon size={22} />
        </div>
      )}
      <h3 className="cq-empty-title">{title}</h3>
      {description && <p className="cq-empty-desc">{description}</p>}
      {action}
    </div>
  );
}

/* ============================================================================
 * Tooltip
 * ============================================================================ */
export function Tooltip({ text, children }) {
  return (
    <span className="cq-tooltip-wrap">
      {children}
      {text && <span className="cq-tooltip-bubble" role="tooltip">{text}</span>}
    </span>
  );
}

/* ============================================================================
 * Modal / Drawer (Esc to close + focus management)
 * ============================================================================ */
export function Modal({ isOpen, onClose, title, drawer = false, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={`cq-modal-backdrop ${drawer ? 'is-drawer' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="cq-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cq-modal-header">
          <h2 style={{ margin: 0, fontSize: 'var(--text-base)', fontWeight: 700 }}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </Button>
        </div>
        <div className="cq-modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Toast Context & Hook
 * ============================================================================ */
const ToastContext = createContext({ addToast: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, tone = 'info', duration = 3200) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="cq-toast-stack" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`cq-toast is-${t.tone}`}>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ============================================================================
 * DataTable (sortable, sticky header, pagination)
 * ============================================================================ */
export function DataTable({ columns = [], rows = [], pageSize = 10, emptyTitle = 'No records found' }) {
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const sortedRows = React.useMemo(() => {
    if (!sortKey) return rows;
    return [...rows].sort((a, b) => {
      const av = String(a[sortKey] ?? '').toLowerCase();
      const bv = String(b[sortKey] ?? '').toLowerCase();
      return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [rows, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const pagedRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div className="cq-table-wrap">
        <table className="cq-table">
          <thead>
            <tr>
              {columns.map(col => (
                <th key={col.key}>
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'inherit',
                        font: 'inherit',
                        textTransform: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        cursor: 'pointer'
                      }}
                    >
                      {col.label}
                      <ArrowUpDown size={12} />
                    </button>
                  ) : col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row, idx) => (
              <tr key={row._id || row.id || idx}>
                {columns.map(col => (
                  <td key={col.key}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
          <span>Page {page} of {totalPages}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * FormField
 * ============================================================================ */
export function FormField({ label, error, id, ...inputProps }) {
  return (
    <div className="cq-field">
      {label && <label className="cq-field-label" htmlFor={id}>{label}</label>}
      <input id={id} className="cq-field-input" {...inputProps} />
      {error && <span className="cq-field-error">{error}</span>}
    </div>
  );
}

/* ============================================================================
 * ConfirmDialog (with optional typed confirmation for destructive actions)
 * ============================================================================ */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  description = '',
  confirmLabel = 'Confirm',
  confirmPhrase = '',
  danger = false
}) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (isOpen) setTyped('');
  }, [isOpen]);

  const canConfirm = !confirmPhrase || typed.trim() === confirmPhrase;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {description && (
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {description}
          </p>
        )}
        {confirmPhrase && (
          <FormField
            id="confirm-phrase-input"
            label={`Type "${confirmPhrase}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={confirmPhrase}
          />
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="secondary" size="md" onClick={onClose}>Cancel</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="md"
            disabled={!canConfirm}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================================================
 * DropdownMenu
 * ============================================================================ */
export function DropdownMenu({ trigger, items = [], align = 'right' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <span onClick={() => setOpen(o => !o)}>{trigger}</span>
      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            [align]: 0,
            minWidth: 190,
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border-strong)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            padding: 4,
            zIndex: 'var(--z-dropdown)',
            display: 'flex',
            flexDirection: 'column',
            gap: 2
          }}
        >
          {items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id || idx}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.tooltip}
                onClick={() => {
                  setOpen(false);
                  item.onClick && item.onClick();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  border: 'none',
                  borderRadius: 'var(--radius-sm)',
                  background: 'transparent',
                  color: item.danger ? 'var(--color-danger)' : 'var(--color-text)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 500,
                  cursor: item.disabled ? 'not-allowed' : 'pointer',
                  opacity: item.disabled ? 0.45 : 1,
                  textAlign: 'left'
                }}
              >
                {Icon && <Icon size={15} />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
