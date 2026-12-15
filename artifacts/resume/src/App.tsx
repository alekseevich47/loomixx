import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  ChevronRight,
  Code2,
  Download,
  Github,
  LayoutGrid,
  Lightbulb,
  Mail,
  MapPin,
  Moon,
  Phone,
  Send,
  Star,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';

import {
  EMAIL,
  EXPERIENCE,
  GITHUB,
  HERO_PHRASES,
  PHONE_DISPLAY,
  PHONE_TEL,
  PROJECTS,
  SITE,
  SKILLS,
  TELEGRAM,
} from './resume-data';
import { PdfResume } from './pdf-resume';
import { downloadCvPdf } from './download-cv-pdf';
import { BubbleNav } from './components/bubble-nav';
import { isMobileClient, isMobileLayout, prefersReducedMotion } from './lib/viewport';

type SectionId = 'about' | 'skills' | 'experience' | 'projects' | 'contacts';

const NAV: { id: SectionId; label: string; Icon: LucideIcon }[] = [
  { id: 'about', label: 'Обо мне', Icon: UserRound },
  { id: 'skills', label: 'Навыки', Icon: Code2 },
  { id: 'experience', label: 'Опыт', Icon: Briefcase },
  { id: 'projects', label: 'Проекты', Icon: LayoutGrid },
  { id: 'contacts', label: 'Контакты', Icon: Mail },
];

type ModalState = { title: string; body: ReactNode } | null;

function StackBadges({ items }: { items: readonly { name: string; tip: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const current = items.find((item) => item.name === open);

  return (
    <div className="stack-block">
      <strong>Стек:</strong>
      <div className="stack-badges">
        {items.map((item) => (
          <button
            key={item.name}
            type="button"
            className={`stack-badge${open === item.name ? ' is-active' : ''}`}
            aria-expanded={open === item.name}
            onClick={() => setOpen((v) => (v === item.name ? null : item.name))}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className={`stack-tip${current ? ' is-open' : ''}`}>
        <p>{current?.tip}</p>
      </div>
    </div>
  );
}

function HeroTypewriter() {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState(HERO_PHRASES[0]);
  const [deleting, setDeleting] = useState(false);
  const reduceMotion = useRef(prefersReducedMotion());

  useEffect(() => {
    if (reduceMotion.current) {
      setText(HERO_PHRASES[0]);
      return;
    }

    const full = HERO_PHRASES[index];
    const typingMs = deleting ? 36 : 58;
    const pauseEnd = 1600;
    const pauseStart = 420;

    if (!deleting && text === full) {
      const t = window.setTimeout(() => setDeleting(true), pauseEnd);
      return () => window.clearTimeout(t);
    }

    if (deleting && text === '') {
      const t = window.setTimeout(() => {
        setDeleting(false);
        setIndex((i) => (i + 1) % HERO_PHRASES.length);
      }, pauseStart);
      return () => window.clearTimeout(t);
    }

    const t = window.setTimeout(() => {
      const next = deleting ? full.slice(0, text.length - 1) : full.slice(0, text.length + 1);
      setText(next);
    }, typingMs);

    return () => window.clearTimeout(t);
  }, [text, deleting, index]);

  return (
    <em className="hero-typewriter" aria-live="polite">
      {text}
      <span className="hero-typewriter-caret" aria-hidden />
    </em>
  );
}

function ThemeToggle() {
  // Тему выставляет инлайн-скрипт в index.html до первой отрисовки — читаем её оттуда.
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('loomixx-theme', dark ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }, [dark]);

  return (
    <button
      type="button"
      className="theme-fab"
      aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
      onClick={() => setDark((v) => !v)}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

export default function App() {
  const mainRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState<SectionId>('about');
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  // Макет PDF монтируем только на время экспорта: не тянем фото и разметку при загрузке.
  const [pdfRequested, setPdfRequested] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const toastMs = 2400;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      setSelectedSkill(null);
      setSelectedChip(null);
    }, toastMs);
  }, []);

  const scrollTo = useCallback((id: SectionId) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActive(id);

    // На мобиле скроллит документ, не .main-scroll
    if (isMobileLayout()) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // снять залипший :focus/:hover после тапа
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      return;
    }

    mainRef.current?.scrollTo({ top: Math.max(0, el.offsetTop - 18), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      /* ignore */
    }
    showToast('E-mail скопирован');
  };

  const onPhoneClick = async (e: MouseEvent<HTMLAnchorElement>) => {
    if (isMobileClient()) return; // tel: → звонок
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(PHONE_DISPLAY);
    } catch {
      /* ignore */
    }
    showToast('Номер скопирован');
  };

  const openSkillsModal = () => {
    setModal({
      title: 'Все навыки',
      body: (
        <>
          <p>
            <strong>AI и визуал:</strong> AI-coding (Cursor, ChatGPT, DeepSeek), нейросети, Rive, Photoshop,
            промпт-инжиниринг.
          </p>
          <p>
            <strong>Продукт:</strong> постановка задачи, UX, сборка MVP, деплой на VPS, доведение до продакшена.
          </p>
          <p>
            <strong>База:</strong> HTML / CSS / JS, React/Node, Kotlin и другое — быстрое освоение новых инструментов.
          </p>
          <p>
            Я не классический вид вымирающих программистов — я AI-разработчик: собираю рабочие продукты с сильной
            AI-опорой и быстро учусь тому, чего не хватает задаче.
          </p>
        </>
      ),
    });
  };

  const openExpModal = () => {
    setModal({
      title: 'Опыт — Loomixx',
      body: (
        <>
          <p>
            <strong>Роль:</strong> {EXPERIENCE.role}
          </p>
          {EXPERIENCE.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </>
      ),
    });
  };

  const onExportPdf = useCallback(async () => {
    showToast('Готовлю PDF…');
    setPdfRequested(true);
    try {
      await downloadCvPdf();
      showToast('PDF скачан');
    } catch {
      showToast('Не удалось создать PDF');
    } finally {
      setPdfRequested(false);
    }
  }, [showToast]);

  const openProject = (id: (typeof PROJECTS)[number]['id']) => {
    const p = PROJECTS.find((x) => x.id === id);
    if (!p) return;
    setModal({
      title: p.modalTitle,
      body: (
        <>
          <p>{p.body}</p>
          {'stack' in p ? <StackBadges items={p.stack} /> : null}
          <p>
            <strong>Статус:</strong> {p.status}
          </p>
          {p.href ? (
            <p style={{ marginTop: 16 }}>
              <a className="btn-write" href={p.href} target="_blank" rel="noreferrer">
                Открыть <ArrowUpRight size={15} />
              </a>
            </p>
          ) : null}
        </>
      ),
    });
  };

  const handleActiveChange = useCallback((id: string) => setActive(id as SectionId), []);
  const handleNavigate = useCallback((id: string) => scrollTo(id as SectionId), [scrollTo]);

  return (
    <div className="app-shell">
      {pdfRequested ? <PdfResume /> : null}

      <BubbleNav
        items={NAV}
        activeId={active}
        mainRef={mainRef}
        onActiveChange={handleActiveChange}
        onNavigate={handleNavigate}
      />

      <div className="sheet-frame">
        <ThemeToggle />
        <div className="sheet">
        <div className="ribbon ribbon--hero" aria-hidden />
        <div className="ribbon ribbon--foot" aria-hidden />

        <aside className="sidebar" aria-label="Профиль и навигация">
          <div className="portrait">
            <img
              src="/assets/portrait.jpg"
              alt="Николай Кабенюк"
              width={640}
              height={609}
              decoding="async"
            />
          </div>
          <h1 className="sidebar-name">
            Николай
            <br />
            Кабенюк
          </h1>
          <p className="sidebar-role">AI-разработчик · основатель Loomixx</p>

          <nav className="nav-list" aria-label="Разделы резюме">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item${active === item.id ? ' is-active' : ''}`}
                onClick={(e) => {
                  (e.currentTarget as HTMLButtonElement).blur();
                  scrollTo(item.id);
                }}
              >
                <span className="nav-item-left">
                  <item.Icon size={16} />
                  <span>{item.label}</span>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </nav>

          <div className="sidebar-actions">
            <button
              type="button"
              className="btn-download"
              onClick={() => {
                void onExportPdf();
              }}
            >
              <Download size={16} />
              Скачать резюме (PDF)
            </button>
            <div className="social-row">
              <a className="social-btn social-btn--site" href={SITE} target="_blank" rel="noreferrer" aria-label="Мой сайт">
                <span className="slime-mark slime-mark--sm" aria-hidden>
                  l
                </span>
              </a>
              <a
                className="social-btn social-btn--telegram"
                href={TELEGRAM}
                target="_blank"
                rel="noreferrer"
                aria-label="Telegram"
              >
                <Send size={16} className="tg-plane" />
              </a>
              <a className="social-btn" href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub">
                <Github size={16} />
              </a>
            </div>
          </div>
        </aside>

        <main className="main-scroll" ref={mainRef} id="mainScroll">
          <section id="about" data-section="about">
            <div className="status-pill">
              <Lightbulb className="status-bulb" size={14} aria-hidden />
              <span>Открыт к новым возможностям</span>
            </div>
            <h2 className="hero-title">
              Собираю цифровые продукты
              <br />
              <HeroTypewriter />
            </h2>
            <p className="hero-summary">
              AI-разработчик с продуктовым мышлением: быстро учусь, адаптируюсь к новым обстоятельствам, осваиваю новые
              инструменты и довожу идеи до продакшна.
            </p>
            <p className="hero-summary">
              Убеждён, что в настоящее время AI — главный драйвер эволюции современных продуктов; именно искусственный
              интеллект сегодня задаёт вектор развития технологий, приближая индустрию к совершенству.
            </p>
            <div className="quote-stack" aria-label="Цитаты">
              <blockquote className="resume-quote">
                <p>
                  «Написание кода — это не цель инженера-программиста, это всего лишь одна из задач, которую может
                  автоматизировать ИИ. Поиск и решение проблем — вот незаменимая цель инженера».
                </p>
                <footer>
                  <span className="resume-quote-mark" aria-hidden />
                  <cite>
                    Дженсен Хуанг
                    <span className="resume-quote-role">CEO NVIDIA</span>
                  </cite>
                </footer>
              </blockquote>
              <blockquote className="resume-quote">
                <p>
                  «Мы придём к тому, что код в наших приложениях будут писать ИИ-инженеры вместо людей».
                </p>
                <footer>
                  <span className="resume-quote-mark" aria-hidden />
                  <cite>
                    Марк Цукерберг
                    <span className="resume-quote-role">CEO Meta</span>
                  </cite>
                </footer>
              </blockquote>
            </div>
          </section>

          <section className="section-block" id="skills" data-section="skills">
            <div className="section-header">
              <div className="section-title-wrap">
                <Star size={16} />
                <h3 className="section-title">Ключевые навыки</h3>
              </div>
              <button type="button" className="link-more" onClick={openSkillsModal}>
                Все навыки →
              </button>
            </div>
            <div className="skills-grid">
              {SKILLS.map((skill) => (
                <button
                  key={skill.name}
                  type="button"
                  className={`skill-tag${selectedSkill === skill.name ? ' is-selected' : ''}`}
                  onClick={() => {
                    setSelectedChip(null);
                    setSelectedSkill(skill.name);
                    showToast(skill.tip);
                  }}
                >
                  {skill.name}
                </button>
              ))}
            </div>
          </section>

          <section className="section-block" id="experience" data-section="experience">
            <div className="section-header">
              <div className="section-title-wrap">
                <Briefcase size={16} />
                <h3 className="section-title">Опыт</h3>
              </div>
              <button type="button" className="link-more" onClick={openExpModal}>
                Подробнее →
              </button>
            </div>
            <button type="button" className="exp-card" onClick={openExpModal}>
              <div className="exp-top">
                <div className="exp-company-wrap">
                  <div className="slime-mark slime-mark--exp" aria-hidden>
                    l
                  </div>
                  <div>
                    <h4 className="exp-company">Loomixx</h4>
                    <p className="exp-role">Основатель · AI-разработчик</p>
                  </div>
                </div>
                <span className="exp-date">2025 — н.в.</span>
              </div>
              <ul className="exp-bullets">
                <li>Запуск и сопровождение продуктов в продакшене</li>
                <li>Сборка интерфейсов и логики с AI-стеком</li>
                <li>Дизайн, визуал, деплой и общение с клиентами</li>
              </ul>
            </button>
          </section>

          <section className="section-block" id="projects" data-section="projects">
            <div className="section-header">
              <div className="section-title-wrap">
                <LayoutGrid size={16} />
                <h3 className="section-title">Проекты</h3>
              </div>
              <a className="link-more" href={`${SITE}/projects`} target="_blank" rel="noreferrer">
                На сайте →
              </a>
            </div>
            <div className="projects-grid">
              {PROJECTS.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  className="project-card"
                  onClick={() => openProject(project.id)}
                >
                  <div className="project-thumb" data-project={project.id}>
                    <img src={project.image} alt={project.title} loading="lazy" decoding="async" />
                  </div>
                  <div className="project-body">
                    <div className="project-head">
                      <h4 className="project-title">{project.title}</h4>
                      <span className="launch-btn" aria-hidden>
                        <ArrowUpRight size={14} />
                      </span>
                    </div>
                    <p className="project-desc">{project.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section id="contacts" data-section="contacts" className="section-block">
            <div className="section-header">
              <div className="section-title-wrap">
                <Mail size={16} />
                <h3 className="section-title">Контакты</h3>
              </div>
            </div>
            <div className="chips-row">
              <button
                type="button"
                className={`chip${selectedChip === 'city' ? ' is-selected' : ''}`}
                onClick={() => {
                  setSelectedSkill(null);
                  setSelectedChip('city');
                  showToast('Кемерово, Россия · UTC+7');
                }}
              >
                <MapPin size={15} />
                <span>Кемерово, Россия</span>
              </button>
              <a
                className={`chip${selectedChip === 'phone' ? ' is-selected' : ''}`}
                href={`tel:${PHONE_TEL}`}
                onClick={(e) => {
                  setSelectedSkill(null);
                  setSelectedChip('phone');
                  if (isMobileClient()) {
                    showToast(PHONE_DISPLAY);
                    return;
                  }
                  void onPhoneClick(e);
                }}
              >
                <Phone size={15} />
                <span>{PHONE_DISPLAY}</span>
              </a>
              <button
                type="button"
                className={`chip${selectedChip === 'email' ? ' is-selected' : ''}`}
                onClick={() => {
                  setSelectedSkill(null);
                  setSelectedChip('email');
                  void copyEmail();
                }}
              >
                <Mail size={15} />
                <span>{EMAIL}</span>
              </button>
              <a
                className={`chip${selectedChip === 'tg' ? ' is-selected' : ''}`}
                href={TELEGRAM}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  setSelectedSkill(null);
                  setSelectedChip('tg');
                  showToast('Открываю Telegram…');
                }}
              >
                <Send size={15} />
                <span>@alekseevich47</span>
              </a>
            </div>
            <div className="contact-card">
              <div className="contact-card-left">
                <Send size={20} />
                <div>
                  <h3 className="contact-card-title">Заинтересовали мои способности?</h3>
                  <p className="contact-card-sub">Буду ждать Вашего отклика</p>
                </div>
              </div>
              <a className="btn-write btn-write--pc" href={TELEGRAM} target="_blank" rel="noreferrer">
                Написать <ArrowRight size={15} />
              </a>
              <a className="btn-write btn-write--mobile" href={`tel:${PHONE_TEL}`}>
                Позвонить <Phone size={15} />
              </a>
            </div>
            <p className="footer-legal">
              © {new Date().getFullYear()} Николай Кабенюк ·{' '}
              <a href={SITE} target="_blank" rel="noreferrer">
                loomixx.ru
              </a>
            </p>
          </section>
        </main>
        </div>
      </div>

      {modal ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setModal(null)}>
          <div
            className="modal-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title" id="resume-modal-title">
                {modal.title}
              </h3>
              <button type="button" className="modal-close" aria-label="Закрыть" onClick={() => setModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">{modal.body}</div>
          </div>
        </div>
      ) : null}

      <div className={`toast${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
