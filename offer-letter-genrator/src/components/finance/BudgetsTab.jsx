import React from 'react';
import { Download, Printer } from 'lucide-react';
import { Card, Badge, Button } from '../ui';

export default function BudgetsTab({ budgets = [], activeOrg }) {
  const handleExportCsv = () => {
    const headers = ['Category', 'Sanctioned', 'Spent', 'Remaining', 'Utilization %'];
    const rows = budgets.map(b => {
      const rem = Number(b.sanctioned) - Number(b.spent);
      const pct = b.sanctioned > 0 ? Math.round((b.spent / b.sanctioned) * 100) : 0;
      return [b.category, b.sanctioned, b.spent, rem, `${pct}%`].join(',');
    });
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeOrg}_budget_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Budget vs Actual Spend</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} /> Print PDF
          </Button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {budgets.map(b => {
          const pct = b.sanctioned > 0 ? Math.round((b.spent / b.sanctioned) * 100) : 0;
          const overBudget = b.spent > b.sanctioned;
          const tone = overBudget || pct >= 95 ? 'is-red' : pct >= 80 ? 'is-amber' : '';
          return (
            <Card key={b.id} style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{b.category}</strong>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="tabular-nums" style={{ fontSize: 'var(--text-sm)' }}>
                    ₹{Number(b.spent).toLocaleString()} / ₹{Number(b.sanctioned).toLocaleString()}
                  </span>
                  <Badge tone={overBudget ? 'danger' : pct >= 80 ? 'warning' : 'success'}>
                    {overBudget ? 'Over Budget' : `${pct}% used`}
                  </Badge>
                </div>
              </div>
              <div className="cq-fin-progress-track">
                <div className={`cq-fin-progress-fill ${tone}`} style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
