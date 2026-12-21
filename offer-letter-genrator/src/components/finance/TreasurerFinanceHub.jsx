import React, { useState } from 'react';
import { Gift, Wallet, Receipt, TrendingUp, Cpu } from 'lucide-react';
import { Card, Badge, Tabs } from '../ui';
import { useFinanceState } from './useFinanceState';
import SwagsTab from './SwagsTab';
import BudgetsTab from './BudgetsTab';
import VouchersTab from './VouchersTab';
import SponsorshipsTab from './SponsorshipsTab';
import HardwareTab from './HardwareTab';
import './TreasurerFinanceHub.css';

export default function TreasurerFinanceHub({
  activeOrg = 'AWS_SBG',
  currentUser = null,
  clubConfig = {},
  itmbuLogo = '',
  clubLogo = '',
  members = []
}) {
  const [activeTab, setActiveTab] = useState('swags');
  const [roleFilter, setRoleFilter] = useState('all');

  const {
    state,
    stockMap,
    kpis,
    allotSwagKit,
    undoAllotment,
    toggleClaimed,
    deleteAllotment,
    addVoucher,
    addSponsorship,
    addHardwareLoan,
    markHardwareReturned,
    decideStage
  } = useFinanceState(activeOrg, currentUser);

  const spentPct = kpis.sanctioned > 0 ? Math.round((kpis.spent / kpis.sanctioned) * 100) : 0;
  const spentTone = spentPct >= 95 ? 'is-red' : spentPct >= 80 ? 'is-amber' : '';

  return (
    <div className="cq-fin-shell">
      {/* Header */}
      <div className="cq-fin-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              Finance &amp; Swags Hub
            </h2>
            <Badge tone="neutral">Official Audit Desk</Badge>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {clubConfig?.shortName || activeOrg} treasury, swag inventory, vouchers, and multi-stage approvals.
          </p>
        </div>

        <select
          className="cq-tb-select"
          style={{ height: 34 }}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by approval stage or perspective"
        >
          <option value="all">All Perspectives</option>
          <option value="pending_treasurer">Waiting: Treasurer</option>
          <option value="pending_colead">Waiting: Co-Organizer</option>
          <option value="pending_advisor">Waiting: Faculty Advisor</option>
          <option value="pending_admin">Waiting: Super Admin</option>
        </select>
      </div>

      {/* 4 Clickable KPI Cards */}
      <div className="cq-fin-kpis">
        <Card interactive className="cq-fin-kpi-card" onClick={() => setActiveTab('budgets')}>
          <span className="cq-tm-kpi-label">Sanctioned Budget</span>
          <span className="cq-fin-kpi-val">₹{kpis.sanctioned.toLocaleString()}</span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {state.budgets.length} active budget lines
          </span>
        </Card>

        <Card interactive className="cq-fin-kpi-card" onClick={() => setActiveTab('vouchers')}>
          <span className="cq-tm-kpi-label">Spent</span>
          <span className="cq-fin-kpi-val">₹{kpis.spent.toLocaleString()}</span>
          <div className="cq-fin-progress-track">
            <div className={`cq-fin-progress-fill ${spentTone}`} style={{ width: `${Math.min(100, spentPct)}%` }} />
          </div>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {spentPct}% of sanctioned budget
          </span>
        </Card>

        <Card interactive className="cq-fin-kpi-card" onClick={() => setActiveTab('sponsorships')}>
          <span className="cq-tm-kpi-label">Inflows</span>
          <span className="cq-fin-kpi-val">₹{kpis.inflows.toLocaleString()}</span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {state.sponsorships.length} grant(s) &amp; sponsors
          </span>
        </Card>

        <Card interactive className="cq-fin-kpi-card" onClick={() => setActiveTab('swags')}>
          <span className="cq-tm-kpi-label">Swag Kits</span>
          <span className="cq-fin-kpi-val">{kpis.claimed} / {kpis.allotted}</span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            Claimed vs allotted
          </span>
        </Card>
      </div>

      {/* 5 Main Tabs */}
      <div className="cq-fin-tabs-bar">
        <Tabs
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'swags', label: 'Swags', icon: Gift, badge: state.swagAllotments.length },
            { id: 'budgets', label: 'Budgets', icon: Wallet },
            { id: 'vouchers', label: 'Vouchers', icon: Receipt, badge: state.vouchers.length },
            { id: 'sponsorships', label: 'Sponsorships', icon: TrendingUp },
            { id: 'hardware', label: 'Hardware', icon: Cpu, badge: state.hardwareLoans.filter(l => !l.returned).length }
          ]}
        />
      </div>

      {activeTab === 'swags' && (
        <SwagsTab
          state={state}
          stockMap={stockMap}
          members={members}
          currentUser={currentUser}
          activeOrg={activeOrg}
          clubConfig={clubConfig}
          itmbuLogo={itmbuLogo}
          clubLogo={clubLogo}
          onAllotSwagKit={allotSwagKit}
          onUndoAllotment={undoAllotment}
          onToggleClaimed={toggleClaimed}
          onDeleteAllotment={deleteAllotment}
          onDecideStage={decideStage}
        />
      )}

      {activeTab === 'budgets' && (
        <BudgetsTab budgets={state.budgets} activeOrg={activeOrg} />
      )}

      {activeTab === 'vouchers' && (
        <VouchersTab
          state={state}
          activeOrg={activeOrg}
          currentUser={currentUser}
          onAddVoucher={addVoucher}
          onDecideStage={decideStage}
        />
      )}

      {activeTab === 'sponsorships' && (
        <SponsorshipsTab sponsorships={state.sponsorships} onAddSponsorship={addSponsorship} />
      )}

      {activeTab === 'hardware' && (
        <HardwareTab
          assets={state.hardwareAssets}
          loans={state.hardwareLoans}
          onAddLoan={addHardwareLoan}
          onMarkReturned={markHardwareReturned}
        />
      )}
    </div>
  );
}
