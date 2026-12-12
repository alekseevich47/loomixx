import { useEffect, useState } from 'react';
import { Link } from 'wouter';

import { getCookieConsent, loadMetrika, setCookieConsent } from '@/lib/cookie-consent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = getCookieConsent();
    if (consent === 'accepted') {
      loadMetrika();
      return;
    }
    if (consent === null) setVisible(true);
  }, []);

  function accept() {
    setCookieConsent('accepted');
    loadMetrika();
    setVisible(false);
  }

  function decline() {
    setCookieConsent('declined');
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="cookie-banner" role="dialog" aria-label="Согласие на использование cookie" data-testid="cookie-banner">
      <p className="cookie-banner__text">
        Используем cookie и Яндекс.Метрику для статистики после вашего согласия. Подробнее — в{' '}
        <Link href="/privacy">политике ПД</Link>.
      </p>
      <div className="cookie-banner__actions">
        <button type="button" className="cookie-banner__btn cookie-banner__btn--ghost" onClick={decline} data-testid="button-cookie-decline">
          Только необходимые
        </button>
        <button type="button" className="cookie-banner__btn" onClick={accept} data-testid="button-cookie-accept">
          Принять
        </button>
      </div>
    </div>
  );
}
