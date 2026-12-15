/* ——— Мини-приложение «Стихи (2026)» ——— */
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) {
    tg.ready();
    tg.expand();
    try { tg.setHeaderColor("#f4f3ef"); tg.setBackgroundColor("#f4f3ef"); } catch (e) {}
}

/* ---------- Хранилище ---------- */
function readRaw(key) {
    let raw = null;
    try { if (tg && tg.CloudStorage) raw = tg.CloudStorage.getItemSync(key); } catch (e) {}
    if (!raw) try { raw = localStorage.getItem(key); } catch (e) {}
    return raw;
}

const store = {
    get(key, fallback) {
        const raw = readRaw(key);
        if (!raw) return fallback;
        try { return JSON.parse(raw); } catch (e) { return raw; }
    },
    set(key, value) {
        const s = JSON.stringify(value);
        try { if (tg && tg.CloudStorage) tg.CloudStorage.setItem(key, s, () => {}); } catch (e) {}
        try { localStorage.setItem(key, s); } catch (e) {}
    }
};

const state = { view: "cover" };
const app = document.getElementById("app");

/* ---------- Утилиты ---------- */
function h(tag, cls, html) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html !== undefined) el.innerHTML = html;
    return el;
}

function toast(text) {
    let t = document.querySelector(".toast");
    if (!t) { t = h("div", "toast"); document.body.appendChild(t); }
    t.textContent = text;
    requestAnimationFrame(() => t.classList.add("show"));
    clearTimeout(toast._tm);
    toast._tm = setTimeout(() => t.classList.remove("show"), 2600);
}

function vibrate(type) {
    try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(type || "light"); } catch (e) {}
}

function escapeRest(s) {
    return s.replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">");
}

// Рендер текста стиха
function renderPoemBody(poem) {
    const wrap = h("div", "poem__body");
    poem.lines.forEach((line) => {
        if (line === " ") {
            wrap.appendChild(h("div", "poem__stanza-gap"));
        } else {
            const div = h("div");
            div.textContent = line;
            wrap.appendChild(div);
        }
    });
    return wrap;
}

/* ---------- Титульный лист ---------- */
function renderCover() {
    app.innerHTML = "";
    const cover = h("section", "cover fade-in");
    
    // КОТЫ
    const cats = h("div", "cats-container");
    const catB = h("img", "cat-img cat-black");
    catB.src = "bg/cat_b.png";
    const catR = h("img", "cat-img cat-red");
    catR.src = "bg/cat_r.png";
    cats.appendChild(catB);
    cats.appendChild(catR);
    cover.appendChild(cats);
    
    // ТИПОГРАФИКА
    const typo = h("div", "cover__typography");
    typo.appendChild(h("div", "t-title-top", "Итоговый "));
    typo.appendChild(h("div", "t-dots", "... "));
    typo.appendChild(h("div", "t-brace", "{ "));
    typo.appendChild(h("div", "t-title-mid", "сборник "));
    typo.appendChild(h("div", "t-lines", "/// "));
    const yearWrap = h("div", "t-year");
    "2026".split("").forEach(d => yearWrap.appendChild(h("span", "", d)));
    typo.appendChild(yearWrap);
    typo.appendChild(h("div", "t-author", "н. жарченко"));
    cover.appendChild(typo);
    
    // МЕНЮ
    const menu = h("div", "menu-list");
    const btnMain = h("button", "btn btn--primary", "Стихи из основного канала");
    btnMain.onclick = () => { vibrate("medium"); showSection("main"); };
    
    const btnDraft = h("button", "btn", "Стихи из «Черновика»");
    btnDraft.onclick = () => { vibrate("light"); renderDraftDisclaimer(); };
    
    // Кнопка для рассказа
    const btnStory = h("button", "btn", "Рассказ «Мы дружим много лет»");
    btnStory.onclick = () => { vibrate("light"); renderStory(); };
    
    menu.appendChild(btnMain);
    menu.appendChild(btnDraft);
    menu.appendChild(btnStory);
    cover.appendChild(menu);
    app.appendChild(cover);
}

/* ---------- Навигация ---------- */
function showSection(which) {
    state.view = which;
    if (which === "main") renderMainScroll();
    if (which === "story") renderStory();
    window.scrollTo(0, 0);
}

function sectionHead(kicker, title) {
    const head = h("header", "section-head fade-in");
    
    // Контейнер для стрелки и текста, чтобы выровнять их
    const headerContent = h("div", "section-head__content");
    
    // Стрелка назад
    const backArrow = h("button", "back-arrow", "←");
    backArrow.onclick = () => { 
        state.view = "cover"; 
        renderCover(); 
        window.scrollTo(0, 0); 
    };
    
    const textWrap = h("div", "section-head__text");
    textWrap.appendChild(h("div", "section-head__kicker", kicker));
    textWrap.appendChild(h("h2", "section-head__title", title));
    
    headerContent.appendChild(backArrow);
    headerContent.appendChild(textWrap);
    
    head.appendChild(headerContent);
    return head;
}

function backRow() {
    const row = h("div", "back-row");
    const b = h("button", "btn", "← На титульный лист");
    b.onclick = () => { state.view = "cover"; renderCover(); window.scrollTo(0, 0); };
    row.appendChild(b);
    return row;
}

function createCard(poem, index, prefix) {
    const card = h("article", "reveal");
    const inner = h("div", "card");
    inner.appendChild(h("div", "poem__number", prefix + " № " + (index + 1)));
    const cls = "poem__title" + (poem.flake ? " poem__title--flake" : "");
    inner.appendChild(h("h3", cls, poem.flake ? "* * *" : escapeRest(poem.t)));
    inner.appendChild(renderPoemBody(poem));
    if (poem.note) inner.appendChild(h("div", "poem__note", escapeRest(poem.note)));
    inner.appendChild(h("div", "poem__ornament", "* * *"));
    card.appendChild(inner);
    return card;
}

/* ---------- Основной канал ---------- */
function renderMainScroll() {
    app.innerHTML = "";
    app.appendChild(sectionHead("Блок первый", "Основной канал"));
    const stage = h("div", "scroll-stage");
    BOOK.main.forEach((p, i) => stage.appendChild(createCard(p, i, "Основной")));
    app.appendChild(stage);
    app.appendChild(backRow());
    initObserver(stage);
}

/* ---------- Черновик ---------- */
function renderDraftDisclaimer() {
    app.innerHTML = "";
    app.appendChild(sectionHead("Блок второй", "Закрытый черновик"));
    const discl = h("div", "disclaimer fade-in");
    discl.appendChild(h("span", "disclaimer__age", "18+ "));
    discl.appendChild(h("p", "lock__text", "Осторожно! Мат, пошлость и чепуха. "));
    const okBtn = h("button", "btn btn--primary", "Продолжить чтение");
    okBtn.onclick = renderDraftScroll;
    discl.appendChild(okBtn);
    app.appendChild(discl);
    window.scrollTo(0, 0);
}

function renderDraftScroll() {
    app.innerHTML = "";
    app.appendChild(sectionHead("Блок второй", "Черновик"));
    const stage = h("div", "scroll-stage");
    BOOK.draft.forEach((p, i) => stage.appendChild(createCard(p, i, "Черновик")));
    app.appendChild(stage);
    app.appendChild(backRow());
    initObserver(stage);
}

/* ---------- Рассказ ---------- */
function renderStory() {
    app.innerHTML = "";
    app.appendChild(sectionHead("Блок третий", BOOK.story.t));
    
    const stage = h("div", "scroll-stage");
    const card = h("article", "card"); // Убрали класс 'reveal', чтобы текст был виден сразу
    const inner = h("div", "inner-card");
    
    // Заголовок рассказа
    inner.appendChild(h("h3", "poem__title", escapeRest(BOOK.story.t)));
    
    // Текст рассказа
    const body = h("div", "poem__body story-text"); // Добавили класс story-text
    body.style.whiteSpace = "pre-wrap";
    body.textContent = BOOK.story.text;
    inner.appendChild(body);
    
    inner.appendChild(h("div", "poem__ornament", "* * *"));
    card.appendChild(inner);
    stage.appendChild(card);
    
    app.appendChild(stage);
    app.appendChild(backRow());
    
    // Принудительно делаем видимым и скроллим
    window.scrollTo(0, 0);
}

/* ---------- Observer ---------- */
function initObserver(container) {
    const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (en.isIntersecting) { 
                en.target.classList.add("is-visible"); 
                io.unobserve(en.target); 
            }
        });
    }, { threshold: 0.1 });
    container.querySelectorAll(".reveal").forEach((el) => io.observe(el));
}

/* ---------- Старт ---------- */
renderCover();
