document.addEventListener("DOMContentLoaded", () => {
    initPreviewNotice();
    initSharedShell();
    applyContentBindings();
    initMobileMenu();
    initCalendarEmbed();
    initYouthFamilyCalendar();
    initGivingCampaign();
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

function initGivingCampaign() {
    const section = document.querySelector("[data-giving-campaign]");
    if (!section) return;

    const campaign = window.ULC_CONTENT?.givingCampaign;
    if (!campaign || campaign.active === false) {
        section.hidden = true;
        return;
    }

    const goal = Number(campaign.goal);
    const received = Number(campaign.received);
    if (!Number.isFinite(goal) || goal <= 0 || !Number.isFinite(received) || received < 0) {
        section.hidden = true;
        return;
    }

    const percentage = Math.max(0, Math.min(100, (received / goal) * 100));
    const currency = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    });
    const setText = (selector, value) => {
        const element = section.querySelector(selector);
        if (element && value !== undefined && value !== null) element.textContent = value;
    };

    setText("[data-campaign-eyebrow]", campaign.eyebrow);
    setText("[data-campaign-name]", campaign.name);
    setText("[data-campaign-summary]", campaign.summary);
    setText("[data-campaign-received]", currency.format(received));
    setText("[data-campaign-goal]", currency.format(goal));
    setText("[data-campaign-percent]", `${Math.round(percentage)}%`);
    setText("[data-campaign-update]", campaign.updateLabel);
    setText("[data-campaign-cta]", campaign.callToAction);

    const matchNote = section.querySelector("[data-campaign-match]");
    if (matchNote) {
        matchNote.textContent = campaign.matchNote || "";
        matchNote.hidden = !campaign.matchNote;
    }
    const fill = section.querySelector("[data-campaign-fill]");
    if (fill) fill.style.height = `${percentage.toFixed(2)}%`;
    const progress = section.querySelector("[data-campaign-progress]");
    if (progress) {
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", String(goal));
        progress.setAttribute("aria-valuenow", String(received));
        progress.setAttribute("aria-valuetext", `${currency.format(received)} received toward a ${currency.format(goal)} goal, ${Math.round(percentage)} percent`);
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
