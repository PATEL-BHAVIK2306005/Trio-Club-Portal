import React, { useState } from 'react';
import { QrCode, Award, Check } from 'lucide-react';
import { Modal, Button, FormField, Badge, useToast } from '../ui';
import { recordEventAttendance } from '../../services/notificationsService';

export default function EventCheckInModal({ isOpen, onClose, activeOrg, onIssueCertificate }) {
  const { addToast } = useToast();
  const [eventTitle, setEventTitle] = useState('Campus Cloud Bootcamp 2026');
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [checkedInList, setCheckedInList] = useState([]);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    if (!attendeeName.trim()) return;
    const entry = {
      id: `att-${Date.now()}`,
      chapter_code: activeOrg,
      event_title: eventTitle,
      attendee_name: attendeeName.trim(),
      attendee_email: attendeeEmail.trim(),
      enrollment_no: enrollmentNo.trim(),
      certificate_issued: false
    };
    await recordEventAttendance(entry);
    setCheckedInList(prev => [entry, ...prev]);
    setAttendeeName('');
    setAttendeeEmail('');
    setEnrollmentNo('');
    addToast(`${entry.attendee_name} checked in`, 'success');
  };

  const handleOneClickIssue = (entry) => {
    if (onIssueCertificate) {
      onIssueCertificate({
        recipientName: entry.attendee_name,
        recipientEmail: entry.attendee_email,
        eventTitle: entry.event_title,
        organization: activeOrg
      });
    }
    setCheckedInList(prev => prev.map(x => (x.id === entry.id ? { ...x, certificate_issued: true } : x)));
    addToast(`Certificate issued for ${entry.attendee_name}`, 'success');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Event QR Check-In & 1-Click Certificates">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form onSubmit={handleCheckIn} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <FormField id="ev-title" label="Event Title" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} required />
          <FormField id="att-name" label="Attendee Name" value={attendeeName} onChange={(e) => setAttendeeName(e.target.value)} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <FormField id="att-email" label="Email" type="email" value={attendeeEmail} onChange={(e) => setAttendeeEmail(e.target.value)} />
            <FormField id="att-enroll" label="Enrollment No." value={enrollmentNo} onChange={(e) => setEnrollmentNo(e.target.value)} />
          </div>
          <Button type="submit" variant="primary" size="md">
            <QrCode size={15} /> Check In Attendee
          </Button>
        </form>

        {checkedInList.length > 0 && (
          <div className="cq-table-wrap">
            <table className="cq-table">
              <thead>
                <tr>
                  <th>Attendee</th>
                  <th>Event</th>
                  <th style={{ textAlign: 'right' }}>Certificate</th>
                </tr>
              </thead>
              <tbody>
                {checkedInList.map(entry => (
                  <tr key={entry.id}>
                    <td style={{ fontWeight: 600 }}>{entry.attendee_name}</td>
                    <td style={{ fontSize: 12 }}>{entry.event_title}</td>
                    <td style={{ textAlign: 'right' }}>
                      {entry.certificate_issued ? (
                        <Badge tone="success"><Check size={12} /> Issued</Badge>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => handleOneClickIssue(entry)}>
                          <Award size={13} /> Issue Cert
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
