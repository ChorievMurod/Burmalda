/* =========================================================
   Бутик-отель «Лазур» — анимации и интерактив
   Без библиотек, чистый JavaScript
   ========================================================= */
(() => {
	'use strict';

	const $ = (sel, ctx = document) => ctx.querySelector(sel);
	const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

	// Если в системе отключены анимации — показываем всё сразу, без движения
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

	/* ---------- Картинки: если фото не загрузилось, видна цветная подложка ---------- */
	$$('img:not(.lightbox__img)').forEach((img) => {
		const markBroken = () => img.classList.add('is-broken');
		if (img.complete && img.naturalWidth === 0) markBroken();
		else img.addEventListener('error', markBroken);
	});

	/* ---------- 1. Эффект печатной машинки (запускается после прелоадера) ---------- */
	const typed = $('#typed');

	function startTyping() {
		if (!typed) return;
		const phrases = typed.dataset.words.split('|');

		if (reduceMotion) {
			typed.textContent = phrases[0];
			return;
		}

		let phraseIndex = 0;
		let charCount = 0;
		let deleting = false;

		const tick = () => {
			const phrase = phrases[phraseIndex];
			charCount += deleting ? -1 : 1;
			typed.textContent = phrase.slice(0, charCount);

			let delay = deleting ? 35 : 70;
			if (!deleting && charCount === phrase.length) {
				deleting = true;
				delay = 2200; // пауза, чтобы успеть прочитать
			} else if (deleting && charCount === 0) {
				deleting = false;
				phraseIndex = (phraseIndex + 1) % phrases.length;
				delay = 400;
			}
			setTimeout(tick, delay);
		};
		tick();
	}

	/* ---------- 2. Прелоадер ---------- */
	const preloader = $('#preloader');
	const startedAt = performance.now();
	const MIN_PRELOADER_MS = 1600;
	let pageShown = false;

	function showPage() {
		if (pageShown) return;
		pageShown = true;
		const wait = reduceMotion ? 0 : Math.max(0, MIN_PRELOADER_MS - (performance.now() - startedAt));
		setTimeout(() => {
			preloader?.classList.add('is-hidden');
			document.body.classList.add('is-loaded');
			setTimeout(startTyping, reduceMotion ? 0 : 1600); // когда подзаголовок уже появился
		}, wait);
	}

	if (document.readyState === 'complete') showPage();
	else window.addEventListener('load', showPage);
	setTimeout(showPage, 4000); // на случай медленного интернета

	/* ---------- 3. Заголовок по буквам ---------- */
	const heroTitle = $('.hero__title');
	if (heroTitle) {
		heroTitle.setAttribute('aria-label', heroTitle.textContent.trim().replace(/\s+/g, ' '));
		let charIndex = 0;

		$$('[data-split]', heroTitle).forEach((el) => {
			const words = el.textContent.trim().split(/\s+/);
			el.textContent = '';
			el.setAttribute('aria-hidden', 'true');

			words.forEach((word, wi) => {
				const wordEl = document.createElement('span');
				wordEl.className = 'word';
				[...word].forEach((ch) => {
					const charEl = document.createElement('span');
					charEl.className = 'char';
					charEl.textContent = ch;
					charEl.style.setProperty('--i', charIndex++);
					wordEl.append(charEl);
				});
				el.append(wordEl);
				if (wi < words.length - 1) el.append(' ');
			});
		});
	}

	/* ---------- 4. Золотые искры на главном экране ---------- */
	const particles = $('#particles');
	if (particles && !reduceMotion) {
		const count = window.innerWidth < 700 ? 16 : 34;
		const frag = document.createDocumentFragment();
		for (let n = 0; n < count; n++) {
			const p = document.createElement('span');
			p.className = 'particle';
			p.style.left = `${Math.random() * 100}%`;
			p.style.setProperty('--size', `${(Math.random() * 3 + 1.5).toFixed(1)}px`);
			p.style.setProperty('--dur', `${(Math.random() * 10 + 10).toFixed(1)}s`);
			p.style.setProperty('--delay', `${(-Math.random() * 20).toFixed(1)}s`);
			p.style.setProperty('--drift', `${Math.round(Math.random() * 120 - 60)}px`);
			frag.append(p);
		}
		particles.append(frag);
	}

	/* ---------- 5. Мягкое свечение за курсором на главном экране ---------- */
	const hero = $('.hero');
	const heroOverlay = $('.hero__overlay');
	if (hero && heroOverlay && finePointer && !reduceMotion) {
		hero.addEventListener('pointermove', (e) => {
			const r = hero.getBoundingClientRect();
			heroOverlay.style.setProperty('--cx', `${((e.clientX - r.left) / r.width) * 100}%`);
			heroOverlay.style.setProperty('--cy', `${((e.clientY - r.top) / r.height) * 100}%`);
		});
	}

	/* ---------- 6. Мобильное меню ---------- */
	const burger = $('#burger');
	const nav = $('#nav');

	function setMenu(open) {
		if (!burger || !nav) return;
		burger.classList.toggle('is-open', open);
		nav.classList.toggle('is-open', open);
		burger.setAttribute('aria-expanded', String(open));
		burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
		document.body.classList.toggle('is-locked', open);
	}

	burger?.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
	$$('.nav__link').forEach((link) => link.addEventListener('click', () => setMenu(false)));
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && nav?.classList.contains('is-open')) {
			setMenu(false);
			burger.focus();
		}
	});

	/* ---------- 7. Шапка, прогресс прокрутки, кнопка «наверх», параллакс ---------- */
	const header = $('#header');
	const progressBar = $('#scrollProgress');
	const toTop = $('#toTop');
	const toTopBar = $('.to-top__bar');
	const heroContent = $('.hero__content');
	const parallaxEls = $$('[data-parallax]');
	let lastY = window.scrollY;
	let ticking = false;

	function onScroll() {
		const y = window.scrollY;
		const vh = window.innerHeight;
		const max = document.documentElement.scrollHeight - vh;
		const ratio = max > 0 ? Math.min(y / max, 1) : 0;

		progressBar.style.transform = `scaleX(${ratio})`;
		toTopBar.style.strokeDashoffset = String(100 - ratio * 100);
		toTop.classList.toggle('is-visible', y > 600);
		header.classList.toggle('is-scrolled', y > 40);

		// Прячем шапку при прокрутке вниз, показываем при прокрутке вверх
		if (Math.abs(y - lastY) > 6) {
			const menuOpen = nav?.classList.contains('is-open');
			header.classList.toggle('is-hidden', !menuOpen && y > lastY && y > 500);
			lastY = y;
		}

		if (!reduceMotion) {
			// Текст главного экрана уходит медленнее и тает
			if (heroContent && y < vh) {
				heroContent.style.transform = `translateY(${y * 0.35}px)`;
				heroContent.style.opacity = String(Math.max(1 - y / (vh * 0.75), 0));
			}

			// Фон цитаты двигается медленнее страницы
			parallaxEls.forEach((el) => {
				const box = el.parentElement.getBoundingClientRect();
				if (box.bottom < 0 || box.top > vh) return;
				const speed = parseFloat(el.dataset.parallax) || 0.15;
				const offset = (box.top + box.height / 2 - vh / 2) * -speed;
				el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
			});
		}

		ticking = false;
	}

	window.addEventListener(
		'scroll',
		() => {
			if (!ticking) {
				requestAnimationFrame(onScroll);
				ticking = true;
			}
		},
		{ passive: true },
	);
	window.addEventListener('resize', onScroll);
	onScroll();

	toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

	/* ---------- 8. Подсветка активного пункта меню ---------- */
	const navLinks = $$('.nav__link');
	const spy = new IntersectionObserver(
		(entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				navLinks.forEach((link) => {
					link.classList.toggle('is-active', link.getAttribute('href') === `#${entry.target.id}`);
				});
			});
		},
		{ rootMargin: '-45% 0px -50% 0px' },
	);
	$$('main section[id]').forEach((section) => spy.observe(section));

	/* ---------- 9. Появление блоков при прокрутке ---------- */
	const revealObserver = new IntersectionObserver(
		(entries, observer) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				const el = entry.target;
				el.classList.add('is-visible');
				observer.unobserve(el);

				// Когда анимация закончилась, убираем атрибут,
				// чтобы у элемента снова работали собственные hover-эффекты
				const delay = parseInt(el.dataset.delay || '0', 10);
				setTimeout(() => el.removeAttribute('data-reveal'), reduceMotion ? 0 : 1800 + delay);
			});
		},
		{ threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
	);

	$$('[data-reveal]').forEach((el) => {
		if (el.dataset.delay) el.style.setProperty('--delay', `${el.dataset.delay}ms`);
		revealObserver.observe(el);
	});

	/* ---------- 10. Счётчики цифр ---------- */
	function animateCounter(el) {
		const target = parseFloat(el.dataset.count);
		const decimals = parseInt(el.dataset.decimals || '0', 10);
		const suffix = el.dataset.suffix || '';
		const format = (value) =>
			value.toLocaleString('ru-RU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

		if (reduceMotion) {
			el.textContent = format(target);
			return;
		}

		const duration = 2200;
		const t0 = performance.now();
		const step = (now) => {
			const p = Math.min((now - t0) / duration, 1);
			const eased = 1 - Math.pow(1 - p, 4); // быстро в начале, плавно в конце
			el.textContent = format(target * eased);
			if (p < 1) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}

	const counterObserver = new IntersectionObserver(
		(entries, observer) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				animateCounter(entry.target);
				observer.unobserve(entry.target);
			});
		},
		{ threshold: 0.6 },
	);
	$$('[data-count]').forEach((el) => counterObserver.observe(el));

	/* ---------- 11. 3D-наклон карточек номеров ---------- */
	if (finePointer && !reduceMotion) {
		$$('[data-tilt]').forEach((card) => {
			card.addEventListener('pointermove', (e) => {
				const r = card.getBoundingClientRect();
				const x = (e.clientX - r.left) / r.width;
				const y = (e.clientY - r.top) / r.height;
				card.style.setProperty('--rx', `${((0.5 - y) * 10).toFixed(2)}deg`);
				card.style.setProperty('--ry', `${((x - 0.5) * 12).toFixed(2)}deg`);
				card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
				card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
			});
			card.addEventListener('pointerleave', () => {
				card.style.setProperty('--rx', '0deg');
				card.style.setProperty('--ry', '0deg');
			});
		});
	}

	/* ---------- 12. Волна от клика по кнопке ---------- */
	$$('.btn').forEach((btn) => {
		btn.addEventListener('click', (e) => {
			const r = btn.getBoundingClientRect();
			const size = Math.max(r.width, r.height);
			// При нажатии с клавиатуры координат нет — волна идёт из центра
			const fromKeyboard = e.clientX === 0 && e.clientY === 0;
			const x = fromKeyboard ? r.width / 2 : e.clientX - r.left;
			const y = fromKeyboard ? r.height / 2 : e.clientY - r.top;

			const wave = document.createElement('span');
			wave.className = 'ripple';
			wave.style.width = wave.style.height = `${size}px`;
			wave.style.left = `${x - size / 2}px`;
			wave.style.top = `${y - size / 2}px`;
			btn.append(wave);
			wave.addEventListener('animationend', () => wave.remove());
		});
	});

	/* ---------- 13. Галерея + лайтбокс ---------- */
	const galleryItems = $$('.gallery__item');
	const lightbox = $('#lightbox');

	if (galleryItems.length && lightbox) {
		const lbImg = $('.lightbox__img', lightbox);
		const lbCaption = $('.lightbox__caption', lightbox);
		const lbCounter = $('.lightbox__counter', lightbox);
		const lbClose = $('.lightbox__close', lightbox);
		let current = 0;
		let lastFocus = null;

		const showImage = (index) => {
			current = (index + galleryItems.length) % galleryItems.length;
			const item = galleryItems[current];
			const thumb = $('img', item);

			lightbox.classList.add('is-switching');
			setTimeout(
				() => {
					lbImg.src = item.href;
					lbImg.alt = thumb.alt;
					lbCaption.textContent = $('.gallery__caption', item)?.textContent || thumb.alt;
					lbCounter.textContent = `${current + 1} / ${galleryItems.length}`;
					const done = () => lightbox.classList.remove('is-switching');
					if (lbImg.decode) lbImg.decode().then(done, done);
					else done();
				},
				reduceMotion ? 0 : 200,
			);
		};

		const openLightbox = (index) => {
			lastFocus = document.activeElement;
			showImage(index);
			lightbox.classList.add('is-open');
			lightbox.setAttribute('aria-hidden', 'false');
			document.body.classList.add('is-locked');
			lbClose.focus();
		};

		const closeLightbox = () => {
			lightbox.classList.remove('is-open');
			lightbox.setAttribute('aria-hidden', 'true');
			document.body.classList.remove('is-locked');
			lastFocus?.focus();
		};

		galleryItems.forEach((item, i) => {
			item.addEventListener('click', (e) => {
				e.preventDefault();
				openLightbox(i);
			});
		});

		// Свайп пальцем в лайтбоксе
		let swipeX = null;
		let swiped = false;
		lightbox.addEventListener('pointerdown', (e) => (swipeX = e.clientX));
		lightbox.addEventListener('pointerup', (e) => {
			if (swipeX === null) return;
			const dx = e.clientX - swipeX;
			swiped = Math.abs(dx) > 60;
			if (swiped) showImage(current + (dx < 0 ? 1 : -1));
			swipeX = null;
		});

		lbClose.addEventListener('click', closeLightbox);
		$$('.lightbox__nav', lightbox).forEach((btn) =>
			btn.addEventListener('click', () => showImage(current + Number(btn.dataset.dir))),
		);
		lightbox.addEventListener('click', (e) => {
			if (swiped) {
				swiped = false; // это был свайп, а не клик по фону
				return;
			}
			if (e.target === lightbox) closeLightbox();
		});

		const lbButtons = $$('button', lightbox);
		document.addEventListener('keydown', (e) => {
			if (!lightbox.classList.contains('is-open')) return;
			if (e.key === 'Escape') closeLightbox();
			if (e.key === 'ArrowLeft') showImage(current - 1);
			if (e.key === 'ArrowRight') showImage(current + 1);

			// Фокус не уходит за пределы открытого лайтбокса
			if (e.key === 'Tab') {
				const first = lbButtons[0];
				const last = lbButtons[lbButtons.length - 1];
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault();
					last.focus();
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault();
					first.focus();
				}
			}
		});
	}

	/* ---------- 14. Слайдер отзывов ---------- */
	const slider = $('#slider');
	if (slider) {
		const slides = $$('.review', slider);
		const dotsWrap = $('.slider__dots', slider);
		const bar = $('.slider__progress span', slider);
		let index = 0;

		const dots = slides.map((_, i) => {
			const dot = document.createElement('button');
			dot.type = 'button';
			dot.className = 'slider__dot';
			dot.setAttribute('aria-label', `Отзыв ${i + 1}`);
			dot.addEventListener('click', () => goTo(i));
			dotsWrap.append(dot);
			return dot;
		});

		function restartProgress() {
			if (reduceMotion) return;
			bar.classList.remove('is-running');
			void bar.offsetWidth; // перезапуск CSS-анимации
			bar.classList.add('is-running');
		}

		function goTo(i) {
			slides[index].classList.remove('is-active');
			index = (i + slides.length) % slides.length;
			slides[index].classList.add('is-active');
			dots.forEach((dot, k) => {
				dot.classList.toggle('is-active', k === index);
				dot.setAttribute('aria-current', k === index ? 'true' : 'false');
			});
			restartProgress();
		}

		$$('.slider__arrow', slider).forEach((btn) =>
			btn.addEventListener('click', () => goTo(index + Number(btn.dataset.dir))),
		);

		// Автопрокрутка: полоска заполнилась → следующий отзыв.
		// При наведении мыши CSS ставит полоску на паузу — и слайдер тоже ждёт.
		if (reduceMotion) slider.classList.add('no-autoplay');
		else bar.addEventListener('animationend', () => goTo(index + 1));

		// Свайп пальцем
		const viewport = $('.slider__viewport', slider);
		let startX = null;
		viewport.addEventListener('pointerdown', (e) => (startX = e.clientX));
		viewport.addEventListener('pointerup', (e) => {
			if (startX === null) return;
			const dx = e.clientX - startX;
			if (Math.abs(dx) > 50) goTo(index + (dx < 0 ? 1 : -1));
			startX = null;
		});

		goTo(0);
	}

	/* ---------- 15. Форма бронирования ---------- */
	const form = $('#bookingForm');
	if (form) {
		const { checkin, checkout, room } = form.elements;
		const summaryText = $('.booking__summary-text', form);
		const summaryTotal = $('.booking__summary-total', form);
		const submitBtn = $('[type="submit"]', form);

		const pad = (n) => String(n).padStart(2, '0');
		const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
		const addDays = (iso, days) => {
			const [y, m, d] = iso.split('-').map(Number);
			return toISO(new Date(y, m - 1, d + days));
		};
		const todayISO = toISO(new Date());
		checkin.min = todayISO;
		checkout.min = addDays(todayISO, 1);

		const plural = (n, [one, few, many]) => {
			const n10 = n % 10;
			const n100 = n % 100;
			if (n10 === 1 && n100 !== 11) return one;
			if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
			return many;
		};
		const formatSum = (n) => `${n.toLocaleString('ru-RU')} сум`;

		const countNights = () => {
			if (!checkin.value || !checkout.value) return 0;
			return Math.round((new Date(checkout.value) - new Date(checkin.value)) / 86400000);
		};

		function updateSummary() {
			const nights = countNights();
			const price = Number(room.selectedOptions[0]?.dataset.price || 0);

			if (nights > 0 && price) {
				summaryText.textContent = `${nights} ${plural(nights, ['ночь', 'ночи', 'ночей'])} × ${formatSum(price)}`;
				summaryTotal.textContent = formatSum(nights * price);
				summaryTotal.classList.remove('is-pop');
				void summaryTotal.offsetWidth;
				summaryTotal.classList.add('is-pop');
			} else {
				summaryText.textContent = 'Выберите даты и номер — посчитаем стоимость';
				summaryTotal.textContent = '';
			}
		}

		// Проверка полей в браузере (для удобства гостя).
		// ВАЖНО: на сервере эти же данные нужно проверить ещё раз.
		const validators = {
			name: (v) => (v.trim().length >= 2 ? '' : 'Введите имя (минимум 2 символа)'),
			phone: (v) => {
				const digits = v.replace(/\D/g, '');
				return /^\+?[\d\s()-]+$/.test(v.trim()) && digits.length >= 9 && digits.length <= 15
					? ''
					: 'Введите номер телефона, например +998 90 123-45-67';
			},
			checkin: (v) => {
				if (!v) return 'Выберите дату заезда';
				if (v < todayISO) return 'Дата заезда уже прошла';
				return '';
			},
			checkout: (v) => {
				if (!v) return 'Выберите дату выезда';
				if (checkin.value && v <= checkin.value) return 'Выезд должен быть позже заезда';
				return '';
			},
			room: (v) => (v ? '' : 'Выберите номер'),
		};

		function validateField(el) {
			const check = validators[el.name];
			if (!check) return true;
			const message = check(el.value);
			const field = el.closest('.field');
			field.classList.toggle('is-invalid', Boolean(message));
			$('.field__error', field).textContent = message;
			el.setAttribute('aria-invalid', message ? 'true' : 'false');
			return !message;
		}

		checkin.addEventListener('change', () => {
			if (checkin.value) {
				checkout.min = addDays(checkin.value, 1);
				if (checkout.value && checkout.value <= checkin.value) checkout.value = '';
			}
			updateSummary();
		});
		[checkout, room].forEach((el) => el.addEventListener('change', updateSummary));

		// Проверяем поле, когда гость из него вышел, и убираем ошибку, как только он её исправил
		form.addEventListener('focusout', (e) => {
			if (e.target.name in validators && e.target.value) validateField(e.target);
		});
		form.addEventListener('input', (e) => {
			if (e.target.closest('.field')?.classList.contains('is-invalid')) validateField(e.target);
		});

		form.addEventListener('submit', (e) => {
			e.preventDefault();
			const fields = Object.keys(validators).map((name) => form.elements[name]);
			const results = fields.map(validateField);
			const firstInvalid = results.indexOf(false);

			if (firstInvalid !== -1) {
				form.classList.remove('shake');
				void form.offsetWidth;
				form.classList.add('shake');
				fields[firstInvalid].focus();
				return;
			}

			submitBtn.classList.add('is-loading');
			submitBtn.disabled = true;

			// ДЕМО: здесь данные нужно отправить на сервер (fetch) или в Telegram-бота.
			// Сейчас заявка никуда не уходит — просто показываем экран «Спасибо».
			setTimeout(() => {
				submitBtn.classList.remove('is-loading');
				submitBtn.disabled = false;
				form.classList.add('is-sent');
			}, 1400);
		});

		$('#bookingAgain').addEventListener('click', () => {
			form.reset();
			$$('.field', form).forEach((f) => f.classList.remove('is-invalid'));
			form.classList.remove('is-sent');
			checkout.min = addDays(todayISO, 1);
			updateSummary();
		});

		// Кнопка «Выбрать» в карточке номера подставляет номер в форму
		$$('[data-room]').forEach((btn) => {
			btn.addEventListener('click', () => {
				room.value = btn.dataset.room;
				const field = room.closest('.field');
				field.classList.remove('is-invalid', 'is-flash');
				void field.offsetWidth;
				field.classList.add('is-flash');
				updateSummary();
			});
		});
	}

	/* ---------- 16. Год в подвале ---------- */
	const year = $('#year');
	if (year) year.textContent = new Date().getFullYear();
})();
