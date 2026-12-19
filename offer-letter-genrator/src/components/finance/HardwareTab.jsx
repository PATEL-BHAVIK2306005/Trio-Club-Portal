import React, { useState } from 'react';
import { Plus, AlertTriangle, Check } from 'lucide-react';
import { Button, Badge, Modal, FormField, EmptyState, useToast } from '../ui';

export default function HardwareTab({ assets = [], loans = [], onAddLoan, onMarkReturned }) {
  const { addToast } = useToast();
  const [isLoanOpen, setIsLoanOpen] = useState(false);
  const [borrower, setBorrower] = useState('');
  const [assetName, setAssetName] = useState(assets[0]?.name || 'IoT Kit');
  const [dueDate, setDueDate] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!borrower.trim() || !dueDate) return;
    onAddLoan({ borrower: borrower.trim(), asset_name: assetName, due_date: dueDate });
    setBorrower('');
    setDueDate('');
    setIsLoanOpen(false);
    addToast('Hardware loan issued', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Hardware Lending &amp; Overdue Alerts</h3>
        <Button variant="primary" size="sm" onClick={() => setIsLoanOpen(true)}>
          <Plus size={14} /> Issue Hardware Loan
        </Button>
      </div>

      {loans.length === 0 ? (
        <EmptyState title="No active hardware loans" description="Track lab hardware kits and due-date returns here." />
      ) : (
        <div className="cq-table-wrap">
          <table className="cq-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Borrower</th>
                <th>Due Date</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loans.map(loan => {
                const isOverdue = !loan.returned && loan.due_date && new Date(loan.due_date) < new Date();
                return (
                  <tr key={loan.id}>
                    <td style={{ fontWeight: 600 }}>{loan.asset_name}</td>
                    <td>{loan.borrower}</td>
                    <td>{loan.due_date}</td>
                    <td>
                      {loan.returned ? (
                        <Badge tone="success">Returned</Badge>
                      ) : isOverdue ? (
                        <Badge tone="danger"><AlertTriangle size={11} /> Overdue</Badge>
                      ) : (
                        <Badge tone="warning">On Loan</Badge>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {!loan.returned && (
                        <Button variant="secondary" size="sm" onClick={() => onMarkReturned(loan.id)}>
                          <Check size={13} /> Mark Returned
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={isLoanOpen} onClose={() => setIsLoanOpen(false)} title="Issue Hardware Loan">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField id="hw-asset" label="Hardware Asset" value={assetName} onChange={(e) => setAssetName(e.target.value)} required />
          <FormField id="hw-borrower" label="Borrower Name" value={borrower} onChange={(e) => setBorrower(e.target.value)} required />
          <FormField id="hw-due" label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" size="md" onClick={() => setIsLoanOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">Issue Loan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
