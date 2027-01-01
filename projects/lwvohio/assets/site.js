/* League of Women Voters of Ohio: shared behavior. No network calls. See _build/README.md. */
(function () {
  "use strict";
  var root = document.documentElement;
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  /* home hero: one arrival, once the type is ready */
  var shown = false;
  function arrive() { if (shown) return; shown = true; requestAnimationFrame(function () { root.classList.add("ready"); }); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(arrive);
  setTimeout(arrive, 1500);

  /* ---------- menu ---------- */
  /* Without JS every Menu control is a plain link to the footer's site links. Here it becomes a button for the dialog. */
  var menu = document.getElementById("menu");
  var openers = document.querySelectorAll("[data-menu]");
  var closeBtn = document.getElementById("menu-close");
  var opener = null, closing = false;
  function sync(open) { each(openers, function (b) { b.setAttribute("aria-expanded", open ? "true" : "false"); }); root.classList.toggle("menu-open", open); }
  function openMenu(from) {
    if (menu.open) return;
    opener = from;
    menu.classList.remove("closing");
    if (menu.showModal) menu.showModal(); else menu.setAttribute("open", "");
    menu.scrollTop = 0;
    sync(true);
    closeBtn.focus();
  }
  function closeMenu(then) {
    if (!menu.open || closing) return;
    function done() {
      closing = false;
      menu.classList.remove("closing");
      if (menu.close) menu.close(); else menu.removeAttribute("open");
      sync(false);
      if (then) then(); else if (opener) opener.focus();
    }
    if (calm) { done(); return; }
    closing = true;
    menu.classList.add("closing");
    setTimeout(done, 240);
  }
  if (menu) {
    each(openers, function (b) {
      b.setAttribute("role", "button");
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-controls", "menu");
      b.addEventListener("click", function (e) { e.preventDefault(); openMenu(b); });
      b.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); openMenu(b); } });
    });
    closeBtn.addEventListener("click", function () { closeMenu(); });
    menu.addEventListener("cancel", function (e) { e.preventDefault(); closeMenu(); });
    menu.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeMenu(); return; }
      if (e.key !== "Tab") return;   /* keep focus inside: from the last link Tab goes to Close, and back */
      var f = Array.prototype.filter.call(menu.querySelectorAll("a[href], button"), function (el) { return el.offsetParent !== null; });
      var first = f[0], last = f[f.length - 1], at = document.activeElement;
      var i = f.indexOf(at);
      e.preventDefault();   /* the same order in every browser, and focus never leaves the menu */
      (e.shiftKey ? (i <= 0 ? last : f[i - 1]) : (i < 0 || at === last ? first : f[i + 1])).focus();
    });
    /* a menu link to a place on this same page closes the menu and goes there */
    each(menu.querySelectorAll("a[href]"), function (a) {
      a.addEventListener("click", function (e) {
        if (a.target === "_blank" || a.pathname !== location.pathname || a.host !== location.host) return;
        e.preventDefault();
        var id = a.hash.slice(1);
        closeMenu(function () {
          var t = id && document.getElementById(id);
          if (!t) { window.scrollTo(0, 0); if (opener) opener.focus(); return; }
          t.scrollIntoView();
          var f = t.querySelector("input");
          if (f && f.offsetParent !== null) f.focus({ preventScroll: true });
          else { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); }
        });
      });
    });
  }

  /* ---------- election period: a row with data-order-el="N" takes place N among its siblings (1 = first) ---------- */
  if (root.classList.contains("election")) {
    var movers = Array.prototype.slice.call(document.querySelectorAll("[data-order-el]"));
    movers.sort(function (a, b) { return a.getAttribute("data-order-el") - b.getAttribute("data-order-el"); });
    movers.forEach(function (el) { el._par = el.parentNode; el._par.removeChild(el); });
    movers.forEach(function (el) { var par = el._par, n = +el.getAttribute("data-order-el"); par.insertBefore(el, par.children[n - 1] || null); });
  }

  /* ---------- folds: open the one a link points into; open all of them for print ---------- */
  var folds = document.querySelectorAll("details.fold");
  function openTarget() {
    var t = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    var d = t && t.closest("details.fold");
    if (d && !d.open) { d.open = true; t.scrollIntoView(); }
  }
  if (folds.length) {
    openTarget();
    window.addEventListener("hashchange", openTarget);
    window.addEventListener("beforeprint", function () { each(folds, function (d) { d._was = d.open; d.open = true; }); });
    window.addEventListener("afterprint", function () { each(folds, function (d) { d.open = d._was; }); });
  }

  /* home page: the light bar slides in once the hero has gone */
  var bar = document.querySelector(".bar--home");
  var hero = document.querySelector(".hero");
  if (bar && hero && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { bar.classList.toggle("show", !en[0].isIntersecting); }, { rootMargin: "-80px 0px 0px 0px" }).observe(hero);
  }

  /* ---------- local League finder (home page and join page) ---------- */
  var input = document.getElementById("q");
  if (!input) return;
  var JOIN = "https://portal.lwv.org/membership?state=OH&league=0012E00001usO9WQAU&referral_source=League%20Website";
  /* the list is _build/leagues.json, written into the page by the finder partial */
  var data = document.getElementById("leagues");
  var LEAGUES = (data ? JSON.parse(data.textContent) : []).map(function (r) {
    var n = r[0].toLowerCase().replace(/-/g, " ").replace(/ (county|area)$/, "");
    return { name: r[0], full: "League of Women Voters of " + (/ Area$/.test(r[0]) ? "the " : "") + r[0], url: r[1], county: r[2], n: n, alt: n.replace(/^(greater|metro) /, "") };
  });
  var COUNTIES = ["Adams","Allen","Ashland","Ashtabula","Athens","Auglaize","Belmont","Brown","Butler","Carroll","Champaign","Clark","Clermont","Clinton","Columbiana","Coshocton","Crawford","Cuyahoga","Darke","Defiance","Delaware","Erie","Fairfield","Fayette","Franklin","Fulton","Gallia","Geauga","Greene","Guernsey","Hamilton","Hancock","Hardin","Harrison","Henry","Highland","Hocking","Holmes","Huron","Jackson","Jefferson","Knox","Lake","Lawrence","Licking","Logan","Lorain","Lucas","Madison","Mahoning","Marion","Medina","Meigs","Mercer","Miami","Monroe","Montgomery","Morgan","Morrow","Muskingum","Noble","Ottawa","Paulding","Perry","Pickaway","Pike","Portage","Preble","Putnam","Richland","Ross","Sandusky","Scioto","Seneca","Shelby","Stark","Summit","Trumbull","Tuscarawas","Union","Van Wert","Vinton","Warren","Washington","Wayne","Williams","Wood","Wyandot"];
  var STOP = { county: 1, city: 1, ohio: 1, oh: 1, area: 1 };
  var ARROW = '<svg aria-hidden="true" focusable="false"><use href="#ar"/></svg>';
  var NO_LEAGUE = "No local League close to you? Join us at the state level.";
  var NO_COUNTY = "Try the name of your county.";

  var form = document.getElementById("find-form");
  var box = document.getElementById("options");
  var found = document.getElementById("found");
  var live = document.getElementById("live");
  var phone = window.matchMedia("(max-width: 760px)");
  var list = [], active = -1, liveTimer = 0;

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", "options");

  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) {
    var w = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
    if (w.length > 1 && Object.keys(STOP).some(function (k) { return k.indexOf(w[w.length - 1]) === 0; })) w.pop();
    return w.filter(function (x) { return !STOP[x]; }).join(" ");
  }
  function pos(L, q) {
    for (var p = 0; p < L.n.length; p++) if ((p === 0 || L.n[p - 1] === " ") && L.n.startsWith(q, p)) return p;
    return -1;
  }
  function lev1(a, b) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    var i = 0, j = 0, d = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return false;
      if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
    }
    return d + (la - i) + (lb - j) <= 1;
  }
  function inCounty(c) { return LEAGUES.filter(function (L) { return L.county === c; }); }

  /* returns { kind: "rest" | "keep" | "none" | "unknown" | "list", list: [League] }
     "none": a real county with no League in it. "unknown": not a county or a League name. */
  function search(raw) {
    var q = norm(raw);
    if (!q) return { kind: "rest" };
    var saidCounty = /\bcounty\b/i.test(raw);
    var names = [];
    LEAGUES.forEach(function (L) { var p = pos(L, q); if (p >= 0) names.push({ L: L, p: p }); });
    var cands = COUNTIES.filter(function (c) { return c.toLowerCase().startsWith(q); });
    var exact = COUNTIES.filter(function (c) { return c.toLowerCase() === q; })[0];
    if (exact) cands = [exact];
    if (exact && saidCounty) {
      if (!inCounty(exact).length) return { kind: "none" };
      names = names.filter(function (m) { return m.L.county === exact; });
    }
    var out = names.sort(function (a, b) { return (a.p > 0) - (b.p > 0) || a.L.name.localeCompare(b.L.name); }).map(function (m) { return m.L; });
    if (q.length >= 3 || exact) {
      cands.forEach(function (c) { inCounty(c).forEach(function (L) { if (out.indexOf(L) < 0) out.push(L); }); });
    }
    if (!out.length) {
      if (cands.length === 1 && (q.length >= 3 || exact)) return { kind: "none" };
      if (cands.length) return { kind: "keep" };
      if (q.length >= 4) {
        out = LEAGUES.filter(function (L) {
          return lev1(q, L.n) || lev1(q, L.alt) || L.n.split(" ").some(function (w) { return w.length >= 4 && lev1(q, w); });
        });
        if (!out.length) {
          var nc = COUNTIES.filter(function (c) { return lev1(q, c.toLowerCase()); })[0];
          if (nc) return search(nc + " County");
        }
      }
      if (!out.length) return { kind: q.length >= 3 ? "unknown" : "keep" };
    }
    return { kind: "list", list: out };
  }

  function say(text) { clearTimeout(liveTimer); liveTimer = setTimeout(function () { live.textContent = text; }, 350); }
  function showFound(html) {
    found.innerHTML = html; found.hidden = false;
    found.classList.remove("fade"); void found.offsetWidth; found.classList.add("fade");
  }
  function closeList() {
    box.hidden = true; box.innerHTML = ""; list = []; active = -1;
    input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant");
  }
  function link(href, text) { return '<a class="go" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + " " + ARROW + "</a>"; }
  function choose(L) {
    closeList();
    input.value = L.name;
    if (!L.url) showFound('<p class="name">' + esc(L.full) + "</p>" + link(JOIN, "Join LWV Ohio"));
    else showFound(link(L.url, (/portal\.lwv\.org\/membership/.test(L.url) ? "Join the " : "Visit the ") + L.full));
    say(L.full);
  }
  function setActive(i) {
    var rows = box.children;
    if (!rows.length) return;
    active = (i + rows.length) % rows.length;
    each(rows, function (r, k) { r.setAttribute("aria-selected", k === active ? "true" : "false"); });
    input.setAttribute("aria-activedescendant", rows[active].id);
  }
  function render() {
    var v = search(input.value);
    found.hidden = true; found.innerHTML = "";
    if (v.kind === "list") {
      list = v.list.slice(0, phone.matches ? 4 : 5); active = -1;
      box.innerHTML = list.map(function (L, i) {
        return '<div role="option" id="opt-' + i + '" aria-selected="false" data-i="' + i + '"><span>' + esc(L.name) + "</span>" + ARROW + "</div>";
      }).join("");
      box.hidden = false;
      input.setAttribute("aria-expanded", "true"); input.removeAttribute("aria-activedescendant");
      say(list.map(function (L) { return L.name; }).join(", "));
      return;
    }
    closeList();
    if (v.kind === "none") { showFound('<p class="none">' + NO_LEAGUE + "</p>" + link(JOIN, "Join LWV Ohio")); say(NO_LEAGUE); }
    else if (v.kind === "unknown") { showFound('<p class="none">' + NO_COUNTY + "</p>"); say(NO_COUNTY); }
    else say("");
  }
  input.addEventListener("input", render);
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" && list.length) { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp" && list.length) { e.preventDefault(); setActive(active < 0 ? list.length - 1 : active - 1); }
    else if (e.key === "Escape") { if (!box.hidden) closeList(); else { input.value = ""; render(); } }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (list.length) choose(list[active < 0 ? 0 : active]);
  });
  box.addEventListener("mousedown", function (e) { e.preventDefault(); });
  box.addEventListener("click", function (e) {
    var row = e.target.closest("[role=option]");
    if (row) choose(list[+row.getAttribute("data-i")]);
  });
})();

/* ---------- the map of Leagues: the name of a dot, beside it ---------- */
(function () {
  var map = document.querySelector(".league-map");
  if (!map) return;
  var label = map.querySelector(".map-label");
  [].forEach.call(map.querySelectorAll("title"), function (t) { t.parentNode.removeChild(t); });
  function show(e) {
    var a = e.target.closest("a");
    if (!a) return;
    label.textContent = a.getAttribute("data-name");
    label.style.left = a.getAttribute("data-x") + "%";
    label.style.top = a.getAttribute("data-y") + "%";
    label.hidden = false;
  }
  function hide() { label.hidden = true; }
  /* a name in the list and its dot answer each other */
  var names = document.getElementById("league-names");
  function pair(el, on) {
    var n = el.getAttribute("data-name"), dot, item;
    [].forEach.call(map.querySelectorAll("a"), function (a) { if (a.getAttribute("data-name") === n) dot = a; });
    if (names) [].forEach.call(names.querySelectorAll("a"), function (a) { if (a.getAttribute("data-name") === n) item = a; });
    if (dot) dot.classList.toggle("on", on);
    if (item) item.classList.toggle("on", on);
    return dot;
  }
  function over(e) { var a = e.target.closest("a"); if (a) pair(a, true); }
  function out(e) { var a = e.target.closest("a"); if (a) pair(a, false); }
  ["mouseover", "focusin"].forEach(function (t) { map.addEventListener(t, over); });
  ["mouseout", "focusout"].forEach(function (t) { map.addEventListener(t, out); });
  if (names) {
    ["mouseover", "focusin"].forEach(function (t) { names.addEventListener(t, function (e) {
      var a = e.target.closest("a"), dot = a && pair(a, true);
      if (dot) show({ target: dot });
    }); });
    ["mouseout", "focusout"].forEach(function (t) { names.addEventListener(t, function (e) { out(e); hide(); }); });
    /* on a phone the list starts short */
    var more = document.querySelector(".names-more"), small = window.matchMedia("(max-width: 760px)");
    if (more && small.matches) {
      names.classList.add("short"); more.hidden = false;
      more.addEventListener("click", function () { names.classList.remove("short"); more.hidden = true; var f = names.querySelectorAll("a")[6]; if (f) f.focus(); });
    }
  }
  map.addEventListener("mouseover", show);
  map.addEventListener("focusin", show);
  map.addEventListener("mouseout", hide);
  map.addEventListener("focusout", hide);
})();
