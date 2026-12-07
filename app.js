"use strict";

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plain = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
const RARITIES = ["Uncommon", "Rare", "Super-Rare", "Legendary", "Token"];
let data;

function matches(text, q) {
  const hay = text.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

const uniq = (list) => [...new Set(list)].filter(Boolean).sort();

const SECTIONS = {
  cards: {
    title: "Cards",
    intro: "New and changed cards.",
    filters: () => [
      ["group", "New and changed", ["Rogue Heroes cards", "Changed cards"]],
      ["class", "All classes", uniq(data.cards.flatMap((c) => c.classes))],
      ["type", "All types", ["Fighter", "Trick", "Environment", "Superpower"].filter((t) => data.cards.some((c) => c.type === t))],
      ["rarity", "All rarities", RARITIES.filter((r) => data.cards.some((c) => c.rarity === r))],
      ["cost", "Any cost", ["0", "1", "2", "3", "4", "5", "6", "7+"]],
    ],
    draw: drawCards,
  },
  heroes: {
    title: "Heroes",
    intro: "",
    filters: () => [["side", "Plants and Zombies", ["Plants", "Zombies"]]],
    draw: drawHeroes,
  },
  relics: {
    title: "Relics",
    intro: "",
    filters: () => [
      ["side", "Plant and Zombie runs", ["Plant runs", "Zombie runs"]],
      ["kind", "All relics", ["Normal", "Elite", "Boss"]],
    ],
    draw: drawRelics,
  },
  bosses: {
    title: "Bosses",
    intro: "Boss rules get stronger each act. Beating a boss unlocks that Hero and gives you its relic for the rest of the run.",
    filters: () => [["run", "Plant and Zombie runs", ["Plant runs", "Zombie runs"]]],
    draw: (f, q) => drawFoes("bosses", f, q),
  },
  elites: {
    title: "Elites",
    intro: "Elite rules get stronger each act.",
    filters: () => [["run", "Plant and Zombie runs", ["Plant runs", "Zombie runs"]]],
    draw: (f, q) => drawFoes("elites", f, q),
  },
  events: {
    title: "Events",
    intro: "",
    filters: () => [],
    draw: drawEvents,
  },
};

function cardHtml(c) {
  const kind = [c.rarity !== c.type ? c.rarity : "", c.classes.join("/"), c.type].filter(Boolean).join(" ");
  const stats = [`<b>${c.cost}</b> Sun`];
  if (c.type === "Fighter") stats.push(`<b>${c.attack}</b> Strength`, `<b>${c.health}</b> Health`);
  return `<div class="card">
    <div class="art"><img src="img/cards/${c.id}.png" alt="" loading="lazy"></div>
    <div class="body">
      <h3>${esc(c.name)}${c.was ? '<span class="tag">Changed</span>' : ""}</h3>
      <div class="line">${esc(kind)}${c.tribes.length ? " · " + esc(c.tribes.join(" ")) : ""}</div>
      <div class="stats">${stats.join(" · ")}</div>
      ${c.text ? `<p class="text">${c.text}</p>` : ""}
      ${c.flavor ? `<p class="flavor">${c.flavor}</p>` : ""}
      ${c.was ? wasHtml(c) : ""}
    </div>
  </div>`;
}

function wasHtml(c) {
  const w = c.was, bits = [];
  if (w.name) bits.push(`Name: ${esc(w.name)}`);
  if (w.cost !== undefined) bits.push(`Cost: ${w.cost} Sun`);
  if (w.attack !== undefined || w.health !== undefined) bits.push(`Stats: ${w.attack ?? c.attack} Strength, ${w.health ?? c.health} Health`);
  if (w.rarity) bits.push(`Rarity: ${esc(w.rarity)}`);
  if (w.tribes) bits.push(`Tribes: ${esc(w.tribes.join(" "))}`);
  if (w.text !== undefined) bits.push(`Text: ${w.text || "none"}`);
  return `<details class="was"><summary>Before Rogue Heroes</summary>${bits.map((b) => `<p>${b}</p>`).join("")}</details>`;
}

function drawCards(f, q) {
  const list = data.cards.filter((c) =>
    (!f.group || c.group === f.group) &&
    (!f.class || c.classes.includes(f.class)) &&
    (!f.type || c.type === f.type) &&
    (!f.rarity || c.rarity === f.rarity) &&
    (!f.cost || (f.cost === "7+" ? c.cost >= 7 : c.cost === Number(f.cost))) &&
    matches([c.name, plain(c.text), c.tribes.join(" "), c.classes.join(" "), c.type, c.rarity].join(" "), q));
  list.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const groups = [["Rogue Heroes cards", list.filter((c) => !c.was)], ["Changed cards", list.filter((c) => c.was)]].filter((g) => g[1].length);
  return [`${list.length} of ${data.cards.length} cards`,
    groups.map(([t, items]) => `<h2>${t}</h2><div class="cards">${items.map(cardHtml).join("")}</div>`).join("")];
}

function powerHtml(p) {
  return `<div class="power"><img src="img/cards/${p.id}.png" alt="" loading="lazy">
    <div><b class="name">${esc(p.name)}${p.signature ? " (signature)" : ""}</b>${p.cost} Sun · ${p.text}</div></div>`;
}

function heroHtml(h) {
  const more = data.heroes[h.heroId] || { description: "", superpowers: [] };
  const where = h.side === "Plants" ? "a Zombie run" : "a Plant run";
  const get = h.unlock === "start" ? "You have this Hero from the start."
    : h.unlock === "first" ? (h.held ? "You can pick this Hero for your first run." : `You can pick this Hero for your first run, or beat it as a boss on ${where}.`)
    : h.held ? "This Hero can't be unlocked for now." : `Beat this Hero as a boss on ${where}.`;
  const relic = h.relic && !h.held ?` Beating it gives <a href="#relics?q=${encodeURIComponent(h.relic)}">${esc(h.relic)}</a> for the rest of that run.` : "";
  return `<div class="hero">
    <img src="img/heroes/${esc(h.heroId)}.png" alt="" loading="lazy">
    <div class="main">
      <h3>${esc(h.name)}</h3>
      <div class="line">${esc(h.side === "Plants" ? "Plant" : "Zombie")} Hero · ${esc(h.classes.join(" and "))}</div>
      ${more.description ? `<p class="desc">${more.description}</p>` : ""}
      <p class="get">${get}${relic}</p>
      <div class="powers">${more.superpowers.map(powerHtml).join("")}</div>
    </div>
  </div>`;
}

function drawHeroes(f, q) {
  const all = data.logic.heroes;
  const list = all.filter((h) => (!f.side || h.side === f.side) &&
    matches([h.name, h.classes.join(" "), h.relic, ...(data.heroes[h.heroId]?.superpowers || []).flatMap((p) => [p.name, plain(p.text)])].join(" "), q));
  const groups = [["Plant Heroes", list.filter((h) => h.side === "Plants")], ["Zombie Heroes", list.filter((h) => h.side === "Zombies")]].filter((g) => g[1].length);
  return [`${list.length} of ${all.length} Heroes`, groups.map(([t, items]) => `<h2>${t}</h2>${items.map(heroHtml).join("")}`).join("")];
}

function relicHtml(r) {
  const runs = r.side === "Both" ? "Plant and Zombie runs" : r.side === "Plants" ? "Plant runs" : "Zombie runs";
  const from = r.hero ? ` · from beating ${esc(r.hero)}` : "";
  const text = r.plant !== undefined && r.zombie !== undefined && r.plant !== r.zombie
    ? `<p><span class="side">Plants</span>${esc(r.plant)}</p><p><span class="side">Zombies</span>${esc(r.zombie)}</p>`
    : `<p>${esc(r.plant ?? r.zombie)}</p>`;
  return `<div class="row">
    <img src="img/relics/${esc(r.icon)}" alt="" loading="lazy">
    <div>
      <h3>${esc(r.name)}</h3>
      <div class="line">${esc(r.rarity)} · ${runs}${from}</div>
      ${text}    </div>
  </div>`;
}

function drawRelics(f, q) {
  const side = f.side === "Plant runs" ? "Plants" : f.side === "Zombie runs" ? "Zombies" : "";
  const isElite = (r) => r.kind === "Elite" || r.kind === "Legendary";
  const list = data.logic.relics.filter((r) =>
    (!side || r.side === side || r.side === "Both") &&
    (!f.kind || (f.kind === "Elite" ? isElite(r) : r.kind === f.kind)) &&
    matches([r.name, r.plant, r.zombie, r.hero, r.rarity].join(" "), q));
  const groups = [
    ["Relics", list.filter((r) => r.kind === "Normal")],
    ["Elite relics", list.filter(isElite)],
    ["Boss relics", list.filter((r) => r.kind === "Boss")],
  ].filter((g) => g[1].length);
  return [`${list.length} of ${data.logic.relics.length} relics`,
    groups.map(([t, items]) => `<h2>${t}</h2><div class="rows">${items.map(relicHtml).join("")}</div>`).join("")];
}

function foeHtml(x, kind) {
  const name = kind === "bosses" ? esc(x.hero) : `${esc(x.hero)}: ${esc(x.name)}`;
  const sub = kind === "bosses" ? `<div class="line">${esc(x.title)}</div>` : "";
  const rows = x.acts.map((a) => `<tr><th>${esc(a.label)}</th><td>${esc(a.text)}</td></tr>`).join("");
  const relic = x.relic ? `<p class="relic-note">Relic: <a href="#relics?q=${encodeURIComponent(x.relic)}">${esc(x.relic)}</a></p>` : "";
  return `<div class="foe">
    <img src="img/heroes/${esc(x.heroId)}.png" alt="" loading="lazy">
    <div class="main"><h3>${name}</h3>${sub}<table class="acts">${rows}</table>${relic}</div>
  </div>`;
}

function drawFoes(kind, f, q) {
  const all = data.logic[kind];
  const list = all.filter((x) => matches([x.hero, x.title, x.name, x.relic, ...x.acts.map((a) => a.text)].join(" "), q));
  const groups = [
    ["Plant runs", list.filter((x) => x.side === "Zombies")],
    ["Zombie runs", list.filter((x) => x.side === "Plants")],
  ].filter((g) => g[1].length && (!f.run || f.run === g[0]));
  const shown = groups.reduce((n, g) => n + g[1].length, 0);
  return [`${shown} of ${all.length} ${kind === "bosses" ? "bosses" : "Elites"}`,
    groups.map(([t, items]) => `<h2>${t}</h2>${items.map((x) => foeHtml(x, kind)).join("")}`).join("")];
}

function eventHtml(e) {
  const opts = e.options.map((o) => `<li><b>${esc(o.title)}:</b> ${esc(o.detail)}${o.needs ? ` <span class="needs">(needs ${esc(o.needs)})</span>` : ""}</li>`).join("");
  return `<div class="event">
    <img src="img/events/${e.id}.png" alt="" loading="lazy">
    <div><h3>${esc(e.name)}</h3><p class="story">${esc(e.story)}</p><ul>${opts}</ul></div>
  </div>`;
}

function drawEvents(f, q) {
  const all = data.logic.events;
  const list = all.filter((e) => matches([e.name, e.story, ...e.options.flatMap((o) => [o.title, o.detail])].join(" "), q));
  return [`${list.length} of ${all.length} events`, list.map(eventHtml).join("")];
}

function state() {
  const [tab, query] = location.hash.replace(/^#/, "").split("?");
  return { tab: SECTIONS[tab] ? tab : "cards", params: new URLSearchParams(query || "") };
}

function draw(full) {
  const { tab, params } = state();
  const sec = SECTIONS[tab];
  document.querySelectorAll(".bar nav a").forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (full) {
    document.title = sec.title + " - Rogue Heroes";
    $("#heading").textContent = sec.title;
    $("#intro").textContent = sec.intro;
    $("#q").value = params.get("q") || "";
    $("#filters").innerHTML = sec.filters().map(([key, label, opts]) =>
      `<select data-key="${key}" aria-label="${esc(label)}"><option value="">${esc(label)}</option>${opts.map((o) => `<option${params.get(key) === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`).join("");
  }
  const [count, html] = sec.draw(Object.fromEntries(params), params.get("q") || "");
  $("#count").textContent = count;
  $("#list").innerHTML = html || `<p class="empty">Nothing found.</p>`;
}

function update() {
  const params = new URLSearchParams();
  const q = $("#q").value.trim();
  if (q) params.set("q", q);
  document.querySelectorAll("#filters select").forEach((s) => { if (s.value) params.set(s.dataset.key, s.value); });
  const query = params.toString();
  history.replaceState(null, "", "#" + state().tab + (query ? "?" + query : ""));
  draw(false);
}

async function start() {
  try {
    const [cards, logic, heroes] = await Promise.all(["data/cards.json", "data/logic.json", "data/heroes.json"].map((u) =>
      fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); })));
    data = { cards, logic, heroes };
  } catch (e) {
    $("#list").innerHTML = `<p class="empty">Could not load the lists. The page has to be opened from a web server.</p>`;
    return;
  }
  $("#q").addEventListener("input", update);
  $("#filters").addEventListener("change", update);
  window.addEventListener("hashchange", () => { draw(true); window.scrollTo(0, 0); });
  draw(true);
}

start();
