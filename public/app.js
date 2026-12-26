    (function () {
      const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // ---------------------------------------------------------
      // 1. Preloader Intro (~1.45s -> smooth slide up reveal)
      // ---------------------------------------------------------
      const preloader = document.getElementById('preloader');
      function revealPage() {
        document.body.classList.add('is-ready');
        if (!preloader) return;
        preloader.classList.add('is-leaving');
        setTimeout(() => {
          preloader.classList.add('is-done');
        }, 900);
      }

      if (prefersReducedMotion) {
        revealPage();
      } else {
        setTimeout(revealPage, 1450);
      }

      // ---------------------------------------------------------
      // 2. Floating Pill Nav Overlay Menu
      // ---------------------------------------------------------
      const navToggle = document.getElementById('nav-toggle');
      const navOverlay = document.getElementById('nav-overlay');

      function setMenuOpen(open) {
        if (!navToggle || !navOverlay) return;
        navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        navOverlay.setAttribute('aria-hidden', open ? 'false' : 'true');
        navOverlay.classList.toggle('is-open', open);
        document.body.style.overflow = open ? 'hidden' : '';
      }

      if (navToggle && navOverlay) {
        navToggle.addEventListener('click', () => {
          const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
          setMenuOpen(!isOpen);
        });
        navOverlay.addEventListener('click', (e) => {
          if (e.target === navOverlay) setMenuOpen(false);
        });
        navOverlay.querySelectorAll('a').forEach((link) => {
          link.addEventListener('click', () => setMenuOpen(false));
        });
      }

      // ---------------------------------------------------------
      // 3. Live IST Clock inside About Studio Card
      // ---------------------------------------------------------
      const clockEl = document.getElementById('live-ist-clock');
      function tickClock() {
        if (!clockEl) return;
        try {
          const str = new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }).format(new Date());
          clockEl.textContent = str + ' IST';
        } catch {
          clockEl.textContent = 'IST';
        }
      }
      tickClock();
      setInterval(tickClock, 15000);

      // ---------------------------------------------------------
      // 4. Scroll-Driven Unstack: Hero Fan -> 3-Column Grid (Zero Layout Thrash)
      // ---------------------------------------------------------
      const stageEl = document.getElementById('hero-projects-stage');
      const fanAnchor = document.getElementById('hero-fan-anchor');
      const gridCards = Array.from(document.querySelectorAll('#projects-grid .project-flight-card'));
      const cardMetas = gridCards.map((c) => c.querySelector('.project-card-meta'));
      const cardStackedState = gridCards.map(() => null);
      const cardZState = gridCards.map(() => null);
      const cardMetaVisible = gridCards.map(() => null);
      const fanAngles = [-9, 4, -2];
      const fanZ = [10, 20, 30];
      let cachedDeltas = [];
      let scrollStart = 0;
      let scrollEnd = 540;

      // Cached layout geometry so scroll/rAF frames perform ZERO DOM layout reads
      const mainNav = document.getElementById('main-nav');
      const homeSection = document.getElementById('home');
      const inlineNavLinks = Array.from(document.querySelectorAll('.nav-inline-link[data-nav-section]'));
      const trackedSections = inlineNavLinks
        .map((link) => document.getElementById(link.getAttribute('data-nav-section')))
        .filter(Boolean);

      const sideRail = document.getElementById('side-scroll-rail');
      const sideRailFill = document.getElementById('side-rail-fill');
      const sideRailPct = document.getElementById('side-rail-pct');
      const railLinks = Array.from(document.querySelectorAll('.rail-link[data-rail-section]'));
      const railSections = railLinks
        .map((link) => document.getElementById(link.getAttribute('data-rail-section')))
        .filter(Boolean);

      const timelineEl = document.getElementById('journey-timeline');
      const timelineFill = document.getElementById('journey-line-fill');
      const quoteEl = document.getElementById('scroll-reveal-quote');
      let quoteWords = [];
      let quoteWordAlpha = [];
      if (quoteEl) {
        const text = (quoteEl.getAttribute('data-quote') || quoteEl.textContent || '').trim();
        quoteEl.textContent = '';
        quoteWords = text.split(/\s+/).map((word, idx, arr) => {
          const span = document.createElement('span');
          span.className = 'reveal-word';
          span.textContent = idx < arr.length - 1 ? word + ' ' : word;
          quoteEl.appendChild(span);
          return span;
        });
        quoteWordAlpha = quoteWords.map(() => -1);
      }

      let layoutCache = {
        heroBottom: 680,
        maxScroll: 1,
        vh: window.innerHeight,
        trackedTops: [],
        railTops: [],
        timelineTop: 0,
        timelineHeight: 1,
        quoteTop: 0,
        quoteHeight: 1,
      };

      function refreshLayoutCache() {
        const sy = window.scrollY;
        layoutCache.vh = window.innerHeight;
        layoutCache.heroBottom = homeSection ? homeSection.offsetHeight - 68 : 680;
        layoutCache.maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        layoutCache.trackedTops = trackedSections.map((sec) => sec.offsetTop);
        layoutCache.railTops = railSections.map((sec) => sec.offsetTop);
        if (timelineEl) {
          const r = timelineEl.getBoundingClientRect();
          layoutCache.timelineTop = r.top + sy;
          layoutCache.timelineHeight = Math.max(1, r.height);
        }
        if (quoteEl) {
          const r = quoteEl.getBoundingClientRect();
          layoutCache.quoteTop = r.top + sy;
          layoutCache.quoteHeight = Math.max(1, r.height);
        }
      }

      function measureFlightGeometry() {
        refreshLayoutCache();

        if (!fanAnchor || window.innerWidth < 1024 || prefersReducedMotion) {
          gridCards.forEach((card, i) => {
            card.style.transform = '';
            card.style.zIndex = '';
            card.classList.remove('is-stacked');
            cardStackedState[i] = false;
            cardZState[i] = '';
            const meta = cardMetas[i];
            if (meta) {
              meta.style.opacity = '';
              meta.style.transform = '';
              meta.style.pointerEvents = '';
            }
          });
          cachedDeltas = [];
          return;
        }

        // Temporarily clear transforms only during resize/load measurement
        gridCards.forEach((card) => {
          card.style.transform = 'none';
          card.style.zIndex = '';
          cardZState[gridCards.indexOf(card)] = '';
        });

        const slots = fanAnchor.querySelectorAll('[data-fan-slot]');
        cachedDeltas = gridCards.map((card, i) => {
          const media = card.querySelector('.project-flight-media');
          const slot = slots[i];
          if (!media || !slot) return { dx: 0, dy: 0, sx: 1, rot: 0, z: 10 };
          const targetRect = media.getBoundingClientRect();
          const fanRect = slot.getBoundingClientRect();
          return {
            dx: fanRect.left + fanRect.width / 2 - (targetRect.left + targetRect.width / 2),
            dy: fanRect.top + fanRect.height / 2 - (targetRect.top + targetRect.height / 2),
            sx: fanRect.width / Math.max(1, targetRect.width),
            rot: fanAngles[i] || 0,
            z: fanZ[i] || 10,
          };
        });

        const projectsSection = document.getElementById('projects');
        if (projectsSection) {
          const rect = projectsSection.getBoundingClientRect();
          const pageTop = rect.top + window.scrollY;
          scrollStart = 0;
          // Generous, unhurried scroll travel so cards glide steadily without dropping too fast
          scrollEnd = Math.max(580, pageTop - window.innerHeight * 0.10);
        }
      }

      // Balanced gentle ease: responds immediately at pixel 1, steady calm speed, soft cushioned landing
      function easeCrispOut(x) {
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        const smoothstep = x * x * (3 - 2 * x);
        return 0.35 * x + 0.65 * smoothstep;
      }

      let lastExpanded = null;
      let lastOverDark = null;
      let lastActiveNav = null;
      let lastRailActive = null;
      let lastPct = -1;

      function updateChromeOnScroll(y) {
        // Navbar expand + dark/light glass switch (only touch DOM when state changes)
        if (mainNav) {
          const expanded = y > 120;
          if (expanded !== lastExpanded) {
            lastExpanded = expanded;
            mainNav.classList.toggle('is-expanded', expanded);
          }
          const overDark = y >= layoutCache.heroBottom;
          if (overDark !== lastOverDark) {
            lastOverDark = overDark;
            mainNav.classList.toggle('is-over-dark', overDark);
            if (sideRail) sideRail.classList.toggle('is-over-dark', overDark);
          }

          let activeId = '';
          const marker = y + layoutCache.vh * 0.28;
          for (let i = 0; i < layoutCache.trackedTops.length; i++) {
            if (layoutCache.trackedTops[i] <= marker) activeId = trackedSections[i].id;
          }
          if (activeId !== lastActiveNav) {
            lastActiveNav = activeId;
            inlineNavLinks.forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('data-nav-section') === activeId);
            });
          }
        }

        // Right-side floating scroll rail (GPU scaleY, zero layout reads)
        if (sideRail) {
          const ratio = Math.min(1, Math.max(0, y / layoutCache.maxScroll));
          if (sideRailFill) sideRailFill.style.transform = `scaleY(${ratio.toFixed(4)})`;
          const pct = Math.round(ratio * 100);
          if (pct !== lastPct) {
            lastPct = pct;
            if (sideRailPct) sideRailPct.textContent = pct + '%';
          }

          let railActive = 'home';
          const railMarker = y + layoutCache.vh * 0.35;
          for (let i = 0; i < layoutCache.railTops.length; i++) {
            if (layoutCache.railTops[i] <= railMarker) railActive = railSections[i].id;
          }
          if (railActive !== lastRailActive) {
            lastRailActive = railActive;
            railLinks.forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('data-rail-section') === railActive);
            });
          }
        }

        // Journey Vertical Timeline Progress Fill (GPU scaleY)
        if (timelineEl && timelineFill && !prefersReducedMotion) {
          const topRelative = layoutCache.timelineTop - y;
          const tProgress = Math.min(1, Math.max(0.14, (layoutCache.vh * 0.68 - topRelative) / layoutCache.timelineHeight));
          timelineFill.style.transform = `scaleY(${tProgress.toFixed(4)})`;
        }

        // Quote Word-by-Word Reveal (only update words whose rounded alpha changed)
        if (quoteEl && quoteWords.length > 0 && !prefersReducedMotion) {
          const topRelative = layoutCache.quoteTop - y;
          if (topRelative < layoutCache.vh + 120 && topRelative + layoutCache.quoteHeight > -120) {
            const progress = Math.min(1, Math.max(0, (layoutCache.vh * 0.84 - topRelative) / (layoutCache.vh * 0.56 + layoutCache.quoteHeight * 0.35)));
            const scaled = progress * quoteWords.length;
            const activeCount = Math.round(scaled);
            for (let i = 0; i < quoteWords.length; i++) {
              const alpha = i <= activeCount
                ? Math.round((0.20 + 0.80 * Math.min(1, Math.max(0, scaled - i))) * 50) / 50
                : 0.18;
              if (alpha !== quoteWordAlpha[i]) {
                quoteWordAlpha[i] = alpha;
                quoteWords[i].style.color = alpha === 0.18
                  ? 'rgba(226, 232, 240, 0.18)'
                  : `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
              }
            }
          }
        }
      }

      // Direct 1:1 scroll-synced GPU card flight (ZERO damping lag!)
      const cardFlyingState = gridCards.map(() => null);
      let scrollRafId = null;

      function applyCardFlight(rawProgress) {
        if (cachedDeltas.length !== gridCards.length || window.innerWidth < 1024 || prefersReducedMotion) return;
        const p = easeCrispOut(rawProgress);
        const inv = 1 - p;
        const isFlying = rawProgress > 0.001 && rawProgress < 0.999;
        const stacked = rawProgress < 0.28;
        const metaP = p <= 0.55 ? 0 : Math.min(1, (p - 0.55) / 0.40);
        const metaInteractive = metaP > 0.5;

        for (let i = 0; i < gridCards.length; i++) {
          const card = gridCards[i];
          const d = cachedDeltas[i];
          if (rawProgress >= 0.999) {
            card.style.transform = 'translate3d(0,0,0)';
          } else {
            const tx = d.dx * inv;
            const ty = d.dy * inv;
            const scale = d.sx + (1 - d.sx) * p;
            const rot = d.rot * inv;
            card.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
          }

          if (isFlying !== cardFlyingState[i]) {
            cardFlyingState[i] = isFlying;
            card.classList.toggle('is-flying', isFlying);
          }

          const nextZ = rawProgress < 0.97 ? String(d.z) : '';
          if (nextZ !== cardZState[i]) {
            cardZState[i] = nextZ;
            card.style.zIndex = nextZ;
          }
          if (stacked !== cardStackedState[i]) {
            cardStackedState[i] = stacked;
            card.classList.toggle('is-stacked', stacked);
          }

          const meta = cardMetas[i];
          if (meta) {
            meta.style.opacity = metaP.toFixed(3);
            meta.style.transform = `translate3d(0,${((1 - metaP) * 14).toFixed(1)}px,0)`;
            if (metaInteractive !== cardMetaVisible[i]) {
              cardMetaVisible[i] = metaInteractive;
              meta.style.pointerEvents = metaInteractive ? 'auto' : 'none';
            }
          }
        }
      }

      function handleScrollFrame() {
        scrollRafId = null;
        const y = window.scrollY;
        updateChromeOnScroll(y);
        if (cachedDeltas.length === gridCards.length && window.innerWidth >= 1024 && !prefersReducedMotion) {
          const rawP = Math.min(1, Math.max(0, (y - scrollStart) / Math.max(1, scrollEnd - scrollStart)));
          applyCardFlight(rawP);
        }
      }

      function updateScrollAnimations() {
        const y = window.scrollY;
        updateChromeOnScroll(y);
        const rawP = Math.min(1, Math.max(0, (y - scrollStart) / Math.max(1, scrollEnd - scrollStart)));
        applyCardFlight(rawP);
      }

      function onScroll() {
        if (scrollRafId === null) {
          scrollRafId = requestAnimationFrame(handleScrollFrame);
        }
      }

      window.addEventListener('scroll', onScroll, { passive: true });
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          measureFlightGeometry();
          updateScrollAnimations();
        }, 120);
      });

      // Measure cleanly after fonts & initial paint settle
      measureFlightGeometry();
      updateScrollAnimations();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          measureFlightGeometry();
          updateScrollAnimations();
        });
      }
      window.addEventListener('load', () => {
        measureFlightGeometry();
        updateScrollAnimations();
      });

      // Clicking a fanned desktop card scrolls smoothly to the Projects Grid
      gridCards.forEach((card, idx) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-open-project]')) return;
          if (card.classList.contains('is-stacked')) {
            e.preventDefault();
            const projSec = document.getElementById('projects');
            if (projSec) projSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            openProjectModal(idx);
          }
        });
      });

      // ---------------------------------------------------------
      // 6. Scroll Reveal (fade-up) via IntersectionObserver
      // ---------------------------------------------------------
      const fadeEls = document.querySelectorAll('.fade-up');
      if ('IntersectionObserver' in window && !prefersReducedMotion) {
        const io = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                io.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
        );
        fadeEls.forEach((el) => io.observe(el));
      } else {
        fadeEls.forEach((el) => el.classList.add('is-visible'));
      }

      // ---------------------------------------------------------
      // 7. Project Detail Modal
      // ---------------------------------------------------------
      const projectsData = [
        {
          title: 'aryanWeb Portfolio',
          tag: 'Full-Stack',
          img: '/assets/project-portfolio.webp',
          desc: 'My personal full-stack portfolio built on Node.js (Express 5), Supabase Postgres, and Vercel serverless functions. Includes a persistent contact inbox with anti-spam rate limiting, email notifications via Resend, SEO/Open Graph/JSON-LD metadata, and a protected Admin Portal.',
          stack: ['Express 5', 'Supabase', 'Vercel', 'Tailwind CSS', 'Resend'],
          repo: 'https://github.com/AryanS1308/aryanWeb',
        },
        {
          title: 'Adaptive Light-Intensity Control & Switching System',
          tag: 'Core Engineering',
          img: '/assets/project-ldr.svg',
          desc: 'Designed a dual-mode light-sensing circuit using an LDR, Op-Amp in comparator mode, and a potentiometer-based voltage divider. Implemented complementary output logic to automate LED transitions based on ambient lux level thresholds.',
          stack: ['LDR Sensor', 'Op-Amp', 'Comparator', 'Voltage Divider', 'Analog Circuits'],
          repo: '',
        },
        {
          title: 'AI Workflow Lab',
          tag: 'AI / Automation',
          img: '/assets/project-ai.webp',
          desc: 'A structured hands-on AI engineering track moving systematically from Python fundamentals and dictionary-based prompt templates to LLM API integrations, grounded retrieval-augmented generation (RAG), evaluations, and tool-using automation agents.',
          stack: ['Python', 'LLM APIs', 'RAG', 'Agents', 'Automation'],
          repo: 'https://github.com/AryanS1308',
        },
      ];

      const projModal = document.getElementById('project-modal');
      const projModalClose = document.getElementById('proj-modal-close');
      const projModalDone = document.getElementById('proj-modal-done');
      const projModalImg = document.getElementById('proj-modal-img');
      const projModalTag = document.getElementById('proj-modal-tag');
      const projModalTitle = document.getElementById('proj-modal-title');
      const projModalDesc = document.getElementById('proj-modal-desc');
      const projModalStack = document.getElementById('proj-modal-stack');
      const projModalRepo = document.getElementById('proj-modal-repo');

      function openProjectModal(index) {
        const p = projectsData[index];
        if (!p || !projModal) return;
        projModalImg.src = p.img;
        projModalImg.alt = p.title + ' preview';
        projModalTag.textContent = p.tag;
        projModalTitle.textContent = p.title;
        projModalDesc.textContent = p.desc;
        if (p.repo) {
          projModalRepo.href = p.repo;
          projModalRepo.classList.remove('hidden');
        } else {
          projModalRepo.removeAttribute('href');
          projModalRepo.classList.add('hidden');
        }
        projModalStack.innerHTML = '';
        p.stack.forEach((item) => {
          const badge = document.createElement('span');
          badge.className = 'px-3 py-1 rounded-full bg-surface text-ink text-[11px] font-semibold';
          badge.textContent = item;
          projModalStack.appendChild(badge);
        });
        projModal.classList.remove('hidden');
        projModal.classList.add('flex');
        document.body.style.overflow = 'hidden';
      }

      function closeProjectModal() {
        if (!projModal) return;
        projModal.classList.add('hidden');
        projModal.classList.remove('flex');
        if (!navOverlay || !navOverlay.classList.contains('is-open')) {
          document.body.style.overflow = '';
        }
      }

      document.querySelectorAll('[data-open-project]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openProjectModal(Number(btn.getAttribute('data-open-project')));
        });
      });

      if (projModalClose) projModalClose.addEventListener('click', closeProjectModal);
      if (projModalDone) projModalDone.addEventListener('click', closeProjectModal);
      if (projModal) {
        projModal.addEventListener('click', (e) => {
          if (e.target === projModal) closeProjectModal();
        });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          setMenuOpen(false);
          closeProjectModal();
        }
      });

      // ---------------------------------------------------------
      // 8. FAQ Category Tabs + Smooth Accordion
      // ---------------------------------------------------------
      const faqTabs = document.querySelectorAll('.faq-tab');
      const faqItems = document.querySelectorAll('.faq-item');

      faqItems.forEach((item) => {
        const trigger = item.querySelector('.faq-trigger');
        if (!trigger) return;
        trigger.addEventListener('click', () => {
          const isOpen = item.getAttribute('data-open') === 'true';
          // Close siblings for crisp editorial feel
          faqItems.forEach((other) => {
            other.setAttribute('data-open', 'false');
            const otherBtn = other.querySelector('.faq-trigger');
            if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          });
          if (!isOpen) {
            item.setAttribute('data-open', 'true');
            trigger.setAttribute('aria-expanded', 'true');
          }
        });
      });

      faqTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          const selected = tab.getAttribute('data-faq-tab');
          faqTabs.forEach((t) => {
            const active = t === tab;
            t.setAttribute('aria-selected', active ? 'true' : 'false');
            t.classList.toggle('bg-ink', active);
            t.classList.toggle('text-white', active);
            t.classList.toggle('shadow-sm', active);
            t.classList.toggle('bg-surface', !active);
            t.classList.toggle('text-ink/75', !active);
            t.classList.toggle('hover:text-ink', !active);
            t.classList.toggle('hover:bg-[#DCE7F3]', !active);
          });

          let firstVisible = null;
          faqItems.forEach((item) => {
            const cat = item.getAttribute('data-category');
            const show = selected === 'All' || cat === selected;
            item.style.display = show ? '' : 'none';
            if (show && !firstVisible) firstVisible = item;
            item.setAttribute('data-open', 'false');
            const btn = item.querySelector('.faq-trigger');
            if (btn) btn.setAttribute('aria-expanded', 'false');
          });
          if (firstVisible) {
            firstVisible.setAttribute('data-open', 'true');
            const btn = firstVisible.querySelector('.faq-trigger');
            if (btn) btn.setAttribute('aria-expanded', 'true');
          }
        });
      });

      // ---------------------------------------------------------
      // 9. Toast + Clipboard Copy Email
      // ---------------------------------------------------------
      const toastEl = document.getElementById('toast');
      let toastTimer = null;
      function showToast(message) {
        if (!toastEl) return;
        toastEl.textContent = message;
        toastEl.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
        }, 2800);
      }

      document.querySelectorAll('#copy-email-inline, [data-copy-email]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const email = 'aryan20060813@gmail.com';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(
              () => showToast('Copied ' + email),
              () => showToast(email)
            );
          } else {
            showToast(email);
          }
        });
      });

      // ---------------------------------------------------------
      // 10. Contact Form -> EXISTING POST /api/messages Endpoint
      // ---------------------------------------------------------
      const contactForm = document.getElementById('contact-form');
      const contactError = document.getElementById('contact-error');
      const contactSuccess = document.getElementById('contact-success');
      const contactRefCode = document.getElementById('contact-ref-code');
      const contactSubmitBtn = document.getElementById('contact-submit-btn');
      const contactResetBtn = document.getElementById('contact-reset-btn');
      const contactMailtoBtn = document.getElementById('contact-mailto-fallback');
      let lastDraft = null;

      function showError(msg) {
        if (!contactError) return;
        contactError.textContent = msg;
        contactError.classList.remove('hidden');
      }

      function clearError() {
        if (!contactError) return;
        contactError.textContent = '';
        contactError.classList.add('hidden');
      }

      if (contactResetBtn && contactForm && contactSuccess) {
        contactResetBtn.addEventListener('click', () => {
          contactForm.reset();
          clearError();
          contactSuccess.classList.add('hidden');
          contactForm.classList.remove('hidden');
        });
      }

      if (contactMailtoBtn) {
        contactMailtoBtn.addEventListener('click', () => {
          if (!lastDraft) return;
          const subject = encodeURIComponent(lastDraft.topic + ' — from ' + lastDraft.name);
          const body = encodeURIComponent(
            lastDraft.message +
            '\n\n— ' +
            lastDraft.name +
            (lastDraft.email ? ' (' + lastDraft.email + ')' : '')
          );
          window.open('mailto:aryan20060813@gmail.com?subject=' + subject + '&body=' + body, '_blank');
        });
      }

      if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          clearError();

          const payload = {
            name: document.getElementById('sender-name').value.trim(),
            email: document.getElementById('sender-email').value.trim(),
            topic: document.getElementById('sender-topic').value,
            message: document.getElementById('sender-msg').value.trim(),
            website: document.getElementById('sender-website').value,
          };
          lastDraft = payload;

          if (payload.name.length < 2) {
            return showError('Please enter your name (at least 2 characters).');
          }
          if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
            return showError('Please enter a valid email address.');
          }
          if (payload.message.length < 5) {
            return showError('Please write a short message (at least 5 characters).');
          }

          if (contactSubmitBtn) {
            contactSubmitBtn.disabled = true;
            contactSubmitBtn.innerHTML = '<span>Sending...</span>';
          }

          try {
            const resp = await fetch('/api/messages', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
              throw new Error(data.error || 'Could not send your message. Please try again.');
            }
            if (contactRefCode) contactRefCode.textContent = data.refCode || 'MSG-RECEIVED';
            contactForm.classList.add('hidden');
            if (contactSuccess) contactSuccess.classList.remove('hidden');
            showToast('Message sent! Ref: ' + (data.refCode || 'Received'));
          } catch (err) {
            showError(err.message || 'Network error while sending message. Please try again or email directly.');
          } finally {
            if (contactSubmitBtn) {
              contactSubmitBtn.disabled = false;
              contactSubmitBtn.innerHTML = '<span>Send Message</span>';
            }
          }
        });
      }

      // ---------------------------------------------------------
      // 11. Subtle Live Page View Counter Ping (Preserved Backend)
      // ---------------------------------------------------------
      fetch('/api/views', { method: 'POST' }).catch(() => {});
    })();
