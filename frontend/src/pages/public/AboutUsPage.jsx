import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Terminal, Code2, Compass, Award, Users } from 'lucide-react';
import ImageGallery from '../../components/public/ImageGallery';
import CircularTestimonials from '../../components/public/CircularTestimonials';
import styles from './AboutUsPage.module.css';

function ScrollRevealSection({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.02, rootMargin: '0px 0px 40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`${className} transition-all duration-1000 ease-out ${
        isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-10 scale-[0.98]'
      }`}
    >
      {children}
    </div>
  );
}

const EVENTS = [
  {
    id: 'code-404',
    isHero: true,
    title: 'Code 404',
    category: 'Flagship Tech Hunt',
    stat: 'Logic & Debugging',
    icon: Terminal,
    description:
      'Code 404 was an intense tech hunt & problem-solving challenge organized by Oyster Kode Club, testing logical reasoning, debugging precision, and rapid coding skills in an exhilarating timed format.',
    image: '/photos/Code_404.jpg',
  },
  {
    id: 'c-marathon',
    title: 'C Marathon',
    category: 'Bootcamp Series',
    stat: '160+ Participants',
    icon: Code2,
    description:
      "C Marathon is Oyster Kode Club's beginner-friendly C programming bootcamp for first-year students of RIT. With 160+ participants, it offered hands-on coding sessions to build a strong foundation in C programming and problem-solving.",
    image: '/photos/C_marathon_1.jpg',
  },
  {
    id: 'domainophile',
    title: 'Domainophile',
    category: 'Domain Exploration',
    stat: '140+ Participants',
    icon: Compass,
    description:
      "Domainophile is Oyster Kode Club's domain exploration event for RIT students, helping them explore various technical fields through expert guidance and interactive sessions. The event witnessed 140+ participants.",
    image: '/photos/domainophile.jpg',
  },
  {
    id: 'codechef-collab',
    title: 'CodeChef Collaboration',
    category: 'Competitive Programming',
    stat: 'Global Exposure',
    icon: Award,
    description:
      'CodeChef Collaboration: Oyster Kode Club proudly collaborated with CodeChef to organize coding events and promote competitive programming. This partnership provided students with industry-recognized exposure, challenging contests, and valuable learning opportunities.',
    image: '/photos/CodeChef_Collaboration.jpg',
  },
  {
    id: 'panel-discussion',
    title: 'Panel Discussion',
    category: 'Mentorship & Guidance',
    stat: 'Placed Senior Students',
    icon: Users,
    description:
      'Panel Discussion: An interactive discussion session with our placed senior students, sharing career roadmaps, interview preparation strategies, placement insights, and real-world software engineering guidance.',
    image: '/photos/Panel_Discussion.jpg',
  },
];

const HIGHLIGHT_ITEMS = [
  { id: 'h-1', src: '/photos/1.jpg', aspectRatio: 16 / 10, alt: 'Event Highlight 1' },
  { id: 'h-2', src: '/photos/2.jpg', aspectRatio: 16 / 10, alt: 'Event Highlight 2' },
  { id: 'h-3', src: '/photos/3.jpg', aspectRatio: 16 / 10, alt: 'Event Highlight 3' },
  { id: 'h-4', src: '/photos/4.jpg', aspectRatio: 16 / 10, alt: 'Event Highlight 4' },
  { id: 'h-5', src: '/photos/5.jpg', aspectRatio: 16 / 10, alt: 'Event Highlight 5' },
  { id: 'h-6', src: '/photos/6.png', aspectRatio: 16 / 10, alt: 'Event Highlight 6' },
];

const PLACED_STUDENTS = [
  { name: 'Shubham Ugalmogale', companyName: 'Cognizant', src: '/photos/Shubham_Ugalmogale.jpeg' },
  { name: 'Jaid Mulla', companyName: 'Bridgenext', src: '/photos/Javed_Mulla.jpeg' },
  { name: 'Aryan Sutar', companyName: 'Zensar', src: '/photos/Aryan_Sutar.jpeg' },
  { name: 'Vinayak Patil', companyName: 'Cognizant', src: '/photos/Vinayak_Patil.jpeg' },
  { name: 'Aryan Mali', companyName: 'Cognizant', src: '/photos/Aryan_Mali.jpeg' },
  { name: 'Pranav Desai', companyName: 'Xperate', src: '/photos/Pranav_Desai.jpeg' },
  { name: 'Harshal Kumbhar', companyName: 'Rsquaresoft', src: '/photos/Harshal.jpeg' },
  { name: 'Meet Bhandari', companyName: 'Rsquaresoft', src: '/photos/Meet_Bhandari.jpeg' },
  { name: 'Chaitanya Nikam', companyName: 'Rsquaresoft', src: '/photos/Chaitanya_Nikam.jpeg' },
  { name: 'Tanaya Shinde', companyName: 'Atlas Copco', src: '/photos/Tanaya_Shinde.jpeg' },
];

const REASONS = [
  {
    icon: '💻',
    title: 'Build Real Projects',
    description:
      'Work on production-grade apps and open-source tools that solve real problems — not just academic exercises.',
  },
  {
    icon: '🤝',
    title: 'Collaborate & Grow',
    description:
      'Pair-program with talented peers, get code reviews, and level up your skills through hands-on collaboration.',
  },
  {
    icon: '🏆',
    title: 'Win Hackathons',
    description:
      'We compete in national and international hackathons. Oyster members have consistently ranked on podiums.',
  },
  {
    icon: '🚀',
    title: 'Mentorship Network',
    description:
      'Get guidance from alumni who are now at top companies and startups — your network starts here.',
  },
];

export default function AboutUsPage() {
  return (
    <div className={styles.main}>
      <div className={styles.glowOverlay} aria-hidden="true" />

      <div className={styles.inner}>
        <Link to="/" className={styles.backLink} id="back-home">
          &larr; Back to home
        </Link>

        <header className={styles.header}>
          <div className={styles.logoRow}>
            <img src="/logo4.png" alt="Oyster Kode Club" className={styles.logo} />
            <span className={styles.clubLabel}>Oyster Kode Club</span>
          </div>
          <h1 className={styles.headline}>
            About <span className={styles.headlineGradient}>Oyster</span>
          </h1>
          <p className={styles.subtitle}>
            We are more than a coding club — we are a launchpad for the next generation of builders.
          </p>
        </header>

        <section className="flex flex-col gap-6" aria-label="Our Achievements and Major Events">
          <ScrollRevealSection>
            <div className={styles.sectionHeader}>
              <div className="inline-flex items-center text-xs font-extrabold uppercase tracking-wider text-amber-400">
                Club Milestones
              </div>
              <h2 className={styles.sectionTitle}>Major Events &amp; Achievements</h2>
              <p className={styles.sectionDesc}>
                Explore our flagship hackathons, programming bootcamps, domain workshops, and industry collaborations.
              </p>
            </div>
          </ScrollRevealSection>

          <div className={styles.bentoGrid}>
            {EVENTS.map((evt, idx) => {
              const Icon = evt.icon;
              return (
                <ScrollRevealSection
                  key={evt.id}
                  delay={idx * 120}
                  className={evt.isHero ? styles.bentoHeroCard : ''}
                >
                  <div className={styles.eventBentoCard}>
                    <div className={styles.imageBanner}>
                      <img
                        src={evt.image}
                        alt={evt.title}
                        className={styles.eventImage}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = `https://placehold.co/1200x800/18181b/ffffff?text=${encodeURIComponent(
                            evt.title
                          )}`;
                        }}
                      />
                    </div>

                    <div className={styles.cardContent}>
                      <div className={styles.cardTitleRow}>
                        <span className={styles.cardIcon} aria-hidden="true">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className={styles.cardTitle}>{evt.title}</h3>
                      </div>
                      <p className={styles.cardDesc}>{evt.description}</p>
                    </div>
                  </div>
                </ScrollRevealSection>
              );
            })}
          </div>
        </section>

        <ScrollRevealSection delay={150}>
          <section className="flex flex-col gap-4" aria-label="Event Highlights Photo Gallery">
            <div className={styles.sectionHeader}>
              <div className="inline-flex items-center text-xs font-extrabold uppercase tracking-wider text-rose-400">
                Photo Showcase
              </div>
              <h2 className={styles.sectionTitle}>Event Highlights</h2>
              <p className={styles.sectionDesc}>
                Past event photos and tech session highlights.
              </p>
            </div>

            <div className={styles.marqueeBox}>
              <ImageGallery items={HIGHLIGHT_ITEMS} />
            </div>
          </section>
        </ScrollRevealSection>

        <ScrollRevealSection delay={150}>
          <section className="flex flex-col gap-4" aria-label="Proud Placements Showcase">
            <div className={styles.sectionHeader}>
              <div className="inline-flex items-center text-xs font-extrabold uppercase tracking-wider text-amber-400">
                Success Stories
              </div>
              <h2 className={styles.sectionTitle}>Proud Placements</h2>
              <p className={styles.sectionDesc}>
                Celebrating our talented Oyster Kode Club members placed in leading tech companies and global engineering teams.
              </p>
            </div>

            <div className="bg-zinc-900/50 border border-white/10 rounded-3xl p-4 md:p-8 backdrop-blur-xl shadow-2xl overflow-hidden">
              <CircularTestimonials
                testimonials={PLACED_STUDENTS}
                autoplay={true}
                colors={{
                  name: '#ffffff',
                  company: '#f5a623',
                  arrowBackground: '#18181b',
                  arrowForeground: '#ffffff',
                  arrowHoverBackground: '#f5a623',
                }}
              />
            </div>
          </section>
        </ScrollRevealSection>

        <ScrollRevealSection delay={150}>
          <section className="flex flex-col gap-4" aria-label="What Oyster Kode Club does">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>What We Do</h2>
            </div>
            <div className={styles.reasonsGrid}>
              {REASONS.map((r) => (
                <div key={r.title} className={styles.reasonCard}>
                  <span className={styles.reasonIcon} aria-hidden="true">
                    {r.icon}
                  </span>
                  <h3 className={styles.reasonTitle}>{r.title}</h3>
                  <p className={styles.reasonDesc}>{r.description}</p>
                </div>
              ))}
            </div>
          </section>
        </ScrollRevealSection>

        <div className={styles.adminFooter}>
          <Link to="/admin/login" className={styles.adminBtn}>
            Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
