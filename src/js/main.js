document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initMobileNav();
  initFAQ();
  initScrollAnimations();
  initBackToTop();
  initForms();
});

function initHeader() {
  const header = document.querySelector('.header');
  if (!header) return;
  let ticking = false;
  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        header.classList.toggle('header--scrolled', window.scrollY > 50);
        ticking = false;
      });
      ticking = true;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initMobileNav() {
  const toggle = document.querySelector('.nav__toggle');
  const nav = document.querySelector('.nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => {
    toggle.classList.toggle('nav__toggle--active');
    nav.classList.toggle('nav--open');
    document.body.style.overflow = nav.classList.contains('nav--open') ? 'hidden' : '';
  });
  nav.querySelectorAll('a:not(.nav__dropdown-link)').forEach(link => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        toggle.classList.remove('nav__toggle--active');
        nav.classList.remove('nav--open');
        document.body.style.overflow = '';
      }
    });
  });
}

function initFAQ() {
  document.querySelectorAll('.faq-item__question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const answer = item.querySelector('.faq-item__answer');
      const isActive = item.classList.contains('faq-item--active');

      document.querySelectorAll('.faq-item--active').forEach(el => {
        const elAnswer = el.querySelector('.faq-item__answer');
        if (elAnswer) elAnswer.style.maxHeight = '';
        el.classList.remove('faq-item--active');
      });

      if (!isActive) {
        item.classList.add('faq-item--active');
        if (answer) {
          requestAnimationFrame(() => {
            answer.style.maxHeight = answer.scrollHeight + 'px';
          });
        }
      }
    });
  });
}

function initScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        el.classList.add('visible');

        // Stagger children (cards, features, pricing items)
        const children = el.querySelectorAll(
          '.feature-card, .detail-feature, .add-feature-card, .why-card, .pricing-card, .faq-item'
        );
        if (children.length > 0) {
          children.forEach((child, i) => {
            child.style.opacity = '0';
            child.style.transform = 'translateY(20px)';
            child.style.transition = 'none';
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                child.style.transition = `opacity 0.5s cubic-bezier(0.4,0,0.2,1) ${i * 0.08}s, transform 0.5s cubic-bezier(0.4,0,0.2,1) ${i * 0.08}s`;
                child.style.opacity = '1';
                child.style.transform = 'translateY(0)';
              });
            });
          });
        }

        observer.unobserve(el);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
}

function initBackToTop() {
  const btn = document.querySelector('.back-to-top');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.classList.toggle('back-to-top--visible', window.scrollY > 500);
  }, { passive: true });
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function initForms() {
  document.querySelectorAll('form[data-form]').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let valid = true;
      form.querySelectorAll('[required]').forEach(field => {
        if (!field.value.trim()) {
          valid = false;
          field.style.borderColor = '#ff5b5b';
          field.addEventListener('input', () => { field.style.borderColor = ''; }, { once: true });
        }
      });
      const emailField = form.querySelector('input[type="email"]');
      if (emailField && emailField.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailField.value)) {
        valid = false;
        emailField.style.borderColor = '#ff5b5b';
      }
      if (!valid) { showToast('Por favor completa todos los campos requeridos.', 'error'); return; }
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';
      setTimeout(() => {
        showToast('Mensaje enviado correctamente. Nos pondremos en contacto pronto.', 'success');
        form.reset();
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }, 1500);
    });

    // Focus state for form groups
    form.querySelectorAll('.form-control').forEach(input => {
      input.addEventListener('focus', () => {
        const group = input.closest('.form-group');
        if (group) group.classList.add('form-group--focused');
      });
      input.addEventListener('blur', () => {
        const group = input.closest('.form-group');
        if (group) group.classList.remove('form-group--focused');
      });
    });
  });
}

function showToast(message, type) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast toast--' + type;
  toast.innerHTML = '<span>' + (type === 'success' ? '\u2713' : '\u2717') + '</span><span>' + message + '</span>';
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast--visible'));
  setTimeout(() => {
    toast.classList.remove('toast--visible');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function(e) {
    const id = this.getAttribute('href');
    if (id === '#') return;
    const el = document.querySelector(id);
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
});
