import React, { useState } from 'react';
import { Plus, Printer, MoreVertical, Trash2, RotateCcw, Check, SlidersHorizontal } from 'lucide-react';
import { Button, Card, Badge, Modal, FormField, DropdownMenu, EmptyState, useToast } from '../ui';
import ApprovalStepper from './ApprovalStepper';

export default function SwagsTab({
  state,
  stockMap,
  members = [],
  currentUser,
  onAllotSwagKit,
  onUndoAllotment,
  onToggleClaimed,
  onDeleteAllotment,
  onDecideStage
}) {
  const { addToast } = useToast();
  const [isAllotOpen, setIsAllotOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [selectedSwagId, setSelectedSwagId] = useState(state.swagItems[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [expandedRow, setExpandedRow] = useState(null);
  const [visibleCols, setVisibleCols] = useState(() => {
    try {
      const raw = localStorage.getItem('tcq_swag_cols');
      return raw ? JSON.parse(raw) : { items: true, remarks: true, status: true };
    } catch {
      return { items: true, remarks: true, status: true };
    }
  });

  const toggleCol = (col) => {
    const next = { ...visibleCols, [col]: !visibleCols[col] };
    setVisibleCols(next);
    try { localStorage.setItem('tcq_swag_cols', JSON.stringify(next)); } catch {}
  };

  const handleAllotSubmit = (e) => {
    e.preventDefault();
    const item = state.swagItems.find(s => s.id === selectedSwagId);
    if (!item || !memberName.trim()) {
      addToast('Select a member and swag item', 'warning');
      return;
    }
    const res = onAllotSwagKit({
      memberName: memberName.trim(),
      items: [{ swagId: item.id, name: item.name, qty: Number(qty) || 1 }],
      remarks: remarks.trim()
    });
    if (!res.ok) {
      addToast(res.error, 'danger');
      return;
    }
    addToast(`Allotted ${qty}x ${item.name} to ${memberName} (Undo available)`, 'success');
    setIsAllotOpen(false);
    setMemberName('');
    setRemarks('');
    setQty(1);
  };

  const handlePrintApprovedManifest = () => {
    const approvedRows = state.swagAllotments.filter(a => {
      const st4 = state.approvals.find(ap => ap.entity_type === 'swag_allotment' && ap.entity_id === a.id && ap.stage === 4);
      return st4?.status === 'approved' || a.approved;
    });
    if (approvedRows.length === 0) {
      addToast('No fully approved swag rows to print in manifest yet.', 'warning');
      return;
    }
    window.print();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Stock Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        {state.swagItems.map(item => {
          const left = stockMap.get(item.id) ?? 0;
          return (
            <Card key={item.id} style={{ padding: 12 }}>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{item.name}</div>
              <div style={{ fontSize: 'var(--text-lg)', fontWeight: 700 }} className="tabular-nums">
                {left} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)' }}>in stock</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <DropdownMenu
          align="left"
          trigger={
            <Button variant="secondary" size="sm">
              <SlidersHorizontal size={14} /> Columns
            </Button>
          }
          items={[
            { id: 'items', label: `${visibleCols.items ? '✓ ' : ''}Allotted Swags`, onClick: () => toggleCol('items') },
            { id: 'remarks', label: `${visibleCols.remarks ? '✓ ' : ''}Remarks`, onClick: () => toggleCol('remarks') },
            { id: 'status', label: `${visibleCols.status ? '✓ ' : ''}Claim Status`, onClick: () => toggleCol('status') }
          ]}
        />

        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={handlePrintApprovedManifest}>
            <Printer size={14} /> Print Manifest PDF
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsAllotOpen(true)}>
            <Plus size={14} /> Allot Swag Kit
          </Button>
        </div>
      </div>

      {/* Table */}
      {state.swagAllotments.length === 0 ? (
        <EmptyState
          title="No swag kits allotted yet"
          description="Allot a swag kit to a chapter member; stock is automatically validated."
          action={<Button variant="primary" size="sm" onClick={() => setIsAllotOpen(true)}>Allot Swag Kit</Button>}
        />
      ) : (
        <div className="cq-table-wrap">
          <table className="cq-table">
            <thead>
              <tr>
                <th>Recipient</th>
                {visibleCols.items && <th>Allotted Swags</th>}
                {visibleCols.remarks && <th>Remarks</th>}
                {visibleCols.status && <th>Status</th>}
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.swagAllotments.map(row => {
                const items = row.items || [];
                const shown = items.slice(0, 3);
                const extra = items.length - shown.length;
                const isExpanded = expandedRow === row.id;

                return (
                  <React.Fragment key={row.id}>
                    <tr>
                      <td style={{ fontWeight: 600 }}>{row.member_name}</td>
                      {visibleCols.items && (
                        <td>
                          <div className="cq-swag-chips">
                            {shown.map((it, i) => (
                              <Badge key={i} tone="neutral">{it.qty}× {it.name}</Badge>
                            ))}
                            {extra > 0 && <Badge tone="chapter">+{extra}</Badge>}
                          </div>
                        </td>
                      )}
                      {visibleCols.remarks && (
                        <td>
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text)' }}>
                            {row.remarks ? (row.remarks.length > 40 ? `${row.remarks.slice(0, 40)}…` : row.remarks) : '—'}
                          </span>
                        </td>
                      )}
                      {visibleCols.status && (
                        <td>
                          <Badge tone={row.claimed ? 'success' : 'warning'}>
                            {row.claimed ? 'Claimed' : 'Pending Claim'}
                          </Badge>
                        </td>
                      )}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          <Button variant="secondary" size="sm" onClick={() => onToggleClaimed(row.id)}>
                            <Check size={13} /> {row.claimed ? 'Unclaim' : 'Mark claimed'}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setExpandedRow(isExpanded ? null : row.id)}>
                            Pipeline
                          </Button>
                          <DropdownMenu
                            trigger={<Button variant="ghost" size="sm" aria-label="More swag actions"><MoreVertical size={14} /></Button>}
                            items={[
                              { id: 'undo', label: 'Undo Allotment', icon: RotateCcw, onClick: () => onUndoAllotment(row.id) },
                              { id: 'del', label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteAllotment(row.id) }
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={5}>
                          <ApprovalStepper
                            entityType="swag_allotment"
                            entityId={row.id}
                            submitterId={row.submitter_id}
                            approvals={state.approvals}
                            currentUser={currentUser}
                            onDecideStage={onDecideStage}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Allot Swag Kit Modal */}
      <Modal isOpen={isAllotOpen} onClose={() => setIsAllotOpen(false)} title="Allot Swag Kit">
        <form onSubmit={handleAllotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField
            id="swag-member-name"
            label="Member Name"
            list="roster-members-datalist"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="Select or type member name..."
          />
          <datalist id="roster-members-datalist">
            {members.map((m, i) => <option key={i} value={m.name} />)}
          </datalist>

          <div className="cq-field">
            <label className="cq-field-label" htmlFor="swag-item-select">Swag Item</label>
            <select
              id="swag-item-select"
              className="cq-field-input"
              value={selectedSwagId}
              onChange={(e) => setSelectedSwagId(e.target.value)}
            >
              {state.swagItems.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({stockMap.get(s.id) ?? 0} in stock)
                </option>
              ))}
            </select>
          </div>

          <FormField
            id="swag-qty-input"
            label="Quantity"
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />

          <FormField
            id="swag-remarks-input"
            label="Remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Event or role justification..."
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" size="md" onClick={() => setIsAllotOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">Allot Kit</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
