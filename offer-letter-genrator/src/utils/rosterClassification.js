/**
 * Roster classification, fuzzy duplicate detection, and CSV import validation.
 */

const LEADERSHIP_KEYWORDS = [
  'organizer',
  'co-organizer',
  'associate coordinator',
  'co-lead',
  'colead',
  'director',
  'head',
  'lead',
  'treasurer',
  'secretary',
  'advisor',
  'mentor',
  'admin',
  'auditor'
];

export function isLeadershipMember(member) {
  if (!member) return false;
  if (member.isCoLead) return true;
  const roleStr = String(member.roleType || member.role || '').trim().toLowerCase();
  if (!roleStr || roleStr === 'general member' || roleStr === 'core member' || roleStr === 'core team member' || roleStr === 'member') {
    return false;
  }
  return LEADERSHIP_KEYWORDS.some(kw => roleStr.includes(kw));
}

export function isGeneralMember(member) {
  if (!member) return false;
  return !isLeadershipMember(member);
}

export function computeRosterKpis(orgMembers = [], departmentsList = []) {
  const leadership = orgMembers.filter(isLeadershipMember).length;
  const generalMembers = orgMembers.filter(isGeneralMember).length;
  const departments = departmentsList.filter(d => d && d !== 'All').length;
  return {
    total: orgMembers.length,
    departments,
    leadership,
    generalMembers
  };
}

export function levenshtein(a = '', b = '') {
  const s = a.toLowerCase().trim();
  const t = b.toLowerCase().trim();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const dp = Array.from({ length: s.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = 0; i <= s.length; i++) dp[i][0] = i;
  for (let j = 0; j <= t.length; j++) dp[0][j] = j;

  for (let i = 1; i <= s.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[s.length][t.length];
}

/**
 * Fuzzy duplicate detection:
 * - Same email
 * - Same enrollmentNo / enrollment_no
 * - Fuzzy name match (Levenshtein <= 2 on first+last or full name)
 */
export function findDuplicateMemberGroups(orgMembers = []) {
  const groups = [];
  const used = new Set();

  for (let i = 0; i < orgMembers.length; i++) {
    if (used.has(i)) continue;
    const a = orgMembers[i];
    const matches = [a];
    const reasons = new Set();

    const emailA = (a.email || '').trim().toLowerCase();
    const enrollA = (a.enrollmentNo || a.enrollment_no || '').trim().toLowerCase();
    const nameA = (a.name || '').trim().toLowerCase();

    for (let j = i + 1; j < orgMembers.length; j++) {
      if (used.has(j)) continue;
      const b = orgMembers[j];
      const emailB = (b.email || '').trim().toLowerCase();
      const enrollB = (b.enrollmentNo || b.enrollment_no || '').trim().toLowerCase();
      const nameB = (b.name || '').trim().toLowerCase();

      let matched = false;
      if (emailA && emailB && emailA === emailB) {
        matched = true;
        reasons.add('Same email');
      } else if (enrollA && enrollB && enrollA === enrollB) {
        matched = true;
        reasons.add('Same enrollment no.');
      } else if (nameA && nameB && nameA.length >= 4 && levenshtein(nameA, nameB) <= 2) {
        matched = true;
        reasons.add('Fuzzy name match');
      }

      if (matched) {
        used.add(j);
        matches.push(b);
      }
    }

    if (matches.length > 1) {
      used.add(i);
      groups.push({
        reason: Array.from(reasons).join(' + '),
        items: matches
      });
    }
  }

  return groups;
}

export function parseAndValidateRosterCsv(csvText, activeOrg = 'AWS_SBG') {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { validRows: [], errors: [{ row: 0, message: 'CSV must include a header row and at least one data row.' }] };
  }

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const validRows = [];
  const errors = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim());
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cols[idx] || '';
    });

    const name = rowObj.name || rowObj.full_name || '';
    const email = rowObj.email || '';
    const department = rowObj.department || 'General / Unassigned';
    const roleType = rowObj.roletype || rowObj.role || 'General Member';

    if (!name) {
      errors.push({ row: i + 1, message: 'Missing member name' });
      continue;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push({ row: i + 1, message: `Invalid email "${email}"` });
      continue;
    }

    validRows.push({
      name,
      email,
      department,
      roleType,
      designation: rowObj.designation || `${roleType} • ${department}`,
      branch: rowObj.branch || 'B.Tech CSE',
      semester: rowObj.semester || '5',
      organization: activeOrg
    });
  }

  return { validRows, errors };
}
