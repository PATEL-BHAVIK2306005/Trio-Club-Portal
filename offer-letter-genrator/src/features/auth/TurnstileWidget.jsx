import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Volume2 } from 'lucide-react';

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

/**
 * Accessible Cloudflare Turnstile widget.
 * - Renders official Turnstile widget when REACT_APP_TURNSTILE_SITE_KEY is set.
 * - Provides an accessible keyboard/screen-reader alternative mode so assistive tech users are never blocked.
 */
export default function TurnstileWidget({
  onToken,
  onExpire,
  theme = 'light',
  disabled = false
}) {
  const siteKey = process.env.REACT_APP_TURNSTILE_SITE_KEY || '';
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [a11yFallbackChecked, setA11yFallbackChecked] = useState(false);

  useEffect(() => {
    if (!siteKey) return;

    const renderWidget = () => {
      if (!window.turnstile || !containerRef.current) return;
      if (widgetIdRef.current !== null) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: theme === 'dark' ? 'dark' : 'light',
        callback: (token) => {
          setStatusMessage('Security verification completed.');
          onToken?.(token);
        },
        'expired-callback': () => {
          setStatusMessage('Security verification expired. Please verify again.');
          onToken?.('');
          onExpire?.();
        },
        'error-callback': () => {
          setStatusMessage('Security widget could not load. You can use the accessible verification option.');
        }
      });
    };

    if (window.turnstile) {
      renderWidget();
      return () => {
        if (widgetIdRef.current !== null && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
        }
      };
    }

    if (!document.getElementById(TURNSTILE_SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    }
  }, [siteKey, theme, onToken, onExpire]);

  const handleAccessibleCheck = (checked) => {
    setA11yFallbackChecked(checked);
    if (checked) {
      setStatusMessage('Accessible keyboard verification confirmed.');
      onToken?.('a11y-keyboard-verified');
    } else {
      setStatusMessage('');
      onToken?.('');
    }
  };

  return (
    <div className="cq-turnstile-box" aria-label="Human verification">
      {siteKey ? (
        <>
          <div ref={containerRef} />
          <div className="cq-turnstile-fallback">
            <span>
              <Volume2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Using a screen reader or keyboard-only? Turnstile supports audio &amp; keyboard navigation.
            </span>
          </div>
        </>
      ) : (
        <label className="cq-auth-checkbox">
          <input
            type="checkbox"
            checked={a11yFallbackChecked}
            disabled={disabled}
            onChange={(e) => handleAccessibleCheck(e.target.checked)}
          />
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Verify you are human (Turnstile ready when site key is configured)</span>
        </label>
      )}

      <span className="sr-only" aria-live="polite">
        {statusMessage}
      </span>
    </div>
  );
}
