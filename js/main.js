document.addEventListener('DOMContentLoaded', () => {

    // 1. Cursor & Interactions
    const cursorDot = document.querySelector('.cursor-dot');
    const cursorOutline = document.querySelector('.cursor-outline');
    const interactiveElements = document.querySelectorAll('a, button, .text-hover, .service-item, .metric, .diff-item');

    window.addEventListener('mousemove', (e) => {
        const posX = e.clientX;
        const posY = e.clientY;

        cursorDot.style.left = `${posX}px`;
        cursorDot.style.top = `${posY}px`;

        cursorOutline.animate({
            left: `${posX}px`,
            top: `${posY}px`
        }, { duration: 500, fill: 'forwards' });
    });

    interactiveElements.forEach(el => {
        el.addEventListener('mouseenter', () => {
            document.body.classList.add('cursor-hover');
        });
        el.addEventListener('mouseleave', () => {
            document.body.classList.remove('cursor-hover');
        });
    });

    // 2. Scroll Animations (Fade-up)
    const fadeElements = document.querySelectorAll('.fade-up');

    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const appearOnScroll = new IntersectionObserver(function (entries, observer) {
        entries.forEach(entry => {
            if (!entry.isIntersecting) {
                return;
            } else {
                entry.target.classList.add('visible');
                // Number Counter Trigger
                if (entry.target.classList.contains('metric')) {
                    const numberEl = entry.target.querySelector('.number[data-target]');
                    if (numberEl && !numberEl.classList.contains('counted')) {
                        animateValue(numberEl, numberEl.getAttribute('data-target'), 2000);
                        numberEl.classList.add('counted');
                    }
                }
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    fadeElements.forEach(el => {
        appearOnScroll.observe(el);
    });

    // 3. Metrics Number Counter
    function animateValue(obj, targetStr, duration) {
        let isFloat = targetStr.includes('.');
        let startTimestamp = null;
        let targetValue = parseFloat(targetStr.replace('+', '').replace('%', ''));
        let prefix = targetStr.includes('+') ? '+' : '';
        let suffix = targetStr.includes('%') ? '%' : '';

        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            let currentVal = progress * targetValue;

            if (isFloat) {
                obj.innerHTML = prefix + currentVal.toFixed(1) + suffix;
            } else {
                obj.innerHTML = prefix + Math.floor(currentVal) + suffix;
            }

            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                obj.innerHTML = targetStr;
            }
        };
        window.requestAnimationFrame(step);
    }

    // 4. Parallax
    const parallaxElements = document.querySelectorAll('.parallax');

    window.addEventListener('scroll', () => {
        let scrollY = window.pageYOffset;

        parallaxElements.forEach(el => {
            let speed = parseFloat(el.getAttribute('data-speed')) || 0;
            el.style.transform = `translateY(${scrollY * speed}px)`;
        });
    });

    // 5. Magnetic CTA Button
    const magneticBtns = document.querySelectorAll('.magnetic-btn');

    magneticBtns.forEach(btn => {
        btn.addEventListener('mousemove', (e) => {
            const rect = btn.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;

            btn.style.transform = `translate(${x * 0.3}px, ${y * 0.3}px)`;
            btn.children[0].style.transform = `translate(${x * 0.2}px, ${y * 0.2}px)`;
        });

        btn.addEventListener('mouseleave', () => {
            btn.style.transform = `translate(0px, 0px)`;
            btn.children[0].style.transform = `translate(0px, 0px)`;
        });
    });
    // 6. Portfolio Interactions
    const filterBtns = document.querySelectorAll('.filter-btn');
    const searchInput = document.getElementById('searchInput');
    const portItems = document.querySelectorAll('.port-item');

    function filterProjects() {
        if (!searchInput) return;
        const activeFilter = document.querySelector('.filter-btn.active').getAttribute('data-filter');
        const searchTerm = searchInput.value.toLowerCase().trim();

        portItems.forEach(item => {
            const category = item.getAttribute('data-category');
            const name = item.getAttribute('data-name').toLowerCase();

            const matchFilter = activeFilter === 'all' || category === activeFilter;
            const matchSearch = searchTerm === '' || name.includes(searchTerm);

            if (matchFilter && matchSearch) {
                item.style.display = 'block';
                setTimeout(() => item.style.opacity = '1', 50);
            } else {
                item.style.opacity = '0';
                setTimeout(() => item.style.display = 'none', 300);
            }
        });
    }

    if (filterBtns.length > 0 && searchInput) {
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelector('.filter-btn.active').classList.remove('active');
                btn.classList.add('active');
                filterProjects();
            });
        });
        searchInput.addEventListener('input', filterProjects);
    }

});


// 7. Navigation & Actions
const backToTop = document.getElementById('backToTop');
if (backToTop) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 500) {
            backToTop.classList.add('show');
        } else {
            backToTop.classList.remove('show');
        }
    });
    backToTop.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}


// ---- New Interactivities ---- 

// Testimonial Carousel (Mobile)
document.addEventListener('DOMContentLoaded', () => {
    const testimGrid = document.querySelector('.testim-grid');
    const prevBtn = document.querySelector('.testim-prev');
    const nextBtn = document.querySelector('.testim-next');

    if (testimGrid && prevBtn && nextBtn) {
        let currentIndex = 0;
        const cards = testimGrid.querySelectorAll('.testim-card');
        const numCards = cards.length;

        function updateCarousel() {
            if (window.innerWidth <= 900) {
                testimGrid.style.transform = `translateX(-${currentIndex * 100}%)`;
            } else {
                testimGrid.style.transform = 'none';
            }
        }

        prevBtn.addEventListener('click', () => {
            currentIndex = (currentIndex > 0) ? currentIndex - 1 : numCards - 1;
            updateCarousel();
        });

        nextBtn.addEventListener('click', () => {
            currentIndex = (currentIndex < numCards - 1) ? currentIndex + 1 : 0;
            updateCarousel();
        });

        window.addEventListener('resize', updateCarousel);
    }

    // Collapsible Mobile Sections
    const serviceCols = document.querySelectorAll('.service-col');
    serviceCols.forEach(col => {
        col.addEventListener('click', () => {
            if (window.innerWidth <= 900) {
                col.classList.toggle('active');
            }
        });
    });

    // Navigation Menu Toggle
    const menuBtn = document.getElementById('menuBtn');
    const menuOverlay = document.getElementById('menuOverlay');
    const menuLinks = document.querySelectorAll('.menu-link');

    if (menuBtn && menuOverlay) {
        menuBtn.addEventListener('click', () => {
            menuBtn.classList.toggle('active');
            menuOverlay.classList.toggle('active');
            if (menuBtn.classList.contains('active')) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        });

        menuLinks.forEach(link => {
            link.addEventListener('click', () => {
                menuBtn.classList.remove('active');
                menuOverlay.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }
});
