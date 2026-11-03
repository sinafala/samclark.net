/* ============================================================================
   bib-filter.js  —  samclark.net
   ============================================================================
   Search and filters for the bibliography (site/pages/bibliography.shtml).
   The entries themselves are generated from SamClark.bib by
   maintenance/py/build-bibliography.py; this script only filters them.

   Progressive enhancement: the page is complete without this file. The
   script only reveals the controls and hides the entries that do not match;
   it never rewrites, reorders or creates entries, so bibliography.shtml stays
   the one source of the bibliography.

   Page contract
   -------------
     * Entries are <p class="bibliography"> children of #beginning, grouped
       under <h2 class="bib-year" id="year-YYYY"> (or id="software" /
       id="data") and <h3 class="bib"> section headings.
     * Type   = the h3 heading, matched by TYPE_BY_HEADING below; in the
                Software and Data sections, the h2 id. An entry's own
                data-type attribute overrides both (the 2025 thesis that sits
                under "Working Papers/Theses/Etc." has data-type="thesis").
     * Topics = the space-separated keys in the entry's data-topics
                attribute, from TOPICS below. An entry may have several.
     * Year   = the h2 year; in Software and Data, the first "(YYYY" in the
                entry's text.
     * Controls (markup in bibliography.shtml): #bibfilter-toggle,
       #bibfilter-hdr, #bibfilter-panel, #bibfilter-q, #bibfilter-y0,
       #bibfilter-y1, #bibfilter-types, #bibfilter-topics, #bibfilter-count.

   Matching
   --------
   An entry is shown when it passes every active filter: the search box (all
   words, ignoring case and accents), the year range, the type chips and the
   topic chips. Within the type chips, and within the topic chips, any
   selected chip will do. No chip selected means no filter on that row.

   The state lives in the query string - ?q=...&y0=...&y1=...&type=...&topic=...
   with comma-separated lists - so a link such as
   /site/pages/bibliography.shtml?type=software opens the page filtered.
   Anchors (#year-2024, #rda, ...) work as before; jumping to an entry the
   filters hide (Index picker, a link, the URL) clears the filters first.

   Maintenance
   -----------
     * New entry: give its <p> a data-topics attribute with keys from TOPICS.
     * New topic: add [key, chip label, tooltip] to TOPICS, then use the key.
     * New heading wording: add a TYPE_BY_HEADING pattern. An unmatched
       heading is reported in the browser console and filed as "Other".
   ============================================================================ */

(function () {
  "use strict";

  // [key, chip label] in chip order. A chip appears only if some entry has the type.
  var TYPES = [
    ["article", "Articles"], ["chapter", "Book chapters"], ["conference", "Conference"],
    ["working", "Working papers"],
    ["report", "Reports"], ["thesis", "Theses"], ["milestone", "Milestones"],
    ["software", "Software"], ["data", "Data"], ["other", "Other"]
  ];

  // h3 heading text -> type; first match wins, so "Working Papers/Theses/Etc." is "working".
  var TYPE_BY_HEADING = [
    [/^articles/i, "article"], [/chapter/i, "chapter"], [/conference/i, "conference"],
    [/^working papers/i, "working"],
    [/report/i, "report"], [/milestone/i, "milestone"], [/^phd|thes[ie]s/i, "thesis"]
  ];

  // [key used in data-topics, chip label, tooltip] in chip order.
  var TOPICS = [
    ["va",    "Verbal autopsy",        "Verbal autopsy and cause-of-death assignment"],
    ["mort",  "Mortality models",      "Mortality models, model life tables and forecasting"],
    ["pop",   "Population estimation", "Population reconstruction, fertility, projection"],
    ["stats", "Statistical methods",   "New or adapted statistical models and estimation methods"],
    ["sae",   "Small-area & surveys",  "Small-area and survey estimation, incl. COVID prevalence"],
    ["child", "Child mortality",       "Child and maternal mortality"],
    ["hiv",   "HIV/AIDS",              "HIV/AIDS epidemiology and demography"],
    ["aging", "Population aging",      "Older adults and population aging"],
    ["hdss",  "Surveillance & data",   "Population surveillance (HDSS, INDEPTH) and data systems"],
    ["rsa",   "Rural South Africa",    "Health and social change in rural South Africa"]
  ];

  function $(id) { return document.getElementById("bibfilter-" + id); }

  // lower case, no accents, &nbsp; as a space
  function norm(s) {
    return String(s).replace(/\u00a0/g, " ").toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  // a year limit is a positive whole number; anything else means no limit
  function cleanYear(v) { var n = parseInt(v, 10); return n > 0 ? String(n) : ""; }

  function keysOf(defs) { return defs.map(function (d) { return d[0]; }); }

  function init() {
    var root = document.getElementById("beginning");
    var hdr = $("hdr"), panel = $("panel"), toggle = $("toggle"), count = $("count");
    if (!root || !hdr || !panel || !toggle || !count) return;

    var TOPIC_KEYS = keysOf(TOPICS), TYPE_KEYS = keysOf(TYPES);

    // ---- read the page: entries, and the h2/h3 blocks that hold them -------------------
    var entries = [], blocks = [], sec = null, grp = null;
    Array.prototype.forEach.call(root.children, function (el) {
      if (el.matches("h2.bib-year")) {
        var m = /^year-(\d{4})$/.exec(el.id);
        sec = {el: el, year: m ? +m[1] : null, kind: m ? null : el.id, items: []};
        grp = null;
        blocks.push(sec);
      } else if (el.matches("h3.bib")) {
        var heading = el.textContent.trim(), type = "other";
        for (var i = 0; i < TYPE_BY_HEADING.length; i++) {
          if (TYPE_BY_HEADING[i][0].test(heading)) { type = TYPE_BY_HEADING[i][1]; break; }
        }
        if (type === "other") console.warn("bib-filter: no type for heading \"" + heading + "\"");
        grp = {el: el, type: type, items: []};
        blocks.push(grp);
      } else if (el.matches("p.bibliography")) {
        var text = el.textContent, year = sec ? sec.year : null;
        if (year == null) { var y = /\((\d{4})/.exec(text); year = y ? +y[1] : null; }
        var topics = (el.getAttribute("data-topics") || "").split(/\s+/).filter(Boolean);
        topics.forEach(function (t) {
          if (TOPIC_KEYS.indexOf(t) < 0) {
            console.warn("bib-filter: unknown topic \"" + t + "\"", el);
          }
        });
        var e = {
          el: el, year: year, topics: topics, text: norm(text), on: true,
          type: el.getAttribute("data-type") || (sec && sec.kind) || (grp && grp.type) || "other"
        };
        if (TYPE_KEYS.indexOf(e.type) < 0) e.type = "other";
        entries.push(e);
        if (sec) sec.items.push(e);
        if (grp) grp.items.push(e);
      }
    });
    if (!entries.length) return;

    // ---- state, and the query string that mirrors it ------------------------------------
    var st = {q: "", y0: "", y1: "", types: [], topics: []};

    function listParam(v, keys) {
      return (v || "").split(",").map(function (s) { return s.trim(); })
        .filter(function (k, i, a) { return keys.indexOf(k) >= 0 && a.indexOf(k) === i; });
    }

    function readURL() {
      var p = new URLSearchParams(location.search);
      st.q = p.get("q") || "";
      st.y0 = cleanYear(p.get("y0"));
      st.y1 = cleanYear(p.get("y1"));
      st.types = listParam(p.get("type"), TYPE_KEYS);
      st.topics = listParam(p.get("topic"), TOPIC_KEYS);
    }

    function writeURL() {
      var p = new URLSearchParams(location.search);   // keeps any unrelated parameters
      [["q", st.q.trim()], ["y0", st.y0], ["y1", st.y1],
       ["type", st.types.join(",")], ["topic", st.topics.join(",")]].forEach(function (kv) {
        if (kv[1]) p.set(kv[0], kv[1]); else p.delete(kv[0]);
      });
      var qs = p.toString().replace(/%2C/g, ",");
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    }

    function active() {
      return !!(st.q.trim() || st.y0 || st.y1 || st.types.length || st.topics.length);
    }

    // ---- controls -----------------------------------------------------------------------
    var q = $("q"), y0 = $("y0"), y1 = $("y1");
    var years = entries.map(function (e) { return e.year; }).filter(function (y) { return y; });
    var yMin = Math.min.apply(null, years), yMax = Math.max.apply(null, years);
    [y0, y1].forEach(function (inp) { inp.min = yMin; inp.max = yMax; });
    y0.placeholder = yMin;
    y1.placeholder = yMax;

    var empty = document.createElement("p");
    empty.className = "bibfilter-empty";
    empty.textContent = "No entries match these filters.";
    empty.hidden = true;
    root.insertBefore(empty, root.firstChild);

    function buildChips(box, defs, list, countOf) {
      var label = document.createElement("span");
      label.className = "bibfilter-label";
      label.textContent = box.getAttribute("aria-label") + ":";
      box.appendChild(label);
      defs.forEach(function (d) {
        var n = countOf(d[0]);
        if (!n) return;                                  // nothing of this kind: no chip
        var b = document.createElement("button");
        b.type = "button";
        b.className = "bibfilter-btn bibfilter-chip";
        b.setAttribute("data-key", d[0]);
        b.setAttribute("aria-pressed", "false");
        if (d[2]) b.title = d[2];
        b.appendChild(document.createTextNode(d[1] + " "));
        var c = document.createElement("span");
        c.className = "bibfilter-n";
        c.textContent = n;
        b.appendChild(c);
        b.addEventListener("click", function () {
          var a = st[list], i = a.indexOf(d[0]);
          if (i >= 0) a.splice(i, 1); else a.push(d[0]);
          update();
        });
        box.appendChild(b);
      });
    }

    buildChips($("types"), TYPES, "types", function (k) {
      return entries.filter(function (e) { return e.type === k; }).length;
    });
    buildChips($("topics"), TOPICS, "topics", function (k) {
      return entries.filter(function (e) { return e.topics.indexOf(k) >= 0; }).length;
    });

    function syncControls() {
      if (q.value !== st.q) q.value = st.q;
      if (y0.value !== st.y0) y0.value = st.y0;
      if (y1.value !== st.y1) y1.value = st.y1;
      [["types", "types"], ["topics", "topics"]].forEach(function (pair) {
        Array.prototype.forEach.call($(pair[0]).querySelectorAll(".bibfilter-chip"), function (b) {
          var on = st[pair[1]].indexOf(b.getAttribute("data-key")) >= 0;
          b.setAttribute("aria-pressed", String(on));
        });
      });
    }

    // ---- filtering ----------------------------------------------------------------------
    var shown = entries.length;

    function apply() {
      var words = norm(st.q).split(/\s+/).filter(Boolean);
      var lo = st.y0 ? +st.y0 : -Infinity, hi = st.y1 ? +st.y1 : Infinity;
      shown = 0;
      entries.forEach(function (e) {
        var topicHit = e.topics.some(function (t) { return st.topics.indexOf(t) >= 0; });
        e.on = (!st.types.length || st.types.indexOf(e.type) >= 0)
          && (!st.topics.length || topicHit)
          && (e.year == null ? !st.y0 && !st.y1 : e.year >= lo && e.year <= hi)
          && words.every(function (w) { return e.text.indexOf(w) >= 0; });
        e.el.hidden = !e.on;
        if (e.on) shown++;
      });
      // a heading with nothing left under it goes too
      blocks.forEach(function (b) {
        b.el.hidden = !b.items.some(function (e) { return e.on; });
      });
      empty.hidden = shown > 0;
    }

    function showStatus() {
      count.textContent = "";
      var on = active();
      count.hidden = !on && panel.hidden;               // nothing to say when closed and unfiltered
      if (count.hidden) return;
      count.appendChild(document.createTextNode(on
        ? "Showing " + shown + " of " + entries.length + " entries"
        : entries.length + " entries"));
      if (on) {
        var sep = document.createElement("span");
        sep.className = "bibfilter-sep";
        sep.textContent = "\u00b7";
        count.appendChild(sep);
        var r = document.createElement("button");
        r.type = "button";
        r.className = "bibfilter-reset";
        r.textContent = "Reset";
        r.addEventListener("click", reset);
        count.appendChild(r);
      }
    }

    var timer = null;   // pending search-box update (see inputs below)

    function update() {
      // a search still waiting on its debounce is taken now, so another control's update
      // never puts back the old search text
      if (timer) { clearTimeout(timer); timer = null; st.q = q.value; }
      writeURL();
      apply();
      syncControls();
      showStatus();
    }

    function reset() {
      if (timer) { clearTimeout(timer); timer = null; }
      st.q = ""; st.y0 = ""; st.y1 = ""; st.types = []; st.topics = [];
      update();
    }

    // ---- inputs -------------------------------------------------------------------------
    q.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { timer = null; st.q = q.value; update(); }, 150);
    });
    [[y0, "y0"], [y1, "y1"]].forEach(function (pair) {
      pair[0].addEventListener("input", function () {
        var v = cleanYear(pair[0].value);
        if (v.length === 4 || !v) { st[pair[1]] = v; update(); }   // wait for a whole year
      });
      pair[0].addEventListener("change", function () {
        st[pair[1]] = cleanYear(pair[0].value);
        update();
      });
    });

    // ---- show / hide the panel ---------------------------------------------------------
    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Hide filters" : "Show filters";
      showStatus();
    }
    toggle.addEventListener("click", function () { setOpen(panel.hidden); });

    // ---- anchors: never jump to something the filters hide ------------------------------
    function hiddenByFilter(t) {
      for (var n = t; n && n !== root; n = n.parentElement) if (n.hidden) return true;
      return false;
    }
    function reveal(id) {
      var t = id ? document.getElementById(id) : null;
      if (!t || !root.contains(t) || !hiddenByFilter(t)) return null;
      reset();
      return t;
    }
    // capture phase: runs before the Index picker's own onchange navigates
    document.addEventListener("change", function (ev) {
      var s = ev.target;
      if (s && s.name === "select-year" && s.value.charAt(0) === "#") reveal(s.value.slice(1));
    }, true);
    window.addEventListener("hashchange", function () {
      var t = reveal(decodeURIComponent(location.hash.slice(1)));
      if (t) t.scrollIntoView();
    });

    // ---- start --------------------------------------------------------------------------
    readURL();
    hdr.hidden = false;
    toggle.hidden = false;
    update();
    // The panel starts closed on every screen size, unless the URL carries filters
    // (e.g. ?type=software): then it opens so the visitor sees which chips are on.
    setOpen(active());
    // Filters from the URL move entries around, so land on the URL's anchor again (and
    // clear the filters first if they hide it). Unfiltered, the browser's own jump stands.
    if (location.hash && active()) {
      var id = decodeURIComponent(location.hash.slice(1));
      var t = reveal(id) || document.getElementById(id);
      if (t) t.scrollIntoView();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
