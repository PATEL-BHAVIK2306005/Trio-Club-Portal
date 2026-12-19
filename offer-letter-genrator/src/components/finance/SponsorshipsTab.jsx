import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Badge, Modal, FormField, EmptyState, useToast } from '../ui';

export default function SponsorshipsTab({ sponsorships = [], onAddSponsorship }) {
  const { addToast } = useToast();
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [sponsor, setSponsor] = useState('');
  const [amount, setAmount] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!sponsor.trim() || !amount) return;
    onAddSponsorship({
      sponsor: sponsor.trim(),
      amount: Number(amount),
      received_on: new Date().toISOString().slice(0, 10),
      status: 'Received'
    });
    setSponsor('');
    setAmount('');
    setIsNewOpen(false);
    addToast('Sponsorship inflow recorded', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Sponsorships &amp; Inflow Ledger</h3>
        <Button variant="primary" size="sm" onClick={() => setIsNewOpen(true)}>
          <Plus size={14} /> Add Inflow
        </Button>
      </div>

      {sponsorships.length === 0 ? (
        <EmptyState title="No sponsorships recorded" description="Record chapter grants or sponsor inflows here." />
      ) : (
        <div className="cq-table-wrap">
          <table className="cq-table">
            <thead>
              <tr>
                <th>Sponsor / Grant</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sponsorships.map(sp => (
                <tr key={sp.id}>
                  <td style={{ fontWeight: 600 }}>{sp.sponsor}</td>
                  <td className="tabular-nums">₹{Number(sp.amount).toLocaleString()}</td>
                  <td>{sp.received_on}</td>
                  <td><Badge tone="success">{sp.status || 'Received'}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={isNewOpen} onClose={() => setIsNewOpen(false)} title="Record Sponsorship Inflow">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField id="sp-name" label="Sponsor / Organization" value={sponsor} onChange={(e) => setSponsor(e.target.value)} required />
          <FormField id="sp-amt" label="Amount (INR)" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" size="md" onClick={() => setIsNewOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
