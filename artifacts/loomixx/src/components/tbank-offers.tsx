import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { TBANK_DISCLAIMER, TBANK_INSTALLMENT_DISCLAIMER, TBANK_OFFERS, type TBankOffer } from '@/tbank';

function isSafeOfferHref(href: string) {
  return href.startsWith('/') && !href.startsWith('//') && !href.includes('\\') && !href.includes('://');
}

/** Стикеры «Рассрочка» и «Кэшбэк 20%»; клик — окно с условиями. */
export function TBankOffers({ className = '' }: { className?: string }) {
  const [active, setActive] = useState<TBankOffer | null>(null);
  return (
    <>
      <div className={`tbank-offers ${className}`.trim()}>
        {TBANK_OFFERS.map((offer) => (
          <button
            key={offer.id}
            type="button"
            className="tbank-sticker"
            onClick={() => setActive(offer)}
            aria-label={`${offer.title}: условия`}
            data-testid={`button-tbank-${offer.id}`}
          >
            <img src={offer.image} alt={offer.alt} width={360} height={120} loading="lazy" decoding="async" draggable={false} />
          </button>
        ))}
      </div>
      <Dialog open={active !== null} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="tbank-dialog">
          {active ? (
            <>
              <img className="tbank-dialog__sticker" src={active.image} alt="" width={300} height={100} />
              <DialogTitle className="tbank-dialog__title">{active.title}</DialogTitle>
              <DialogDescription className="tbank-dialog__summary">{active.summary}</DialogDescription>
              <div className="tbank-dialog__body">
                {active.details.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
                {active.id === 'installment' ? <p>{TBANK_INSTALLMENT_DISCLAIMER}</p> : null}
                {active.link && isSafeOfferHref(active.link.href) ? (
                  <Link
                    href={active.link.href}
                    className="faq-item__link"
                    data-testid="link-tbank-installment"
                    onClick={() => setActive(null)}
                  >
                    {active.link.label} <ArrowUpRight size={14} />
                  </Link>
                ) : null}
              </div>
              <p className="tbank-dialog__note">{TBANK_DISCLAIMER}</p>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Индексируемый текст про оплату (для посадочных и «Услуг»). */
export function TBankPaymentBlock({ title = 'Удобная оплата для клиентов Т-Банка' }: { title?: string }) {
  return (
    <section className="tbank-block" aria-labelledby="tbank-block-title">
      <div className="tbank-block__copy">
        <h2 id="tbank-block-title">{title}</h2>
        {TBANK_OFFERS.map((offer) => <p key={offer.id}><strong>{offer.title}.</strong> {offer.summary}</p>)}
        <p className="tbank-block__note">
          Нажмите на стикер, чтобы посмотреть условия. {TBANK_DISCLAIMER}{' '}
          Услуги студии — по <Link href="/offer">публичной оферте</Link>.
        </p>
      </div>
      <TBankOffers className="tbank-offers--stack" />
    </section>
  );
}
