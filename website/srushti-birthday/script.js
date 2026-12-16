(function () {
    const datetxt = "7 december";
    const charArrDate = datetxt.split('');
    let currentIndex = 0;

    const dateOfBirthBox = document.querySelector(".date__of__birth");
    const dateSpan = document.querySelector(".date__of__birth span");

    function createStarIcon() {
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("class", "fa-star");
        svg.setAttribute("viewBox", "0 0 576 512");
        svg.setAttribute("fill", "currentColor");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(ns, "path");
        path.setAttribute(
            "d",
            "M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z"
        );
        svg.appendChild(path);
        return svg;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (dateOfBirthBox && dateSpan) {
        if (reducedMotion) {
            dateSpan.textContent = datetxt;
            dateOfBirthBox.prepend(createStarIcon());
            dateOfBirthBox.appendChild(createStarIcon());
        } else {
            setTimeout(function () {
                const timeDatetxt = setInterval(function () {
                    if (currentIndex < charArrDate.length) {
                        dateSpan.textContent += charArrDate[currentIndex];
                        currentIndex++;
                    } else {
                        dateOfBirthBox.prepend(createStarIcon());
                        dateOfBirthBox.appendChild(createStarIcon());
                        clearInterval(timeDatetxt);
                    }
                }, 100);
            }, 12000);
        }
    }

    const btnLetter = document.getElementById("btn__letter");
    const mailBox = document.querySelector(".mail");
    const boxMail = document.querySelector(".boxMail");
    const boxMailContainer = document.querySelector(".boxMail-container");
    const closeBtn = document.querySelector(".close-mail");

    function openCardModal() {
        if (mailBox) mailBox.classList.add("active");
        if (boxMail) {
            boxMail.classList.add("active");
            boxMail.setAttribute("aria-hidden", "false");
            void boxMail.offsetHeight;
        }
        if (btnLetter) btnLetter.setAttribute("aria-expanded", "true");
        if (boxMailContainer) {
            boxMailContainer.focus();
            requestAnimationFrame(function () {
                if (boxMail && boxMail.classList.contains("active") && document.activeElement !== boxMailContainer) {
                    boxMailContainer.focus();
                }
            });
        }
    }

    function closeCardModal() {
        if (mailBox) mailBox.classList.remove("active");
        if (boxMail) {
            boxMail.classList.remove("active");
            boxMail.setAttribute("aria-hidden", "true");
        }
        if (boxMailContainer) {
            boxMailContainer.classList.remove("is-open");
            boxMailContainer.setAttribute("aria-expanded", "false");
        }
        if (btnLetter) {
            btnLetter.setAttribute("aria-expanded", "false");
            btnLetter.focus();
        }
    }

    function toggleCardOpen() {
        if (!boxMailContainer) return;
        const isOpen = boxMailContainer.classList.toggle("is-open");
        boxMailContainer.setAttribute("aria-expanded", String(isOpen));
    }

    if (btnLetter) {
        btnLetter.addEventListener("click", openCardModal);
    }

    if (boxMailContainer) {
        boxMailContainer.addEventListener("click", toggleCardOpen);
        boxMailContainer.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleCardOpen();
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener("click", closeCardModal);
    }

    if (boxMail) {
        boxMail.addEventListener("click", function (e) {
            if (e.target === boxMail) {
                closeCardModal();
            }
        });
    }

    document.addEventListener("keydown", function (e) {
        if (!boxMail || !boxMail.classList.contains("active")) return;
        if (e.key === "Escape") {
            closeCardModal();
            return;
        }
        if (e.key === "Tab") {
            const focusables = [closeBtn, boxMailContainer].filter(Boolean);
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || focusables.indexOf(document.activeElement) === -1) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (document.activeElement === last || focusables.indexOf(document.activeElement) === -1) {
                    e.preventDefault();
                    first.focus();
                }
            }
        }
    });
})();
