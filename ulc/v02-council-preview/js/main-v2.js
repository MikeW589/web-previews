document.addEventListener("DOMContentLoaded", () => {
    initPreviewNotice();
    initSharedShell();
    applyContentBindings();
    initMobileMenu();
    initCalendarEmbed();
    initYouthFamilyCalendar();
    initTabComponents();
    initDemoForms();
});

function initPreviewNotice() {
    const notice = document.createElement("div");
    notice.className = "public-preview-notice";
    notice.setAttribute("role", "note");
    notice.innerHTML = `<div class="container"><strong>Council preview</strong><span>Design demonstration only — not the church's live website. Documents, calendar, giving, and contact actions are intentionally limited.</span></div>`;
    document.body.prepend(notice);
}

function initSharedShell() {
    if (!document.querySelector(".skip-link")) {
        const main = document.querySelector("main");
        if (main && !main.id) main.id = "main-content";
        if (main) {
            const skipLink = document.createElement("a");
            skipLink.className = "skip-link";
            skipLink.href = `#${main.id}`;
            skipLink.textContent = "Skip to main content";
            document.body.prepend(skipLink);
        }
    }

    const bar = document.querySelector(".liturgical-bar");
    if (bar) {
        bar.setAttribute("aria-label", "Regular worship information");
        bar.innerHTML = `<div class="container worship-bar-content">
            <span class="liturgical-badge" data-content-text="worship.seasonLabel">Summer worship</span>
            <strong><span data-content-text="worship.time">10:00 AM</span> · <span data-content-text="worship.campus">Gloria Dei Campus</span></strong>
            <span data-content-text="worship.addressShort">22 East 18th Street, Huntington Station</span>
        </div>`;
    }

    const menu = document.querySelector(".nav-menu");
    if (menu) {
        const preferredOrder = ["campuses.html", "bulletin.html", "events.html", "ministries.html", "preschool.html", "history.html", "give.html", "contact.html"];
        const items = [...menu.querySelectorAll(":scope > li")];
        const byHref = new Map(items.map((item) => [item.querySelector("a")?.getAttribute("href"), item]));
        const home = byHref.get("index.html");
        if (home && document.location.pathname.toLowerCase().endsWith("index.html")) home.remove();
        preferredOrder.forEach((href) => {
            const item = byHref.get(href);
            if (item) menu.append(item);
        });
        const give = menu.querySelector('a[href="give.html"]');
        if (give) {
            give.textContent = "Give";
            give.removeAttribute("style");
            give.className = "btn btn-primary btn-sm";
        }
        const nav = menu.closest("nav");
        if (nav) nav.setAttribute("aria-label", "Primary navigation");
    }
}

function readConfig(path) {
    return path.split(".").reduce((value, key) => value && value[key], window.ULC_CONTENT);
}

function applyContentBindings() {
    document.querySelectorAll("[data-content-src]").forEach((element) => {
        const value = readConfig(element.dataset.contentSrc);
        if (value) element.src = value;
    });

    document.querySelectorAll("[data-content-href]").forEach((element) => {
        const value = readConfig(element.dataset.contentHref);
        if (value) {
            element.href = value;
        } else if (element.dataset.hideWhenMissing === "true") {
            element.hidden = true;
        }
    });

    document.querySelectorAll("[data-content-text]").forEach((element) => {
        const value = readConfig(element.dataset.contentText);
        if (value) element.textContent = value;
    });

    document.querySelectorAll("[data-content-alt]").forEach((element) => {
        const value = readConfig(element.dataset.contentAlt);
        if (value) element.alt = value;
    });
}

function initMobileMenu() {
    const toggle = document.querySelector(".menu-toggle");
    const menu = document.querySelector(".nav-menu");
    if (!toggle || !menu) return;

    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation");

    toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        toggle.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
        menu.classList.toggle("active", !expanded);
    });

    menu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-label", "Open navigation");
            menu.classList.remove("active");
        });
    });
}

function initCalendarEmbed() {
    const frame = document.querySelector("[data-calendar-frame]");
    const missing = document.querySelector("[data-calendar-missing]");
    const openLink = document.querySelector("[data-calendar-link]");
    if (!frame) return;

    const { embedUrl, publicUrl } = window.ULC_CONTENT.calendar;
    if (embedUrl) {
        frame.src = embedUrl;
        frame.hidden = false;
        if (missing) missing.hidden = true;
    }
    if (openLink && publicUrl) {
        openLink.href = publicUrl;
        openLink.hidden = false;
    }
}

function initYouthFamilyCalendar() {
    const frame = document.querySelector("[data-youth-calendar-frame]");
    const missing = document.querySelector("[data-youth-calendar-missing]");
    const openLink = document.querySelector("[data-youth-calendar-link]");
    if (!frame) return;

    const calendar = window.ULC_CONTENT.calendar || {};
    if (calendar.embedUrl) {
        frame.src = calendar.embedUrl;
        frame.hidden = false;
        if (missing) missing.hidden = true;
    }
    if (openLink && calendar.publicUrl) {
        openLink.href = calendar.publicUrl;
        openLink.hidden = false;
    }
}

function initTabComponents() {
    document.querySelectorAll(".tab-container").forEach((container) => {
        const buttons = [...container.querySelectorAll(".tab-btn")];
        const panes = [...container.querySelectorAll(".tab-pane")];

        buttons.forEach((button) => {
            const pane = container.querySelector(`#${button.dataset.tab}`);
            button.setAttribute("role", "tab");
            button.setAttribute("aria-selected", String(button.classList.contains("active")));
            if (pane) {
                button.setAttribute("aria-controls", pane.id);
                pane.setAttribute("role", "tabpanel");
                pane.hidden = !pane.classList.contains("active");
            }

            button.addEventListener("click", () => {
                buttons.forEach((item) => {
                    item.classList.remove("active");
                    item.setAttribute("aria-selected", "false");
                });
                panes.forEach((item) => {
                    item.classList.remove("active");
                    item.hidden = true;
                });

                button.classList.add("active");
                button.setAttribute("aria-selected", "true");
                if (pane) {
                    pane.classList.add("active");
                    pane.hidden = false;
                }
            });
        });
    });
}

function initDemoForms() {
    document.querySelectorAll("form").forEach((form) => {
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!form.reportValidity()) return;
            const notice = document.createElement("p");
            notice.className = "form-demo-notice";
            notice.setAttribute("role", "status");
            notice.textContent = "This demonstration form does not send messages. Contact details will be added only after public-content approval.";
            form.replaceWith(notice);
        });
    });
}
