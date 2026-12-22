(() => {
    "use strict";

    const STORAGE_KEY = "brevano-selection-v2";
    const icons = {
        bag: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 8.5h11l1 11h-13l1-11Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
        plus: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
        minus: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
        arrow: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };

    const state = {
        items: readSelection(),
        activeFilter: "all",
        search: ""
    };

    function readSelection() {
        try {
            const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
            return Array.isArray(data) ? data.filter((item) => item && item.id) : [];
        } catch {
            return [];
        }
    }

    function writeSelection() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
        } catch {
            showToast("La sélection reste disponible jusqu'à la fermeture de cette page.");
        }
    }

    function money(value) {
        return Number(value).toLocaleString("fr-CA", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + " $ CA";
    }

    function escapeHtml(value) {
        return String(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function assetUrl(path) {
        if (!path || /^(?:https?:|data:|\/)/i.test(path)) return path;
        const prefix = document.body.dataset.assetPrefix || "";
        return prefix + path.replace(/^(?:\.\.\/|\.\/)+/, "");
    }

    async function copyText(value) {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch {
            // Fall back when clipboard permissions are unavailable.
        }

        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.append(area);
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        return copied;
    }

    function initNavigation() {
        const header = document.querySelector(".site-header");
        const toggle = document.querySelector("[data-menu-toggle]");
        const nav = document.querySelector(".site-nav");

        if (toggle && nav) {
            toggle.addEventListener("click", () => {
                const open = toggle.getAttribute("aria-expanded") === "true";
                toggle.setAttribute("aria-expanded", String(!open));
                nav.classList.toggle("is-open", !open);
            });

            nav.querySelectorAll("a").forEach((link) => {
                link.addEventListener("click", () => {
                    toggle.setAttribute("aria-expanded", "false");
                    nav.classList.remove("is-open");
                });
            });

            document.addEventListener("click", (event) => {
                if (!nav.contains(event.target) && !toggle.contains(event.target)) {
                    toggle.setAttribute("aria-expanded", "false");
                    nav.classList.remove("is-open");
                }
            });
        }

        const updateHeader = () => header?.classList.toggle("is-scrolled", window.scrollY > 8);
        updateHeader();
        window.addEventListener("scroll", updateHeader, { passive: true });
    }

    function initReveal() {
        const elements = document.querySelectorAll("[data-reveal]");
        if (!elements.length) return;

        if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            elements.forEach((element) => element.classList.add("is-visible"));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        elements.forEach((element) => {
            element.classList.add("reveal");
            observer.observe(element);
        });
    }

    function initMenuFilters() {
        const cards = [...document.querySelectorAll("[data-menu-card]")];
        if (!cards.length) return;

        const buttons = [...document.querySelectorAll("[data-filter]")];
        const search = document.querySelector("[data-menu-search]");
        const clearButton = document.querySelector("[data-clear-search]");
        const resultCount = document.querySelector("[data-result-count]");
        const empty = document.querySelector("[data-menu-empty]");
        const grid = document.querySelector("[data-menu-grid]");

        const apply = () => {
            let visible = 0;
            const query = state.search.trim().toLocaleLowerCase("fr");

            cards.forEach((card) => {
                const categoryMatch = state.activeFilter === "all" || card.dataset.category === state.activeFilter;
                const textMatch = !query || card.textContent.toLocaleLowerCase("fr").includes(query);
                const show = categoryMatch && textMatch;
                card.hidden = !show;
                if (show) visible += 1;
            });

            if (resultCount) {
                resultCount.textContent = `${visible} produit${visible > 1 ? "s" : ""} affiché${visible > 1 ? "s" : ""}`;
            }

            if (empty) empty.hidden = visible > 0;
            if (grid) grid.hidden = visible === 0;
        };

        buttons.forEach((button) => {
            button.addEventListener("click", () => {
                state.activeFilter = button.dataset.filter;
                buttons.forEach((current) => {
                    current.setAttribute("aria-pressed", String(current === button));
                });
                apply();
            });
        });

        search?.addEventListener("input", () => {
            state.search = search.value;
            apply();
        });

        clearButton?.addEventListener("click", () => {
            state.activeFilter = "all";
            state.search = "";
            if (search) search.value = "";
            buttons.forEach((button) => {
                button.setAttribute("aria-pressed", String(button.dataset.filter === "all"));
            });
            apply();
            search?.focus();
        });

        apply();
    }

    function productFromButton(button) {
        return {
            id: button.dataset.productId,
            name: button.dataset.productName,
            category: button.dataset.productCategory || "Sélection",
            price: button.dataset.productPrice ? Number(button.dataset.productPrice) : null,
            unit: button.dataset.productUnit || "",
            image: button.dataset.productImage || "",
            description: button.dataset.productDescription || ""
        };
    }

    function addToSelection(product) {
        const existing = state.items.find((item) => item.id === product.id);
        if (existing) {
            existing.quantity = Math.min((Number(existing.quantity) || 1) + 1, 20);
        } else {
            state.items.push({ ...product, quantity: 1 });
        }
        writeSelection();
        renderOrder();
        showToast(`${product.name} ajouté à votre sélection.`);
    }

    function initProductActions() {
        document.querySelectorAll("[data-add-product]").forEach((button) => {
            button.addEventListener("click", () => addToSelection(productFromButton(button)));
        });

        document.querySelectorAll("[data-quick-view]").forEach((button) => {
            button.addEventListener("click", () => showProductDialog(productFromButton(button)));
        });
    }

    function createOrderUi() {
        const wrapper = document.createElement("div");
        wrapper.innerHTML = `
            <div class="order-backdrop" data-order-backdrop></div>
            <aside class="order-drawer" data-order-drawer aria-hidden="true" aria-labelledby="order-title" role="dialog" aria-modal="true">
                <div class="order-drawer-header">
                    <div>
                        <h2 id="order-title">Ma sélection</h2>
                        <p>Préparez votre liste sans valider un achat en ligne.</p>
                    </div>
                    <button class="icon-button" type="button" data-order-close aria-label="Fermer la sélection">${icons.close}</button>
                </div>
                <div class="order-drawer-body" data-order-body></div>
                <div class="order-summary" data-order-summary></div>
            </aside>
            <button class="order-fab" type="button" data-order-open aria-label="Ouvrir ma sélection">${icons.bag}<span>Ma sélection</span><span class="order-count" data-order-count>0</span></button>
            <div class="toast-region" data-toast-region aria-live="polite" aria-atomic="true"></div>
        `;
        document.body.append(...wrapper.children);

        document.querySelectorAll("[data-order-open]").forEach((button) => button.addEventListener("click", openOrder));
        document.querySelector("[data-order-close]")?.addEventListener("click", closeOrder);
        document.querySelector("[data-order-backdrop]")?.addEventListener("click", closeOrder);

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") closeOrder();
        });
    }

    function openOrder() {
        const drawer = document.querySelector("[data-order-drawer]");
        const backdrop = document.querySelector("[data-order-backdrop]");
        if (!drawer || !backdrop) return;
        drawer.classList.add("is-open");
        drawer.setAttribute("aria-hidden", "false");
        backdrop.classList.add("is-open");
        document.body.classList.add("no-scroll");
        window.setTimeout(() => drawer.querySelector("[data-order-close]")?.focus(), 0);
    }

    function closeOrder() {
        const drawer = document.querySelector("[data-order-drawer]");
        const backdrop = document.querySelector("[data-order-backdrop]");
        if (!drawer || !backdrop || !drawer.classList.contains("is-open")) return;
        drawer.classList.remove("is-open");
        drawer.setAttribute("aria-hidden", "true");
        backdrop.classList.remove("is-open");
        document.body.classList.remove("no-scroll");
    }

    function changeQuantity(id, amount) {
        const item = state.items.find((entry) => entry.id === id);
        if (!item) return;
        item.quantity = Math.min(20, Math.max(0, (Number(item.quantity) || 1) + amount));
        state.items = state.items.filter((entry) => entry.quantity > 0);
        writeSelection();
        renderOrder();
    }

    function renderOrder() {
        const body = document.querySelector("[data-order-body]");
        const summary = document.querySelector("[data-order-summary]");
        const count = state.items.reduce((total, item) => total + (Number(item.quantity) || 1), 0);

        document.querySelectorAll("[data-order-count]").forEach((element) => {
            element.textContent = count;
        });

        const fab = document.querySelector(".order-fab");
        if (fab) {
            fab.classList.toggle("has-items", count > 0);
            window.setTimeout(() => fab.classList.remove("has-items"), 450);
        }

        if (!body || !summary) return;

        if (!state.items.length) {
            body.innerHTML = `
                <div class="order-empty">
                    <div class="order-empty-inner">
                        <span class="order-empty-icon">${icons.bag}</span>
                        <h3>Votre sélection est vide</h3>
                        <p>Ajoutez des cafés ou des douceurs pour préparer votre liste. Les coordonnées réelles seront utilisées avant publication.</p>
                        <a class="button button-primary button-sm" href="${document.body.dataset.assetPrefix || ""}pages/menu.html">Voir le catalogue</a>
                    </div>
                </div>
            `;
            summary.innerHTML = "";
            summary.hidden = true;
            return;
        }

        body.innerHTML = state.items.map((item) => `
            <article class="order-item">
                ${item.image ? `<img src="${escapeHtml(assetUrl(item.image))}" alt="">` : `<span class="order-empty-icon">${icons.bag}</span>`}
                <div>
                    <h3>${escapeHtml(item.name)}</h3>
                    <span class="order-item-meta">${item.price !== null && Number.isFinite(Number(item.price)) ? `${money(item.price)} ${escapeHtml(item.unit)}` : "Prix CAD à confirmer"}</span>
                    <div class="order-quantity" aria-label="Quantité de ${escapeHtml(item.name)}">
                        <button type="button" data-quantity-id="${escapeHtml(item.id)}" data-quantity-change="-1" aria-label="Réduire la quantité">${icons.minus}</button>
                        <span>${Number(item.quantity) || 1}</span>
                        <button type="button" data-quantity-id="${escapeHtml(item.id)}" data-quantity-change="1" aria-label="Augmenter la quantité">${icons.plus}</button>
                    </div>
                </div>
                <button class="order-remove" type="button" data-remove-item="${escapeHtml(item.id)}" aria-label="Retirer ${escapeHtml(item.name)}">${icons.trash}</button>
            </article>
        `).join("");

        const knownTotal = state.items.reduce((total, item) => {
            return item.price !== null && Number.isFinite(Number(item.price))
                ? total + Number(item.price) * (Number(item.quantity) || 1)
                : total;
        }, 0);
        const hasUnpriced = state.items.some((item) => item.price === null || !Number.isFinite(Number(item.price)));

        summary.hidden = false;
        summary.innerHTML = `
            <div class="order-total">
                <span>Montant connu</span>
                <strong>${money(knownTotal)}</strong>
            </div>
            <p class="order-total-note">${hasUnpriced ? "Des articles nécessitent un prix en dollars canadiens. " : ""}Ce panier est une liste de demande, pas une commande validée. Les coordonnées de contact sont de démonstration.</p>
            <a class="button button-primary" href="${assetUrl("pages/contact.html")}">${icons.arrow} Voir les contacts</a>
            <div class="order-secondary-actions">
                <button class="button button-outline" type="button" data-copy-selection>Copier ma liste</button>
                <button class="button button-outline" type="button" data-clear-selection>Tout effacer</button>
            </div>
        `;

        body.querySelectorAll("[data-quantity-id]").forEach((button) => {
            button.addEventListener("click", () => {
                changeQuantity(button.dataset.quantityId, Number(button.dataset.quantityChange));
            });
        });

        body.querySelectorAll("[data-remove-item]").forEach((button) => {
            button.addEventListener("click", () => {
                state.items = state.items.filter((item) => item.id !== button.dataset.removeItem);
                writeSelection();
                renderOrder();
            });
        });

        summary.querySelector("[data-copy-selection]")?.addEventListener("click", copySelection);
        summary.querySelector("[data-clear-selection]")?.addEventListener("click", () => {
            state.items = [];
            writeSelection();
            renderOrder();
            showToast("Votre sélection a été effacée.");
        });
    }

    async function copySelection() {
        const lines = state.items.map((item) => {
            const quantity = Number(item.quantity) || 1;
            const price = item.price !== null && Number.isFinite(Number(item.price))
                ? `${money(item.price)} ${item.unit}`.trim()
                : "tarif à confirmer";
            return `- ${quantity} × ${item.name} — ${price}`;
        });
        const text = `Bonjour, je souhaite connaître la disponibilité et le prix de :\n${lines.join("\n")}\n\nMerci.`;

        const copied = await copyText(text);
        showToast(copied ? "Votre liste est copiée." : "La copie automatique n'est pas disponible sur ce navigateur.");
    }

    function showProductDialog(product) {
        let dialog = document.querySelector(".product-dialog");
        if (!dialog) {
            dialog = document.createElement("dialog");
            dialog.className = "product-dialog";
            document.body.append(dialog);
        }

        dialog.innerHTML = `
            <button class="icon-button product-dialog-close" type="button" aria-label="Fermer le détail">${icons.close}</button>
            <div class="product-dialog-grid">
                <div class="product-dialog-image"><img src="${escapeHtml(assetUrl(product.image))}" alt="${escapeHtml(product.name)}"></div>
                <div class="product-dialog-content">
                    <span class="product-kicker">${escapeHtml(product.category)}</span>
                    <h2>${escapeHtml(product.name)}</h2>
                    <p>${escapeHtml(product.description)}</p>
                    <span class="product-dialog-price">${product.price !== null ? `${money(product.price)} ${escapeHtml(product.unit)}` : "Prix CAD et disponibilité à confirmer"}</span>
                    <button class="button button-primary" type="button" data-dialog-add>${icons.plus} Ajouter à ma sélection</button>
                    <p class="photo-note">Photo d'illustration réelle. Voir les crédits photo du site.</p>
                </div>
            </div>
        `;

        dialog.querySelector(".product-dialog-close")?.addEventListener("click", () => dialog.close());
        dialog.querySelector("[data-dialog-add]")?.addEventListener("click", () => {
            addToSelection(product);
            dialog.close();
            openOrder();
        });
        dialog.addEventListener("click", (event) => {
            const box = dialog.getBoundingClientRect();
            if (
                event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom
            ) {
                dialog.close();
            }
        }, { once: true });
        dialog.showModal();
    }

    function initContactForm() {
        const form = document.querySelector("[data-contact-form]");
        const status = document.querySelector("[data-form-status]");
        if (!form || !status) return;

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!form.reportValidity()) return;

            const values = new FormData(form);
            const subject = String(values.get("subject") || "Demande depuis le site");
            const body = [
                `Nom : ${values.get("name") || ""}`,
                `Email : ${values.get("email") || ""}`,
                "",
                String(values.get("message") || "")
            ].join("\n");
            const preview = `À : bonjour@brevano.example\nObjet : ${subject}\n\n${body}`;
            const previewArea = document.querySelector("[data-message-preview]");
            if (previewArea) {
                previewArea.value = preview;
                previewArea.hidden = false;
            }
            status.textContent = await copyText(preview)
                ? "Message de démonstration copié. Remplacez l'adresse avant tout envoi réel."
                : "Message préparé ci-dessous. La copie automatique est indisponible dans ce navigateur.";
        });
    }

    function initCopyActions() {
        document.querySelectorAll("[data-copy]").forEach((button) => {
            button.addEventListener("click", async () => {
                const value = button.dataset.copy;
                const copied = await copyText(value);
                showToast(copied ? "Adresse copiée dans le presse-papiers." : value);
            });
        });
    }

    function showToast(message) {
        const region = document.querySelector("[data-toast-region]");
        if (!region) return;
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.textContent = message;
        region.append(toast);
        window.setTimeout(() => toast.remove(), 3400);
    }

    function initYear() {
        document.querySelectorAll("[data-year]").forEach((element) => {
            element.textContent = new Date().getFullYear();
        });
    }

    function init() {
        createOrderUi();
        initNavigation();
        initReveal();
        initMenuFilters();
        initProductActions();
        initContactForm();
        initCopyActions();
        initYear();
        renderOrder();
        document.documentElement.classList.add("js-ready");
    }

    init();
})();
