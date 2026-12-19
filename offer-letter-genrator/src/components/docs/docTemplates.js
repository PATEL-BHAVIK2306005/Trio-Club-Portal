/**
 * Official Chapter Document Templates Library
 */

export const DOC_TEMPLATES = [
  {
    id: 'circular',
    label: 'Official Circular',
    docType: 'circular',
    title: 'Official Chapter Circular',
    html: `
      <p><strong>Ref:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Date:</strong> {{date}}</p>
      <h1>Official Circular — {{chapter_name}}</h1>
      <p>All core team members and student participants of <strong>{{chapter_name}}</strong> are hereby informed of the upcoming operational schedule for Academic Year {{academic_year}}.</p>
      <h2>1. Purpose &amp; Scope</h2>
      <p>This circular outlines key deliverables, attendance expectations, and event coordination guidelines.</p>
      <ul>
        <li>Confirm department rosters and role assignments.</li>
        <li>Submit event proposals at least 10 days prior to the scheduled date.</li>
        <li>Ensure all credentials and offer letters are verified via QR vault.</li>
      </ul>
      <h2>2. Sign-off</h2>
      <p>Issued by <strong>{{member_name}}</strong> ({{designation}}, {{department}}).</p>
    `
  },
  {
    id: 'mou',
    label: 'Memorandum of Understanding (MoU)',
    docType: 'mou',
    title: 'Memorandum of Understanding',
    html: `
      <p><strong>Ref:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Effective Date:</strong> {{date}}</p>
      <h1>Memorandum of Understanding (MoU)</h1>
      <p>This Memorandum of Understanding is entered into on <strong>{{date}}</strong> between <strong>{{chapter_name}}</strong> (ITM (sls) Baroda University) and the Partner Organization.</p>
      <h2>Article 1: Objectives</h2>
      <p>Both parties agree to collaborate on technical workshops, hackathons, mentorship, and student community initiatives during {{academic_year}}.</p>
      <h2>Article 2: Responsibilities</h2>
      <table>
        <thead><tr><th>Party</th><th>Primary Responsibility</th><th>Contact</th></tr></thead>
        <tbody>
          <tr><td>{{chapter_name}}</td><td>Venue, student outreach, event coordination</td><td>{{email}}</td></tr>
          <tr><td>Partner Organization</td><td>Technical speakers, mentorship, swag/prizes</td><td>Partner Lead</td></tr>
        </tbody>
      </table>
      <h2>Article 3: Signatures</h2>
      <p>Signed for {{chapter_name}} by <strong>{{member_name}}</strong> ({{designation}}).</p>
    `
  },
  {
    id: 'proposal',
    label: 'Event Proposal',
    docType: 'proposal',
    title: 'Chapter Event Proposal',
    html: `
      <p><strong>Ref:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Submitted:</strong> {{date}}</p>
      <h1>Event Proposal — {{chapter_name}}</h1>
      <p><strong>Proposer:</strong> {{member_name}} ({{designation}})</p>
      <h2>Executive Summary</h2>
      <p>A hands-on technical workshop / hackathon designed to equip students with practical cloud and AI engineering skills.</p>
      <h2>Proposed Schedule &amp; Budget</h2>
      <table>
        <thead><tr><th>Segment</th><th>Duration</th><th>Estimated Cost</th></tr></thead>
        <tbody>
          <tr><td>Keynote &amp; Setup</td><td>45 mins</td><td>INR 0</td></tr>
          <tr><td>Hands-on Lab</td><td>120 mins</td><td>INR 2,500</td></tr>
        </tbody>
      </table>
      <h2>Expected Outcomes</h2>
      <ol>
        <li>100+ student attendees with hands-on project deployments.</li>
        <li>Verified digital certificates issued via The Club Query.</li>
      </ol>
    `
  },
  {
    id: 'notice',
    label: 'Official Notice',
    docType: 'notice',
    title: 'Official Notice',
    html: `
      <p><strong>Notice ID:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Date:</strong> {{date}}</p>
      <h1>NOTICE — {{chapter_name}}</h1>
      <p>Attention all members of <strong>{{department}}</strong>: Please note the mandatory review meeting scheduled for this week.</p>
      <blockquote>Attendance is mandatory for all core team leads and coordinators.</blockquote>
      <p>Regards,<br/><strong>{{member_name}}</strong><br/>{{designation}}</p>
    `
  },
  {
    id: 'minutes',
    label: 'Meeting Minutes',
    docType: 'minutes',
    title: 'Executive Meeting Minutes',
    html: `
      <p><strong>Meeting Ref:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Date:</strong> {{date}}</p>
      <h1>Minutes of Meeting — {{chapter_name}}</h1>
      <p><strong>Chair:</strong> {{member_name}} ({{designation}})</p>
      <h2>Agenda Items Discussed</h2>
      <ol>
        <li>Review of active roster and onboarding letters.</li>
        <li>Upcoming workshop logistics and speaker outreach.</li>
        <li>Budget &amp; swag inventory audit.</li>
      </ol>
      <h2>Action Items</h2>
      <ul>
        <li>Finalize speaker confirmation by Friday.</li>
        <li>Publish event registration link on campus portal.</li>
      </ul>
    `
  },
  {
    id: 'permission',
    label: 'Permission Letter',
    docType: 'permission',
    title: 'Venue & Event Permission Letter',
    html: `
      <p><strong>Ref:</strong> {{ref_id}} &nbsp;|&nbsp; <strong>Date:</strong> {{date}}</p>
      <p>To,<br/>The Head of Department / Dean,<br/>ITM (sls) Baroda University</p>
      <h2>Subject: Request for Permission to Conduct {{chapter_name}} Technical Session</h2>
      <p>Respected Sir/Madam,</p>
      <p>On behalf of <strong>{{chapter_name}}</strong>, I ({{member_name}}, {{designation}}) kindly request permission to reserve the seminar hall and audio-visual facilities for our upcoming student technical event.</p>
      <p>Thanking you,<br/><strong>{{member_name}}</strong><br/>{{department}} • {{chapter_name}}</p>
    `
  }
];
