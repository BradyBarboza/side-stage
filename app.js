import { databaseURL } from "./config.js";

const browse = document.querySelector("#browse");
const detail = document.querySelector("#detail");
const feature = document.querySelector("#feature");
const edition = document.querySelector("#edition");
const filters = document.querySelector("#filters");
const list = document.querySelector("#results");
const count = document.querySelector("#count");
const connection = document.querySelector("#connection");
const demo = !databaseURL || new URLSearchParams(location.search).get("demo") === "1";

const shortDay = new Intl.DateTimeFormat("en-CA", { weekday: "short", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-CA", { month: "short", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC"
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric", minute: "2-digit", timeZone: "UTC"
});
const priceFormat = new Intl.NumberFormat("en-CA", {
  style: "currency", currency: "CAD", maximumFractionDigits: 2, minimumFractionDigits: 0
});

let guide = null;
let returning = null;
let previousRoute = readRoute();
let unsubscribe;

function element(tag, classes, content = "") {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  node.textContent = content;
  return node;
}

function line(...parts) {
  return parts.filter(Boolean).join("  ·  ");
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function dateFrom(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function showTime(value) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return "Time TBA";
  return timeFormat.format(new Date("2000-01-01T" + value + ":00Z"));
}

function showPrice(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "Price TBA";
  return value === 0 ? "Free" : priceFormat.format(value);
}

function readRoute() {
  const params = new URLSearchParams(location.hash.slice(1));
  return { genre: params.get("genre") || "", show: params.get("show") || "" };
}

function routeLink(genre = "", show = "") {
  const params = new URLSearchParams();
  if (genre) params.set("genre", genre);
  if (show) params.set("show", show);
  const hash = params.toString();
  return location.pathname + location.search + (hash ? "#" + hash : "");
}

function showLink(label, classes, genre, show = "") {
  const link = element("a", classes, label);
  link.href = routeLink(genre, show);
  link.dataset.route = "";
  return link;
}

function message(title, body) {
  const box = element("div", "message");
  box.append(element("h3", "", title), element("p", "", body));
  return box;
}

// Turn the database records into a list sorted by date and time.
function readGuide(data) {
  const incoming = data && typeof data === "object" ? data : {};
  const records = incoming.shows && typeof incoming.shows === "object" ? incoming.shows : {};
  const shows = Object.entries(records)
    .filter(([, show]) => show && cleanText(show.title))
    .map(([id, show]) => ({
      id,
      title: cleanText(show.title),
      featureTitle: cleanText(show.featureTitle),
      genre: cleanText(show.genre) || "Other",
      date: dateFrom(show.date),
      time: cleanText(show.time),
      venue: cleanText(show.venue) || "Venue TBA",
      area: cleanText(show.area),
      price: showPrice(show.price),
      status: cleanText(show.status),
      age: cleanText(show.age),
      description: cleanText(show.description),
      poster: show.poster,
    }))
    .sort((a, b) =>
      (a.date?.valueOf() ?? Infinity) - (b.date?.valueOf() ?? Infinity) ||
      (a.time || "99:99").localeCompare(b.time || "99:99") ||
      a.title.localeCompare(b.title)
    );
  const savedGenres = Array.isArray(incoming.genres) ? incoming.genres.map(cleanText).filter(Boolean) : [];
  const genres = [...new Set([...savedGenres, ...shows.map(show => show.genre)])];
  const featured = shows.find(show => show.id === incoming.featuredId) || shows[0];
  return { start: dateFrom(incoming.startDate), end: dateFrom(incoming.endDate), shows, genres, featured };
}

function editionText(start, end) {
  if (!start) return "Toronto";
  const lastDay = end && end > start;
  const sameMonth = lastDay && start.getUTCMonth() === end.getUTCMonth() &&
    start.getUTCFullYear() === end.getUTCFullYear();
  if (sameMonth) return month.format(start) + " " + start.getUTCDate() + "–" + end.getUTCDate() + "  /  Toronto";
  return shortDate.format(start) + (lastDay ? "–" + shortDate.format(end) : "") + "  /  Toronto";
}

function renderFeature(genre) {
  feature.replaceChildren();
  const pick = guide.featured;
  feature.hidden = !pick;
  if (!pick) return;
  const heading = element("div", "mono feature-top");
  heading.append(
    element("span", "", "This week’s pick"),
    element("span", "", pick.date ? shortDay.format(pick.date) + " / " + shortDate.format(pick.date) : "Date TBA")
  );
  feature.append(
    heading,
    element("h2", "feature-title", pick.featureTitle || pick.title),
    element("p", "feature-meta", line(pick.venue, showTime(pick.time))),
    showLink("Show details", "control control-dark", genre, pick.id)
  );
}

// Keep a text poster behind the image so a broken link still has a fallback.
function makePoster(show, full = false) {
  const poster = element("div", full ? "poster detail-poster" : "poster");
  poster.setAttribute("aria-hidden", "true");
  const art = show.poster && typeof show.poster === "object" ? show.poster : {};
  const lines = Array.isArray(art.lines) ? art.lines.map(cleanText).filter(Boolean).slice(0, 2) : [];
  const title = element("div", "poster-name");
  poster.append(element("div", "mono poster-label", show.genre), title);
  if (lines.length) {
    poster.dataset.tone = cleanText(art.tone);
    title.append(...lines.map(text => element("span", "", text)));
  } else {
    poster.classList.add("poster-empty");
    title.textContent = "No poster";
  }
  if (full && lines.length && show.date) {
    poster.append(element("div", "mono poster-caption", shortDate.format(show.date) + "  /  Toronto"));
  }
  const imageURL = cleanText(art.url);
  if (imageURL.startsWith("https://")) {
    const image = document.createElement("img");
    image.alt = "";
    image.loading = full ? "eager" : "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = imageURL;
    poster.append(image);
  }
  return poster;
}

function makeCard(show, genre) {
  const card = showLink("", "show", genre, show.id);
  card.dataset.show = show.id;
  const date = element("div", "show-date");
  if (show.date) {
    date.append(
      element("span", "mono show-day", shortDay.format(show.date)),
      element("span", "date-number", String(show.date.getUTCDate()))
    );
  } else {
    date.append(element("span", "mono", "Date TBA"));
  }
  const info = element("div", "show-info");
  info.append(
    element("p", "genre mono", show.genre),
    element("h3", "show-title", show.title),
    element("p", "show-meta", line(show.venue, showTime(show.time))),
    element("p", show.status === "Few left" ? "mono price price-low" : "mono price", line(show.status, show.price))
  );
  card.append(date, makePoster(show), info);
  return card;
}

function renderList(genre) {
  const shown = genre ? guide.shows.filter(show => show.genre === genre) : guide.shows;
  const genreNames = [...guide.genres];
  if (genre && !genreNames.includes(genre)) genreNames.push(genre);
  count.textContent = shown.length + (shown.length === 1 ? " show" : " shows");
  filters.replaceChildren();
  for (const name of ["", ...genreNames]) {
    const control = element("button", "control", name || "All shows");
    control.type = "button";
    control.dataset.genre = name;
    control.setAttribute("aria-pressed", String(name === genre));
    filters.append(control);
  }
  filters.hidden = false;
  if (shown.length) {
    const cards = element("div", "cards");
    cards.append(...shown.map(show => makeCard(show, genre)));
    list.replaceChildren(cards);
  } else {
    const empty = message(
      "No shows found",
      genre ? "Try another genre to see more shows." : "Check back later for new shows."
    );
    if (genre) empty.append(showLink("See all shows", "control control-active", ""));
    list.replaceChildren(empty);
  }
}

function renderDetail(id, genre) {
  const show = guide.shows.find(record => record.id === id);
  const back = showLink("Back to shows", "control back", genre);
  if (!show) {
    const missing = message("Show unavailable", "This listing may have changed.");
    missing.firstElementChild.id = "detail-title";
    missing.firstElementChild.tabIndex = -1;
    detail.replaceChildren(back, missing);
    return;
  }
  const grid = element("div", "detail-grid");
  const copy = element("div", "detail-copy");
  const title = element("h1", "", show.title);
  title.id = "detail-title";
  title.tabIndex = -1;
  copy.append(
    element("p", "mono genre", show.genre),
    title,
    element("p", "detail-date", line(show.date ? fullDate.format(show.date) : "Date TBA", showTime(show.time))),
    element("p", "detail-text", line(show.venue, show.area))
  );
  if (show.description) copy.append(element("p", "detail-text", show.description));
  const facts = element("div", "detail-facts");
  facts.append(element("span", "price-tag", show.price));
  if (show.status || show.age) facts.append(element("span", "mono", line(show.status, show.age)));
  copy.append(facts);
  grid.append(makePoster(show, true), copy);
  detail.replaceChildren(back, grid);
}

function render() {
  if (!guide) return;
  const { genre, show } = readRoute();
  edition.textContent = editionText(guide.start, guide.end);
  browse.hidden = Boolean(show);
  detail.hidden = !show;
  if (show) {
    renderDetail(show, genre);
  } else {
    renderFeature(genre);
    renderList(genre);
  }
}

function moveToRoute() {
  const route = readRoute();
  const changedScreen = previousRoute.show !== route.show;
  if (previousRoute.show && !route.show && returning) {
    render();
    const link = [...browse.querySelectorAll("[data-route]")].find(node =>
      returning.fromFeature ? node.closest("#feature") : node.dataset.show === previousRoute.show
    );
    (link || browse.querySelector("#shows-title")).focus({ preventScroll: true });
    window.scrollTo(0, returning.scrollY);
    returning = null;
  } else {
    render();
    if (changedScreen) {
      window.scrollTo(0, 0);
      (document.querySelector("#detail-title") || document.querySelector("#main")).focus({ preventScroll: true });
    }
  }
  previousRoute = route;
}

filters.addEventListener("click", event => {
  const control = event.target.closest("[data-genre]");
  if (!control) return;
  const genre = control.dataset.genre;
  history.replaceState(null, "", routeLink(genre));
  moveToRoute();
  [...filters.children].find(button => button.dataset.genre === genre)?.focus({ preventScroll: true });
});

document.addEventListener("click", event => {
  const link = event.target.closest("[data-route]");
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const url = new URL(link.href);
  const next = new URLSearchParams(url.hash.slice(1));
  if (next.has("show")) {
    returning = { scrollY: window.scrollY, fromFeature: Boolean(link.closest("#feature")) };
  }
  if (url.href !== location.href) history.pushState(null, "", url);
  moveToRoute();
  if (!next.has("show") && link.closest(".message")) {
    filters.firstElementChild?.focus();
  }
});
window.addEventListener("popstate", moveToRoute);
document.querySelector("#home-link").href = routeLink();

function setConnection(text) {
  connection.textContent = text;
}

function receive(data) {
  const focused = document.activeElement;
  const focusedGenre = focused?.dataset.genre;
  const detailFocused = focused?.id === "detail-title";
  guide = readGuide(data);
  setConnection(demo ? "Showing sample listings." : "");
  render();
  if (focusedGenre !== undefined) {
    [...filters.children].find(button => button.dataset.genre === focusedGenre)?.focus({ preventScroll: true });
  } else if (detailFocused || (readRoute().show && focused === document.body)) {
    document.querySelector("#detail-title")?.focus({ preventScroll: true });
  }
}

function loadError() {
  setConnection(guide ? "Can’t refresh shows right now." : "");
  if (guide) return;
  const error = message("Couldn’t load the shows", "Check your connection and try again.");
  const retry = element("button", "control control-active", "Try again");
  retry.type = "button";
  retry.addEventListener("click", load);
  error.append(retry);
  list.replaceChildren(error);
}

async function load() {
  setConnection("Loading shows…");
  list.replaceChildren();
  unsubscribe?.();
  try {
    if (demo) {
      const response = await fetch("./data/side-stage.json");
      if (!response.ok) throw new Error("Could not open the sample listings.");
      receive((await response.json()).guide);
      return;
    }
    // Listen to the guide so new shows and ticket changes show up right away.
    const [{ initializeApp, getApps }, { getDatabase, ref, onValue }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js"),
    ]);
    const app = getApps()[0] || initializeApp({ databaseURL });
    unsubscribe = onValue(ref(getDatabase(app), "guide"), snapshot => receive(snapshot.val()), loadError);
  } catch {
    loadError();
  }
}
load();
