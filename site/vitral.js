import { $, el, percent } from "./dom.js";

// Vitral: a coluna escolhida mostra a foto de onde a paleta saiu.
const photos = JSON.parse($("photos").textContent);
const pick = $("pick");
let shown = -1;
let photoTimer;
let near = false; // o vitral está perto de aparecer?

/** Mostra a miniatura na hora e a foto nítida quando a escolha para de mudar. */
function hangPhoto() {
  if (!near) return;
  const { style } = $("photo");
  const thumbs = "url(fotos/miniaturas.webp)";
  style.backgroundImage = `none, ${thumbs}`;
  clearTimeout(photoTimer);
  photoTimer = setTimeout(() => {
    style.backgroundImage = `url(fotos/${photos[shown].id}.webp), ${thumbs}`;
  }, 90);
}

function choose(index) {
  if (index === shown) return;
  shown = index;
  const { author, url, palette } = photos[index];
  hangPhoto();
  pick.value = index;
  pick.setAttribute("aria-valuetext", `Foto ${index + 1}, de ${author}`);
  $("marker").style.left = `${index}%`;
  $("photo").style.backgroundPosition =
    `center, ${((index % 10) / 9) * 100}% ${(Math.floor(index / 10) / 9) * 100}%`;
  $("photo").ariaLabel = `Foto ${index + 1}, de ${author}`;
  $("credit").replaceChildren(
    `Foto ${index + 1} de ${photos.length}, por `,
    el("a", { href: url, textContent: author }),
  );
  $("mix").replaceChildren(
    ...palette.map(([hex, share]) => el("span", { style: `background:${hex};flex-grow:${share}` })),
  );
  $("mixcolors").replaceChildren(
    ...palette.map(([hex, share]) =>
      el("li", {}, el("i", { style: `background:${hex}` }), el("strong", { textContent: hex }),
        el("span", { textContent: percent(share) })),
    ),
  );
}

/** Liga os controles e mostra a primeira foto. */
export function setUpVitral() {
  pick.addEventListener("input", () => choose(pick.valueAsNumber));
  pick.addEventListener("pointermove", ({ pointerType, offsetX }) => {
    if (pointerType !== "mouse") return;
    const column = Math.floor((offsetX / pick.clientWidth) * photos.length);
    choose(Math.min(photos.length - 1, Math.max(0, column)));
  });
  choose(pick.valueAsNumber);

  const loader = new IntersectionObserver(
    ([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      near = true;
      hangPhoto();
      loader.disconnect();
    },
    { rootMargin: "800px" },
  );
  loader.observe($("photo"));
}
