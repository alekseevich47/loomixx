import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from 'wouter';
import {
  TBANK_DOCS,
  TBANK_DISCLAIMER,
  TBANK_INSTALLMENT_DISCLAIMER,
  isTbankPdfUrl,
} from '@/tbank';

export default function InstallmentPage() {
  return (
    <main className="container-wide legal-doc">
      <section className="page-hero">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} />На главную
        </Link>
        <h1>Рассрочка от Т-Банка</h1>
        <p className="page-lead">
          Мы сотрудничаем с банком «Т-Банк». Рассрочку предоставляет банк; студия Loomixx не является кредитором.
        </p>
      </section>
      <div className="legal-doc__body">
        <section className="legal-doc__section">
          <h2>Как это работает</h2>
          <p>
            Рассрочка — форма кредита, при которой переплата может не возникать за счёт скидки продавца.
            Если скидка не покрывает все проценты, может образоваться переплата.
          </p>
          <p>
            Оформить рассрочку можно, если вы гражданин РФ в возрасте от 18 до 75 лет с пропиской на территории РФ.
            Номер телефона для заявки должен начинаться на +7 (9**). Подтверждать доход необязательно — достаточно паспорта.
          </p>
          <p>
            Сумма покупки — от 3 000 до 500 000 ₽, срок — от 3 до 36 месяцев. Начальная сумма зависит от срока:
            подходит ли ваша сумма, уточните у студии при согласовании оплаты. Решение банка обычно занимает около двух минут.
          </p>
          <p>
            Договор можно подписать по СМС, через Self ID или на встрече с представителем. График платежей приходит
            на электронную почту или ссылкой в СМС. Рассрочку можно погасить досрочно — плата за это не взимается.
          </p>
        </section>
        <section className="legal-doc__section">
          <h2>Обязательная информация</h2>
          <p className="legal-doc__disclaimer">{TBANK_INSTALLMENT_DISCLAIMER}</p>
          <p>
            Информация размещена в соответствии с ч. 4 и ч. 6 ст. 5 Федерального закона от 21.12.2013 № 353-ФЗ
            «О потребительском кредите (займе)». Полные условия кредитора — в документах ниже.
          </p>
        </section>
        <section className="legal-doc__section">
          <h2>Документы Т-Банка</h2>
          <p>Официальные материалы банка можно открыть или сохранить в PDF:</p>
          <ul className="legal-doc__files">
            {TBANK_DOCS.filter((doc) => isTbankPdfUrl(doc.href)).map((doc) => (
              <li key={doc.href}>
                <a href={doc.href} target="_blank" rel="noopener noreferrer">
                  {doc.label} <ArrowUpRight size={14} />
                </a>
              </li>
            ))}
          </ul>
        </section>
        <p className="legal-doc__note">{TBANK_DISCLAIMER}</p>
      </div>
      <nav className="legal-doc__nav" aria-label="Документы">
        <Link href="/offer">Оферта</Link>
        <Link href="/privacy">Политика ПД</Link>
        <Link href="/contact">Обсудить задачу</Link>
      </nav>
    </main>
  );
}
