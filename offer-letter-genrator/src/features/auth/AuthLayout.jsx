import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileCheck2, Users, Sun, Moon, QrCode } from 'lucide-react';
import { Button } from '../../components/ui';
import qccAppIcon from '../../assets/qcc_app_icon.jpg';
import {
  APP_NAME,
  APP_SHORT_NAME,
  APP_SUBTITLE,
  BRAND_CHAPTER_SLOTS
} from '../../config/brand';
import './AuthLayout.css';

const QUOTES = [
  {
    text: 'Verified credentials and transparent chapter governance, built for student builders.',
    author: `${APP_NAME} · ${APP_SHORT_NAME}`
  },
  {
    text: 'Every appointment letter, certificate, and approval in one auditable workspace.',
    author: 'Campus Engineering Chapters'
  },
  {
    text: 'Security first: role-verified access, tamper-proof QR verification, and clean records.',
    author: APP_SUBTITLE
  }
];

export default function AuthLayout({
  theme = 'light',
  onToggleTheme,
  onOpenVerify,
  children
}) {
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % QUOTES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const activeQuote = QUOTES[quoteIdx];

  return (
    <div className="cq-auth-page">
      <header className="cq-auth-topbar">
        <div className="cq-auth-topbar-actions">
          {onOpenVerify && (
            <Button
              variant="secondary"
              size="md"
              onClick={onOpenVerify}
              aria-label="Verify a certificate or offer letter without signing in"
            >
              <QrCode size={16} />
              <span>Verify a certificate</span>
            </Button>
          )}

          {onToggleTheme && (
            <Button
              variant="secondary"
              size="md"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </Button>
          )}
        </div>
      </header>

      <main className="cq-auth-center">
        <div className="cq-auth-card">
          {/* Left Generic Brand Panel (Collapses to compact header on mobile) */}
          <aside className="cq-auth-brand" aria-label="Platform overview">
            <div className="cq-auth-brand-top">
              <div className="cq-auth-logo-row">
                <img
                  src={qccAppIcon}
                  alt={`${APP_NAME} App Icon`}
                  className="cq-auth-logo-mark"
                  style={{ objectFit: 'cover', padding: 0 }}
                />
                <div>
                  <h1 className="cq-auth-brand-title">{APP_NAME}</h1>
                  <p className="cq-auth-brand-univ">{APP_SUBTITLE}</p>
                </div>
              </div>

              {/* 3 Active Chapters + 4th Coming Soon Badge */}
              <div className="cq-qcc-quad-strip" aria-label="Chapter ecosystem">
                {BRAND_CHAPTER_SLOTS.map((slot) => (
                  <span
                    key={slot.code}
                    className={`cq-qcc-slot ${slot.active ? 'is-active' : 'is-soon'}`}
                  >
                    <span
                      className="cq-qcc-dot"
                      style={{ background: slot.active ? slot.color : 'transparent', borderColor: slot.color }}
                      aria-hidden="true"
                    />
                    <span>{slot.label}</span>
                  </span>
                ))}
              </div>

              <p className="cq-auth-brand-lead">
                Unified campus chapter portal for official letters, verified certificates, team rosters, and finance approvals.
              </p>

              <ul className="cq-auth-points">
                <li className="cq-auth-point">
                  <span className="cq-auth-point-icon" aria-hidden="true">
                    <ShieldCheck size={16} />
                  </span>
                  <span>Role-verified access with multi-factor protection for privileged accounts.</span>
                </li>
                <li className="cq-auth-point">
                  <span className="cq-auth-point-icon" aria-hidden="true">
                    <FileCheck2 size={16} />
                  </span>
                  <span>Cryptographically verifiable offer letters and event certificates.</span>
                </li>
                <li className="cq-auth-point">
                  <span className="cq-auth-point-icon" aria-hidden="true">
                    <Users size={16} />
                  </span>
                  <span>Single workspace across AWS SBG, Techno Lab, and GDGoC chapters.</span>
                </li>
              </ul>
            </div>

            <blockquote className="cq-auth-quote">
              <p>“{activeQuote.text}”</p>
              <footer>— {activeQuote.author}</footer>
            </blockquote>
          </aside>

          {/* Right Form Panel */}
          <section className="cq-auth-main" aria-label="Authentication">
            {children}
          </section>
        </div>
      </main>
    </div>
  );
}
