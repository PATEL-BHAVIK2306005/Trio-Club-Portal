import React, { useState } from 'react';
import html2pdf from 'html2pdf.js';
import { Plus, Printer, Download, MoreVertical, Trash2, RotateCcw, Check, SlidersHorizontal } from 'lucide-react';
import { Button, Card, Badge, Modal, FormField, DropdownMenu, EmptyState, useToast } from '../ui';
import ApprovalStepper from './ApprovalStepper';

export default function SwagsTab({
  state,
  stockMap,
  members = [],
  currentUser,
  activeOrg = 'AWS_SBG',
  clubConfig = {},
  itmbuLogo = '',
  clubLogo = '',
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
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfActionMode, setPdfActionMode] = useState('download'); // 'download' | 'print'
  const [pdfTitle, setPdfTitle] = useState('Swag Allot Kit Manifest');
  const [pdfSubtitle, setPdfSubtitle] = useState('');
  const [pdfFields, setPdfFields] = useState({
    includeLogos: true,
    includeItems: true,
    includeRemarks: true,
    includeStatus: true,
    includeCandidateSignature: true,
    includeDate: true
  });
  const [pdfSignatories, setPdfSignatories] = useState(() => ([
    {
      id: 'sig-1',
      name: clubConfig?.organizer?.name || 'Organizer',
      title: clubConfig?.organizer?.title || 'Lead Organizer',
      signatureImage: ''
    },
    {
      id: 'sig-2',
      name: clubConfig?.advisor?.name || 'Faculty Advisor',
      title: clubConfig?.advisor?.title || 'Advisor',
      signatureImage: ''
    }
  ]));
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

  const isSuperAdmin = ['admin', 'super_admin', 'master_admin'].includes(
    String(currentUser?.role || currentUser?.roleType || '').trim().toLowerCase()
  );

  const getManifestRows = () => {
    if (isSuperAdmin) {
      return state.swagAllotments || [];
    }
    return (state.swagAllotments || []).filter(a => {
      const st4 = state.approvals.find(ap => ap.entity_type === 'swag_allotment' && ap.entity_id === a.id && ap.stage === 4);
      return st4?.status === 'approved' || a.approved;
    });
  };

  const openPdfCustomizer = (mode = 'download') => {
    const rows = getManifestRows();
    if (rows.length === 0) {
      addToast(
        isSuperAdmin
          ? 'No swag allotment rows available yet.'
          : 'No fully approved swag rows available yet.',
        'warning'
      );
      return;
    }
    setPdfActionMode(mode);
    setPdfSubtitle(
      `${clubConfig?.name || activeOrg} • ITM (sls) Baroda University Chapter`
    );
    setIsPdfModalOpen(true);
  };

  const handleAddSignatory = () => {
    setPdfSignatories(prev => [
      ...prev,
      {
        id: `sig-${Date.now()}`,
        name: '',
        title: `Signatory ${prev.length + 1}`,
        signatureImage: ''
      }
    ]);
  };

  const handleUpdateSignatory = (id, field, value) => {
    setPdfSignatories(prev => prev.map(s => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const handleUploadSignatoryImage = (id, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      handleUpdateSignatory(id, 'signatureImage', ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveSignatory = (id) => {
    setPdfSignatories(prev => (prev.length > 1 ? prev.filter(s => s.id !== id) : prev));
  };

  const buildManifestContainer = () => {
    const rows = getManifestRows();
    const esc = (val) => String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const dateText = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const headerLogosHtml = pdfFields.includeLogos
      ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:12px;margin-bottom:14px;border-bottom:2px solid #0f172a;">
          <div style="width:90px;display:flex;align-items:center;">
            ${clubLogo ? `<img src="${clubLogo}" alt="Club Logo" style="max-height:46px;max-width:90px;object-fit:contain;" />` : `<strong style="font-size:12px;color:#1e293b;">${esc(clubConfig?.shortName || activeOrg)}</strong>`}
          </div>
          <div style="flex:1;text-align:center;">
            <div style="font-size:16px;font-weight:700;color:#0f172a;letter-spacing:-0.2px;">${esc(pdfTitle || 'Swag Allot Kit Manifest')}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${esc(pdfSubtitle || `${clubConfig?.name || activeOrg} • ITM (sls) Baroda University`)}</div>
          </div>
          <div style="width:90px;display:flex;justify-content:flex-end;align-items:center;">
            ${itmbuLogo ? `<img src="${itmbuLogo}" alt="ITMBU Logo" style="max-height:46px;max-width:90px;object-fit:contain;" />` : `<span style="font-size:11px;color:#475569;">ITMBU</span>`}
          </div>
        </div>
      `
      : `
        <div style="margin-bottom:12px;border-bottom:2px solid #0f172a;padding-bottom:10px;">
          <h2 style="margin:0 0 4px;font-size:18px;color:#0f172a;">${esc(pdfTitle || 'Swag Allot Kit Manifest')}</h2>
          <div style="font-size:11px;color:#475569;">${esc(pdfSubtitle)}</div>
        </div>
      `;

    const headersHtml = [
      `<th style="padding:8px;border:1px solid #cbd5e1;width:36px;">#</th>`,
      `<th style="padding:8px;border:1px solid #cbd5e1;">Recipient</th>`,
      pdfFields.includeItems ? `<th style="padding:8px;border:1px solid #cbd5e1;">Allotted Swags</th>` : '',
      pdfFields.includeRemarks ? `<th style="padding:8px;border:1px solid #cbd5e1;">Remarks</th>` : '',
      pdfFields.includeStatus ? `<th style="padding:8px;border:1px solid #cbd5e1;">Status</th>` : '',
      pdfFields.includeCandidateSignature ? `<th style="padding:8px;border:1px solid #cbd5e1;width:140px;">Candidate Signature</th>` : ''
    ].filter(Boolean).join('');

    const rowsHtml = rows.map((row, idx) => {
      const itemsText = (row.items || []).map(it => `${it.qty}x ${it.name}`).join(', ');
      const cells = [
        `<td style="padding:9px 8px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>`,
        `<td style="padding:9px 8px;border:1px solid #cbd5e1;font-weight:600;">${esc(row.member_name)}</td>`,
        pdfFields.includeItems ? `<td style="padding:9px 8px;border:1px solid #cbd5e1;">${esc(itemsText)}</td>` : '',
        pdfFields.includeRemarks ? `<td style="padding:9px 8px;border:1px solid #cbd5e1;">${esc(row.remarks || '—')}</td>` : '',
        pdfFields.includeStatus ? `<td style="padding:9px 8px;border:1px solid #cbd5e1;">${row.claimed ? 'Claimed' : 'Pending Claim'}</td>` : '',
        pdfFields.includeCandidateSignature ? `<td style="padding:14px 8px;border:1px solid #cbd5e1;text-align:center;color:#94a3b8;font-size:10px;">____________________</td>` : ''
      ].filter(Boolean).join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    const activeSignatories = pdfSignatories.filter(s => (s.name || '').trim() || (s.title || '').trim() || s.signatureImage);
    const signatoriesHtml = activeSignatories.length > 0
      ? `
        <div style="margin-top:34px;display:grid;grid-template-columns:repeat(${Math.min(activeSignatories.length, 4)}, 1fr);gap:18px;page-break-inside:avoid;">
          ${activeSignatories.map(sig => `
            <div style="text-align:center;">
              <div style="height:44px;display:flex;align-items:flex-end;justify-content:center;margin-bottom:6px;">
                ${sig.signatureImage
                  ? `<img src="${sig.signatureImage}" alt="${esc(sig.name)}" style="max-height:42px;max-width:120px;object-fit:contain;" />`
                  : `<span style="font-family:Georgia,serif;font-style:italic;font-size:14px;color:#334155;">${esc(sig.name)}</span>`
                }
              </div>
              <div style="border-top:1px solid #334155;padding-top:5px;">
                <div style="font-size:11px;font-weight:700;color:#0f172a;">${esc(sig.name || 'Authorized Signatory')}</div>
                <div style="font-size:10px;color:#475569;">${esc(sig.title || '')}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `
      : '';

    const container = document.createElement('div');
    container.innerHTML = `
      <div style="font-family:Inter,Arial,sans-serif;padding:22px;color:#0f172a;background:#ffffff;">
        ${headerLogosHtml}
        ${pdfFields.includeDate ? `
          <p style="margin:0 0 12px;font-size:11px;color:#475569;display:flex;justify-content:space-between;">
            <span>Generated on ${esc(dateText)}</span>
            <span>${isSuperAdmin ? 'Super Admin Direct Export' : 'Approved Manifest'} • Total Recipients: ${rows.length}</span>
          </p>
        ` : ''}
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              ${headersHtml}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        ${signatoriesHtml}
      </div>
    `;
    return container;
  };

  const handleConfirmPdfExport = async (e) => {
    if (e) e.preventDefault();
    const container = buildManifestContainer();

    if (pdfActionMode === 'print') {
      const printWin = window.open('', '_blank', 'width=900,height=700');
      if (printWin) {
        printWin.document.write(`<!doctype html><html><head><title>${pdfTitle || 'Swag Manifest'}</title></head><body>${container.innerHTML}</body></html>`);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => printWin.print(), 250);
      } else {
        window.print();
      }
      setIsPdfModalOpen(false);
      return;
    }

    try {
      await html2pdf().set({
        margin: 8,
        filename: `${(pdfTitle || 'Swag_Allot_Kit_Manifest').replace(/[^a-z0-9_-]/gi, '_')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(container).save();
      addToast('Swag Allot Kit Manifest PDF downloaded', 'success');
      setIsPdfModalOpen(false);
    } catch {
      addToast('Failed to generate Swag Kit PDF', 'danger');
    }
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

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" onClick={() => openPdfCustomizer('download')}>
            <Download size={14} /> Download Swag Kit PDF
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openPdfCustomizer('print')}>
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

      {/* Customize Swag Manifest PDF Modal (Logos + Candidate Signature + 2+ Signatories) */}
      <Modal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        title={pdfActionMode === 'print' ? 'Customize & Print Swag Manifest' : 'Customize & Download Swag Kit PDF'}
      >
        <form onSubmit={handleConfirmPdfExport} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <FormField
            id="pdf-manifest-title"
            label="PDF Document Title"
            value={pdfTitle}
            onChange={(e) => setPdfTitle(e.target.value)}
            placeholder="Swag Allot Kit Manifest"
          />
          <FormField
            id="pdf-manifest-subtitle"
            label="Chapter / Subtitle Line"
            value={pdfSubtitle}
            onChange={(e) => setPdfSubtitle(e.target.value)}
          />

          <div>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Include in PDF</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, fontSize: 12.5 }}>
              {[
                { key: 'includeLogos', label: 'Club & ITMBU Logos' },
                { key: 'includeCandidateSignature', label: 'Candidate Signature Column' },
                { key: 'includeItems', label: 'Allotted Swags' },
                { key: 'includeRemarks', label: 'Remarks' },
                { key: 'includeStatus', label: 'Claim Status' },
                { key: 'includeDate', label: 'Generated Date & Count' }
              ].map(opt => (
                <label key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(pdfFields[opt.key])}
                    onChange={(e) => setPdfFields(prev => ({ ...prev, [opt.key]: e.target.checked }))}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>
                Signatories ({pdfSignatories.length}) — Add 2+ Signatures
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={handleAddSignatory}>
                <Plus size={13} /> Add Signatory
              </Button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 230, overflowY: 'auto' }}>
              {pdfSignatories.map((sig, idx) => (
                <div
                  key={sig.id}
                  style={{
                    padding: 10,
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr auto',
                    gap: 8,
                    alignItems: 'center'
                  }}
                >
                  <input
                    type="text"
                    className="cq-field-input"
                    placeholder={`Signatory ${idx + 1} Name`}
                    value={sig.name}
                    onChange={(e) => handleUpdateSignatory(sig.id, 'name', e.target.value)}
                  />
                  <input
                    type="text"
                    className="cq-field-input"
                    placeholder="Role / Title"
                    value={sig.title}
                    onChange={(e) => handleUpdateSignatory(sig.id, 'title', e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <label
                      style={{
                        fontSize: 11,
                        padding: '5px 8px',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {sig.signatureImage ? 'Change Sign' : 'Upload Sign'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => handleUploadSignatoryImage(sig.id, e.target.files?.[0])}
                      />
                    </label>
                    {pdfSignatories.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveSignatory(sig.id)} aria-label="Remove signatory">
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button type="button" variant="secondary" size="md" onClick={() => setIsPdfModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">
              {pdfActionMode === 'print' ? 'Print Manifest PDF' : 'Generate & Download PDF'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
