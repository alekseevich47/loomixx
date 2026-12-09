import {
  EMAIL,
  EXPERIENCE,
  PHONE_DISPLAY,
  PROJECTS,
  SITE,
  SKILLS,
} from './resume-data';

const ABOUT_P1 =
  'AI-разработчик с продуктовым мышлением: быстро учусь, адаптируюсь к новым обстоятельствам, осваиваю новые инструменты и довожу идеи до продакшна.';
const ABOUT_P2 =
  'Убеждён, что в настоящее время AI — главный драйвер эволюции современных продуктов; именно искусственный интеллект сегодня задаёт вектор развития технологий, приближая индустрию к совершенству.';

/** Отображаемый URL с www.; href остаётся валидным https://… */
function withWww(href: string) {
  const bare = href.replace(/^https?:\/\//i, '');
  const display = bare.startsWith('www.') ? bare : `www.${bare}`;
  return { href, display };
}

/** Одностраничный макет для экспорта в PDF (скрыт на экране). */
export function PdfResume() {
  const site = withWww(SITE);

  return (
    <div className="pdf-resume" id="pdf-resume" aria-hidden="true">
      <header className="pdf-topbar">
        <span>Николай Кабенюк</span>
        <span>AI-разработчик</span>
      </header>
      <hr className="pdf-line" />

      <div className="pdf-intro">
        <img className="pdf-photo" src="/assets/portrait-bw.jpg" alt="" width={640} height={609} />
        <div className="pdf-intro-text">
          <h1>
            НИКОЛАЙ
            <br />
            КАБЕНЮК
          </h1>
          <p className="pdf-job">AI-РАЗРАБОТЧИК</p>
          <p className="pdf-about">{ABOUT_P1}</p>
          <p className="pdf-about">{ABOUT_P2}</p>
          <p className="pdf-quote">
            «Мы придём к тому, что код в наших приложениях будут писать ИИ-инженеры вместо людей».
            <cite> Марк Цукерберг — CEO Meta</cite>
          </p>
        </div>
      </div>

      <div className="pdf-columns">
        <div className="pdf-col pdf-col--left">
          <h2>НАВЫКИ</h2>
          <ul className="pdf-skills">
            {SKILLS.map((s) => (
              <li key={s.name}>
                <strong>{s.name}</strong>
                <span>{s.tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pdf-col pdf-col--right">
          <h2>ОПЫТ РАБОТЫ</h2>
          <div className="pdf-exp">
            <p className="pdf-exp-meta">
              {EXPERIENCE.date} | {EXPERIENCE.company}
            </p>
            <p className="pdf-exp-role">{EXPERIENCE.role}</p>
            <ul>
              {EXPERIENCE.paragraphs.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>

          <h2>ПРОЕКТЫ</h2>
          <ul className="pdf-projects">
            {PROJECTS.map((p) => {
              const link = p.href ? withWww(p.href) : null;
              return (
                <li key={p.id}>
                  <strong>{p.modalTitle}</strong>
                  <p>{p.body}</p>
                  {link ? (
                    <a className="pdf-link" href={link.href}>
                      {link.display}
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <hr className="pdf-line" />
      <footer className="pdf-footer">
        <span>{PHONE_DISPLAY}</span>
        <span>Telegram: @alekseevich47</span>
        <a className="pdf-link" href={site.href}>
          {site.display}
        </a>
        <span>{EMAIL}</span>
      </footer>
    </div>
  );
}
