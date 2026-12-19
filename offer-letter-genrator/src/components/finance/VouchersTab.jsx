import React, { useState } from 'react';
import { Plus, Upload, Eye } from 'lucide-react';
import { Button, Card, Badge, Modal, FormField, EmptyState, useToast } from '../ui';
import { compressAndUploadToStorage } from '../../services/serviceHelpers';
import ApprovalStepper from './ApprovalStepper';

export default function VouchersTab({ state, activeOrg, currentUser, onAddVoucher, onDecideStage }) {
  const { addToast } = useToast();
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await compressAndUploadToStorage(file, 'chapter-assets', `${activeOrg}/vouchers`);
      setReceiptUrl(res.publicUrl || res.path);
      addToast('Receipt uploaded to Storage', 'success');
    } catch {
      const reader = new FileReader();
      reader.onload = () => setReceiptUrl(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    onAddVoucher({ title: title.trim(), amount: Number(amount), receipt_url: receiptUrl });
    setTitle('');
    setAmount('');
    setReceiptUrl('');
    setIsNewOpen(false);
    addToast('Voucher submitted for approval', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Expense Vouchers</h3>
        <Button variant="primary" size="sm" onClick={() => setIsNewOpen(true)}>
          <Plus size={14} /> Submit Voucher
        </Button>
      </div>

      {state.vouchers.length === 0 ? (
        <EmptyState
          title="No expense vouchers yet"
          description="Submit a voucher with receipt upload to route through the 5-stage approval pipeline."
          action={<Button variant="primary" size="sm" onClick={() => setIsNewOpen(true)}>Submit Voucher</Button>}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {state.vouchers.map(v => (
            <Card key={v.id} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{v.title}</strong>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    ₹{Number(v.amount).toLocaleString()} • {new Date(v.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {v.receipt_url && (
                    <Button variant="secondary" size="sm" onClick={() => setPreviewUrl(v.receipt_url)}>
                      <Eye size={13} /> Receipt
                    </Button>
                  )}
                  <Badge tone="warning">{v.status || 'pending'}</Badge>
                </div>
              </div>
              <ApprovalStepper
                entityType="voucher"
                entityId={v.id}
                submitterId={v.submitter_id}
                approvals={state.approvals}
                currentUser={currentUser}
                onDecideStage={onDecideStage}
              />
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={isNewOpen} onClose={() => setIsNewOpen(false)} title="Submit Expense Voucher">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField id="v-title" label="Expense Description" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <FormField id="v-amt" label="Amount (INR)" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <div className="cq-field">
            <label className="cq-field-label" htmlFor="v-receipt">Upload Receipt (Image/PDF)</label>
            <input id="v-receipt" type="file" accept="image/*,application/pdf" onChange={handleReceiptUpload} />
            {receiptUrl && <Badge tone="success"><Upload size={12} /> Receipt attached</Badge>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" size="md" onClick={() => setIsNewOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">Submit</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(previewUrl)} onClose={() => setPreviewUrl(null)} title="Receipt Preview">
        {previewUrl && (
          <img src={previewUrl} alt="Voucher receipt" style={{ width: '100%', maxHeight: 460, objectFit: 'contain' }} />
        )}
      </Modal>
    </div>
  );
}
