const form = document.getElementById("search-form");
const input = document.getElementById("url");
const button = document.getElementById("submit");
const result = document.getElementById("result");

const CONFIDENCE = {
  sure: { label: "Sûr", css: "sure" },
  probable: { label: "Probable", css: "probable" },
  uncertain: { label: "Incertain", css: "uncertain" },
};

// Build DOM nodes safely: every value from the server is set as text, never as HTML.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

function show(...nodes) {
  result.replaceChildren(...nodes);
  result.hidden = false;
}

function renderVideo(video) {
  if (!video) return null;
  const thumb = video.thumbnail
    ? el("img", { src: video.thumbnail, alt: "", loading: "lazy", referrerpolicy: "no-referrer" })
    : null;
  return el("div", { class: "video" },
    thumb,
    el("div", {},
      el("div", { class: "author" }, video.author ? `@${video.author}` : "Vidéo TikTok"),
      el("p", { class: "caption" }, video.caption || "(pas de légende)"),
    ),
  );
}

function renderResult(data) {
  const conf = CONFIDENCE[data.confidence] ?? CONFIDENCE.uncertain;
  const nodes = [renderVideo(data.video)];

  nodes.push(el("span", { class: `badge ${conf.css}` }, `Confiance : ${conf.label}`));

  if (data.place) {
    nodes.push(el("p", { class: "place-name" }, data.place.name));
    if (data.place.address) nodes.push(el("p", { class: "place-address" }, data.place.address));
    const links = el("div", { class: "links" });
    if (data.place.googleMapsUrl) {
      links.append(el("a", { href: data.place.googleMapsUrl, target: "_blank", rel: "noopener" }, "Ouvrir dans Google Maps"));
    }
    if (data.place.osmUrl) {
      links.append(el("a", { href: data.place.osmUrl, target: "_blank", rel: "noopener" }, "Voir sur OpenStreetMap"));
    }
    nodes.push(links);
  } else {
    nodes.push(el("p", { class: "place-name" }, "Lieu introuvable"));
    nodes.push(el("p", { class: "place-address" },
      "La légende ne donne pas assez d'indices pour localiser cette vidéo."));
  }

  if (data.clues?.length) {
    nodes.push(el("h2", {}, "Indices trouvés"));
    nodes.push(el("ul", { class: "clues" }, ...data.clues.map((c) => el("li", {}, c))));
  }

  if (data.alternatives?.length) {
    nodes.push(el("h2", {}, "Autres pistes"));
    nodes.push(el("ul", { class: "others" },
      ...data.alternatives.map((a) => el("li", {}, a.address ? `${a.name} — ${a.address}` : a.name))));
  }

  show(...nodes.filter(Boolean));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = input.value.trim();
  if (!url) return;

  button.disabled = true;
  show(el("p", { class: "message" }, el("span", { class: "loader" }), "Analyse de la vidéo…"));

  try {
    const res = await fetch(`/api/search?url=${encodeURIComponent(url)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
    renderResult(data);
  } catch (err) {
    show(el("p", { class: "message error" }, err.message || "Une erreur est survenue."));
  } finally {
    button.disabled = false;
  }
});
