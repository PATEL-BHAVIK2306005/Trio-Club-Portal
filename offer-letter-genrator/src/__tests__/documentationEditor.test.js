import { substituteMergeFields, canUserEditDocuments } from '../utils/docMergeFields';
import {
  analyzeDocxFidelity,
  validateImportFile,
  computeRoundTripDiff
} from '../services/docxTransferService';
import {
  createTablesDocxFixture,
  createImagesDocxFixture,
  createListsDocxFixture,
  createHeadersDocxFixture,
  createTrackedChangesDocxFixture
} from '../test-fixtures/docxFixtures';

describe('Merge-field substitution', () => {
  test('replaces roster and chapter merge fields accurately', () => {
    const member = {
      name: 'Aarav Shah',
      letterRefId: 'AWS-SBG/2026/01',
      designation: 'Cloud Lead',
      department: 'Technical Team',
      email: 'aarav@itmbu.ac.in'
    };
    const clubConfig = {
      name: 'AWS Student Builder Group',
      academicYear: '2026-2027'
    };

    const output = substituteMergeFields(
      'Dear {{member_name}} ({{ref_id}}), welcome as {{designation}} in {{chapter_name}}.',
      member,
      clubConfig
    );

    expect(output).toBe(
      'Dear Aarav Shah (AWS-SBG/2026/01), welcome as Cloud Lead in AWS Student Builder Group.'
    );
  });
});

describe('Document Editor RBAC edit/read-only behavior', () => {
  test('allows admin, co_lead, legal_docs, core_member to edit', () => {
    expect(canUserEditDocuments({ role: 'admin' })).toBe(true);
    expect(canUserEditDocuments({ role: 'co_lead' })).toBe(true);
    expect(canUserEditDocuments({ role: 'legal_docs' })).toBe(true);
    expect(canUserEditDocuments({ role: 'core_member' })).toBe(true);
  });

  test('enforces read-only for other roles and unauthenticated users', () => {
    expect(canUserEditDocuments({ role: 'developer' })).toBe(false);
    expect(canUserEditDocuments({ role: 'treasurer' })).toBe(false);
    expect(canUserEditDocuments(null)).toBe(false);
  });
});

describe('DOCX import validation and Fidelity Report (5 fixtures)', () => {
  test('rejects macro-enabled .docm files and oversized files', async () => {
    const docmCheck = await validateImportFile({ name: 'malicious.docm', size: 1024 });
    expect(docmCheck.ok).toBe(false);

    const bigCheck = await validateImportFile({ name: 'huge.docx', size: 25 * 1024 * 1024 });
    expect(bigCheck.ok).toBe(false);
  });

  test('detects tables, images, lists, headers, and tracked changes across 5 fixtures', async () => {
    const tablesReport = await analyzeDocxFidelity(await createTablesDocxFixture());
    expect(tablesReport.stats.hasTables).toBe(true);

    const imagesReport = await analyzeDocxFidelity(await createImagesDocxFixture());
    expect(imagesReport.stats.hasImages).toBe(true);

    const listsReport = await analyzeDocxFidelity(await createListsDocxFixture());
    expect(listsReport.stats.hasLists).toBe(true);

    const headersReport = await analyzeDocxFidelity(await createHeadersDocxFixture());
    expect(headersReport.stats.hasHeadersFooters).toBe(true);
    expect(headersReport.warnings.some(w => w.type === 'headers_footers')).toBe(true);

    const trackedReport = await analyzeDocxFidelity(await createTrackedChangesDocxFixture());
    expect(trackedReport.stats.hasTrackedChanges).toBe(true);
    expect(trackedReport.warnings.some(w => w.type === 'tracked_changes')).toBe(true);

    const diff = computeRoundTripDiff(trackedReport, {
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 1 } }, { type: 'table' }]
    });
    expect(diff.exportedHeadings).toBe(1);
    expect(diff.exportedTables).toBe(1);
  });
});
