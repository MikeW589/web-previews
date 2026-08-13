document.addEventListener("DOMContentLoaded", () => {
    const reader = document.getElementById("bulletin-reader-content");
    const status = document.getElementById("bulletin-status");
    if (!reader || !status) return;

    reader.innerHTML = `
        <section class="reader-document" aria-label="Demonstration worship bulletin">
            <h2 id="gathering">Gathering</h2>
            <p><strong>Welcome</strong></p>
            <p>This short, original sample shows how a church-supplied Word bulletin becomes a comfortable mobile reading experience. Published worship text is deliberately omitted from this public preview.</p>
            <h2 id="word">Word</h2>
            <p><strong>Reading</strong></p>
            <p>The congregation listens, reflects, and responds together. A production bulletin would place the church-approved readings and responses here.</p>
            <h2 id="meal">Meal</h2>
            <p><strong>Holy Communion</strong></p>
            <p>All are welcome. Follow the directions offered by the worship leaders.</p>
            <h2 id="sending">Sending</h2>
            <p><strong>Go in peace</strong></p>
            <p>Serve your neighbors with hope, compassion, and joy.</p>
        </section>`;

    status.textContent = "Demonstration bulletin ready.";
    status.classList.add("is-ready");
    initReaderControls(reader);
    buildReaderNavigation();
});

const READER_SCALE_KEY = "ulc-preview-reader-scale";

function buildReaderNavigation() {
    const nav = document.getElementById("bulletin-section-nav");
    if (!nav) return;
    nav.innerHTML = [
        ["Gathering", "gathering"],
        ["Word", "word"],
        ["Meal", "meal"],
        ["Sending", "sending"]
    ].map(([label, id]) => `<a href="#${id}">${label}</a>`).join("");
}

function initReaderControls(reader) {
    const output = document.getElementById("reader-size-status");
    const saved = Number(localStorage.getItem(READER_SCALE_KEY));
    let scale = Number.isFinite(saved) && saved >= 1 && saved <= 1.8 ? saved : 1;

    const apply = () => {
        reader.style.setProperty("--reader-scale", scale.toFixed(2));
        if (output) output.textContent = `${Math.round(scale * 100)}% text`;
        localStorage.setItem(READER_SCALE_KEY, String(scale));
    };
    apply();

    document.getElementById("reader-smaller")?.addEventListener("click", () => {
        scale = Math.max(1, Number((scale - 0.1).toFixed(2)));
        apply();
    });
    document.getElementById("reader-reset")?.addEventListener("click", () => {
        scale = 1;
        apply();
    });
    document.getElementById("reader-larger")?.addEventListener("click", () => {
        scale = Math.min(1.8, Number((scale + 0.1).toFixed(2)));
        apply();
    });
}
