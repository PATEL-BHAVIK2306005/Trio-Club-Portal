import React, { useState } from 'react';
import { Check, X, Clock, ShieldAlert } from 'lucide-react';
import { Button, Badge, Modal, FormField, useToast } from '../ui';
import { DEFAULT_APPROVAL_STAGES } from './useFinanceState';

export default function ApprovalStepper({
  entityType,
  entityId,
  submitterId,
  approvals = [],
  currentUser,
  onDecideStage
}) {
  const { addToast } = useToast();
  const [rejectModal, setRejectModal] = useState(null);
  const [reasonText, setReasonText] = useState('');
  const [isOverride, setIsOverride] = useState(false);

  const entityApprovals = approvals.filter(
    a => a.entity_type === entityType && a.entity_id === entityId
  );

  const nextPendingStage = DEFAULT_APPROVAL_STAGES.find(s => {
    const rec = entityApprovals.find(a => a.stage === s.stage);
    return !rec || rec.status === 'pending';
  });

  const isSuperAdmin = String(currentUser?.role || '').toUpperCase().includes('ADMIN');

  const handleAction = async (stage, decision, override = false) => {
    const res = await onDecideStage({
      entityType,
      entityId,
      stage,
      decision,
      reason: reasonText,
      submitterId,
      isSuperAdminOverride: override
    });
    if (!res.ok) {
      addToast(res.error, 'danger', 4500);
    } else {
      addToast(`Stage ${stage} ${decision}`, 'success');
      setRejectModal(null);
      setReasonText('');
      setIsOverride(false);
    }
  };

  return (
    <div className="cq-stepper-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-text)' }}>
          Approval Pipeline
        </span>
        <Badge tone={nextPendingStage ? 'warning' : 'success'}>
          {nextPendingStage ? `Waiting for: ${nextPendingStage.required_role}` : 'All stages approved'}
        </Badge>
      </div>

      <div className="cq-stepper-list">
        {DEFAULT_APPROVAL_STAGES.map(st => {
          const rec = entityApprovals.find(a => a.stage === st.stage);
          const status = rec?.status || 'pending';
          const isCurrent = nextPendingStage?.stage === st.stage;

          return (
            <div
              key={st.stage}
              className={`cq-step-node ${status === 'approved' ? 'is-approved' : status === 'rejected' ? 'is-rejected' : isCurrent ? 'is-waiting' : ''}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{st.stage}. {st.required_role}</span>
                {status === 'approved' ? <Check size={13} color="var(--color-success)" /> : status === 'rejected' ? <X size={13} color="var(--color-danger)" /> : <Clock size={13} color="var(--color-text-muted)" />}
              </div>

              {rec ? (
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                  {rec.approver_name || 'Reviewer'} • {new Date(rec.decided_at).toLocaleDateString()}
                  {rec.reason && <div style={{ color: 'var(--color-danger)' }}>Reason: {rec.reason}</div>}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                  {isCurrent ? 'Pending decision' : 'Queued'}
                </div>
              )}

              {isCurrent && (
                <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                  <Button variant="primary" size="sm" style={{ height: 24, padding: '0 8px' }} onClick={() => handleAction(st.stage, 'approved', false)}>
                    Approve
                  </Button>
                  <Button variant="secondary" size="sm" style={{ height: 24, padding: '0 8px' }} onClick={() => { setIsOverride(false); setRejectModal(st); }}>
                    Reject
                  </Button>
                  {isSuperAdmin && (
                    <Button
                      variant="ghost"
                      size="sm"
                      style={{ height: 24, padding: '0 6px' }}
                      title="Super Admin Override (requires reason)"
                      onClick={() => { setIsOverride(true); setRejectModal(st); }}
                    >
                      <ShieldAlert size={12} />
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        isOpen={Boolean(rejectModal)}
        onClose={() => setRejectModal(null)}
        title={isOverride ? 'Super Admin Override (Audit Logged)' : `Reject Stage ${rejectModal?.stage}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField
            id="approval-reason-input"
            label={isOverride ? 'Mandatory Override Reason' : 'Rejection Reason'}
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Enter clear justification..."
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={() => setRejectModal(null)}>Cancel</Button>
            <Button
              variant={isOverride ? 'primary' : 'danger'}
              size="sm"
              disabled={!reasonText.trim()}
              onClick={() => handleAction(rejectModal.stage, isOverride ? 'approved' : 'rejected', isOverride)}
            >
              {isOverride ? 'Confirm Override' : 'Confirm Reject'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
