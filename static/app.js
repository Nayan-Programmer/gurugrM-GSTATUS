/* G-Status — student page behaviour: live refresh + history drawer */
(function () {
  "use strict";

  var cfg = window.G_STATUS || {};
  var refreshMs = Math.max(15, Math.min(30, cfg.refreshSeconds || 20)) * 1000;

  var dataEl = document.getElementById("studentData");
  var student = {};
  try {
    student = JSON.parse(dataEl.textContent);
  } catch (err) {
    student = { history: [] };
  }

  var els = {
    drawer: document.getElementById("drawer"),
    overlay: document.getElementById("drawerOverlay"),
    openBtn: document.getElementById("historyBtn"),
    closeBtn: document.getElementById("drawerClose"),
    list: document.getElementById("historyList"),
    filterActivity: document.getElementById("filterActivity"),
    filterRange: document.getElementById("filterRange"),
    filterSearch: document.getElementById("filterSearch"),
    sumCount: document.getElementById("sumCount"),
    sumEarned: document.getElementById("sumEarned"),
    sumDeducted: document.getElementById("sumDeducted"),
    sumTotal: document.getElementById("sumTotal"),
    footTotal: document.getElementById("footTotal"),
    statusLabel: document.getElementById("statusLabel"),
    studentName: document.getElementById("studentName"),
    drawerName: document.getElementById("drawerName"),
    pointsValue: document.getElementById("pointsValue"),
    fieldGrid: document.getElementById("fieldGrid"),
    livePill: document.getElementById("livePill"),
    updatedAt: document.getElementById("updatedAt"),
    refreshBtn: document.getElementById("refreshBtn"),
    toast: document.getElementById("toast"),
    graphBtn: document.getElementById("graphBtn"),
    viewList: document.getElementById("viewList"),
    viewGraph: document.getElementById("viewGraph"),
    graphPanel: document.getElementById("graphPanel"),
    graphMode: document.getElementById("graphMode"),
    graphWrap: document.getElementById("graphWrap"),
    graphNote: document.getElementById("graphNote"),
    improveGrid: document.getElementById("improveGrid"),
    filterWrap: document.querySelector(".drawer-filters")
  };
  var view = "list";

  /* ---------------- helpers ---------------- */
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function startOf(range) {
    var now = new Date();
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === "today") return d;
    if (range === "week") {
      var day = (d.getDay() + 6) % 7; // Monday start
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
    }
    if (range === "month") return new Date(d.getFullYear(), d.getMonth(), 1);
    return null;
  }

  /* ---------------- rendering ---------------- */
  function populateActivityFilter() {
    if (!els.filterActivity) return;
    var current = els.filterActivity.value;
    var names = [];
    (student.history || []).forEach(function (item) {
      var name = (item.activity || "").trim();
      if (name && names.indexOf(name) === -1) names.push(name);
    });
    names.sort();
    els.filterActivity.innerHTML =
      '<option value="">All Activities</option>' +
      names
        .map(function (n) {
          return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + "</option>";
        })
        .join("");
    if (names.indexOf(current) !== -1) els.filterActivity.value = current;
  }

  function visibleHistory() {
    var items = student.history || [];
    var activity = els.filterActivity ? els.filterActivity.value : "";
    var range = els.filterRange ? els.filterRange.value : "all";
    var term = (els.filterSearch ? els.filterSearch.value : "").trim().toLowerCase();
    var from = startOf(range);

    return items.filter(function (item) {
      if (activity && (item.activity || "").trim() !== activity) return false;
      if (from) {
        if (!item.timestamp_iso) return false;
        var dt = new Date(item.timestamp_iso);
        if (isNaN(dt.getTime()) || dt < from) return false;
      }
      if (term) {
        var haystack = [item.activity, item.description, item.timestamp_label, item.points_label]
          .join(" ")
          .toLowerCase();
        if (haystack.indexOf(term) === -1) return false;
      }
      return true;
    });
  }

  function renderHistory() {
    if (!els.list) return;
    var items = visibleHistory();

    if (!items.length) {
      els.list.innerHTML =
        '<p class="empty-history">No activity records match these filters yet.</p>';
      return;
    }

    els.list.innerHTML = items
      .map(function (item) {
        var pts = Number(item.points) || 0;
        var cls = !item.has_points ? "zero" : pts > 0 ? "plus" : pts < 0 ? "minus" : "zero";
        var badge = item.has_points
          ? '<span class="pts ' + cls + '">' + escapeHtml(item.points_label) + " ⭐</span>"
          : "";
        return (
          '<article class="history-item' + (pts < 0 ? " negative" : "") + '">' +
          '<span class="icon">' + escapeHtml(item.icon || "⭐") + "</span>" +
          "<div>" +
          '<div class="title">' + escapeHtml(item.activity) + "</div>" +
          '<div class="meta">' + escapeHtml(item.timestamp_label || "Date not recorded") + "</div>" +
          (item.description ? '<div class="note">' + escapeHtml(item.description) + "</div>" : "") +
          "</div>" +
          badge +
          "</article>"
        );
      })
      .join("");
  }

  function renderSummary() {
    if (els.sumCount) els.sumCount.textContent = student.activity_count;
    if (els.sumEarned) els.sumEarned.textContent = student.points_earned;
    if (els.sumDeducted) els.sumDeducted.textContent = student.points_deducted;
    if (els.sumTotal) els.sumTotal.textContent = "⭐ " + student.total_points;
    if (els.footTotal) els.footTotal.textContent = "⭐ " + student.total_points;
  }

  function renderProfile() {
    if (els.studentName) els.studentName.textContent = student.name || "Student";
    if (els.drawerName) els.drawerName.textContent = student.name || "Student";
    if (els.pointsValue) els.pointsValue.textContent = "⭐ " + (student.board ? student.board.total : student.total_points);
    if (els.statusLabel) {
      els.statusLabel.textContent = (student.status || "STATUS UNKNOWN").toUpperCase();
      els.statusLabel.className = "status-label status-" + (student.status_key || "unknown");
    }
    var ring = document.querySelector(".status-ring");
    if (ring) ring.className = "status-ring status-" + (student.status_key || "unknown");

    if (els.fieldGrid && student.fields) {
      els.fieldGrid.innerHTML = student.fields
        .map(function (field) {
          return (
            '<div class="field"><dt>' +
            escapeHtml(field.label) +
            "</dt><dd>" +
            escapeHtml(field.value) +
            "</dd></div>"
          );
        })
        .join("");
    }
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderBoard() {
    var b = student.board;
    if (!b) return;
    var chip = document.getElementById("rankChip");
    if (chip) chip.hidden = !b.rank;
    setText("rankValue", "#" + b.rank);
    setText("rankOf", "of " + b.students + (b.weekly ? " this week" : ""));
    setText("weekLabel", b.week_label || "");
    setText("pointsLabel", b.weekly ? "Week Points" : "GStatus Total");
    setText("bPositive", b.positive);
    setText("bNegative", b.negative);
  }

  /* ---------------- improvement graph ---------------- */
  var SVGNS = "http://www.w3.org/2000/svg";

  function dayKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function weekStart(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }

  function shortDate(d) {
    return d.toLocaleDateString([], { day: "numeric", month: "short" });
  }

  function signed(n) {
    n = Math.round(n * 100) / 100;
    return (n > 0 ? "+" : "") + n;
  }

  /* Dated entries matching the activity filter, oldest first. */
  function datedEntries() {
    var activity = els.filterActivity ? els.filterActivity.value : "";
    return (student.history || [])
      .filter(function (item) {
        if (activity && (item.activity || "").trim() !== activity) return false;
        return item.has_points && item.timestamp_iso && !isNaN(new Date(item.timestamp_iso).getTime());
      })
      .map(function (item) {
        return { date: new Date(item.timestamp_iso), points: Number(item.points) || 0 };
      })
      .sort(function (a, b) { return a.date - b.date; });
  }

  /* [{label, date, value, change}] for the chosen mode. */
  function buildSeries(mode) {
    var entries = datedEntries();
    var opening = (student.board && Number(student.board.opening)) || 0;
    var buckets = [];
    var index = {};
    entries.forEach(function (e) {
      var start = mode === "week" ? weekStart(e.date) : new Date(e.date.getFullYear(), e.date.getMonth(), e.date.getDate());
      var key = dayKey(start);
      if (!(key in index)) {
        index[key] = buckets.length;
        buckets.push({ date: start, change: 0 });
      }
      buckets[index[key]].change += e.points;
    });
    var running = opening;
    var series = buckets.map(function (b) {
      running += b.change;
      return {
        date: b.date,
        change: b.change,
        total: running,
        value: mode === "total" ? running : b.change,
        label: mode === "week" ? "Wk " + shortDate(b.date) : shortDate(b.date)
      };
    });
    var from = startOf(els.filterRange ? els.filterRange.value : "all");
    if (from) {
      series = series.filter(function (p) {
        return mode === "week" ? p.date >= weekStart(from) : p.date >= from;
      });
    }
    return series;
  }

  function el(tag, attrs, text) {
    var node = document.createElementNS(SVGNS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  function renderImprovement(series, mode) {
    if (!els.improveGrid) return;
    if (!series.length) {
      els.improveGrid.innerHTML = "";
      return;
    }
    var first = series[0];
    var last = series[series.length - 1];
    var cells = [];
    if (mode === "total") {
      var startVal = first.total - first.change;
      var growth = last.total - startVal;
      cells.push(["Start", signed(startVal), ""]);
      cells.push(["Now", signed(last.total), ""]);
      cells.push(["Improvement", signed(growth), growth > 0 ? "pos" : growth < 0 ? "neg" : ""]);
    } else {
      var best = series.reduce(function (a, b) { return b.change > a.change ? b : a; });
      var avg = series.reduce(function (s, p) { return s + p.change; }, 0) / series.length;
      var prev = series.length > 1 ? series[series.length - 2].change : null;
      var diff = prev == null ? null : last.change - prev;
      cells.push([mode === "week" ? "Best week" : "Best day", signed(best.change) + " · " + best.label.replace("Wk ", ""), "pos"]);
      cells.push(["Average", signed(avg), avg >= 0 ? "pos" : "neg"]);
      cells.push([
        mode === "week" ? "vs last week" : "vs previous day",
        diff == null ? "—" : (diff > 0 ? "▲ " : diff < 0 ? "▼ " : "") + signed(diff),
        diff > 0 ? "pos" : diff < 0 ? "neg" : ""
      ]);
    }
    els.improveGrid.innerHTML = cells
      .map(function (c) {
        return '<div class="improve"><span>' + escapeHtml(c[0]) + '</span><strong class="' + c[2] + '">' + escapeHtml(c[1]) + "</strong></div>";
      })
      .join("");
  }

  function renderGraph() {
    if (!els.graphWrap) return;
    var mode = els.graphMode ? els.graphMode.value : "week";
    var series = buildSeries(mode);
    renderImprovement(series, mode);
    els.graphWrap.innerHTML = "";

    if (!series.length) {
      els.graphWrap.innerHTML = '<p class="empty-history">No dated points to plot for these filters yet.</p>';
      if (els.graphNote) els.graphNote.textContent = "";
      return;
    }

    var W = Math.max(280, els.graphWrap.clientWidth || 480);
    var H = 240;
    var pad = { l: 40, r: 14, t: 16, b: 34 };
    var iw = W - pad.l - pad.r;
    var ih = H - pad.t - pad.b;
    var values = series.map(function (p) { return p.value; });
    var lo = Math.min(0, Math.min.apply(null, values));
    var hi = Math.max(0, Math.max.apply(null, values));
    if (hi === lo) { hi += 5; lo -= mode === "total" ? 0 : 5; }
    var raw = (hi - lo) / 4;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var tick = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).filter(function (t) { return t >= raw; })[0];
    hi = Math.ceil(hi / tick) * tick;
    lo = Math.floor(lo / tick) * tick;
    var ticks = Math.round((hi - lo) / tick);

    function y(v) { return pad.t + ih - ((v - lo) / (hi - lo)) * ih; }

    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img",
      "aria-label": "Improvement graph" });

    // grid + y labels
    for (var g = 0; g <= ticks; g++) {
      var v = lo + tick * g;
      var gy = y(v);
      svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: gy, y2: gy, class: "g-grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: gy + 4, class: "g-axis", "text-anchor": "end" }, Math.round(v)));
    }
    svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: y(0), y2: y(0), class: "g-zero" }));

    var n = series.length;
    var step = iw / n;
    function cx(i) { return pad.l + step * i + step / 2; }

    // x labels (at most ~6)
    var every = Math.max(1, Math.ceil(n / 6));
    series.forEach(function (p, i) {
      if (i % every === 0 || i === n - 1) {
        svg.appendChild(el("text", { x: cx(i), y: H - 12, class: "g-axis", "text-anchor": "middle" }, p.label));
      }
    });

    // Gold line with a soft area fill (same look for every mode).
    var defs = el("defs", {});
    var grad = el("linearGradient", { id: "gArea", x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.appendChild(el("stop", { offset: "0%", "stop-color": "#f5c451", "stop-opacity": "0.35" }));
    grad.appendChild(el("stop", { offset: "100%", "stop-color": "#f5c451", "stop-opacity": "0" }));
    defs.appendChild(grad);
    svg.appendChild(defs);
    var pts = series.map(function (p, i) { return cx(i) + "," + y(p.value); });
    var base = y(Math.max(lo, 0));
    if (n > 1) {
      svg.appendChild(el("polygon", { points: cx(0) + "," + base + " " + pts.join(" ") + " " + cx(n - 1) + "," + base, fill: "url(#gArea)" }));
      svg.appendChild(el("polyline", { points: pts.join(" "), class: "g-line" }));
    }
    series.forEach(function (p, i) {
      var dot = el("circle", { cx: cx(i), cy: y(p.value), r: n > 40 ? 2.5 : 4,
        class: "g-dot" + (mode !== "total" && p.value < 0 ? " neg" : "") });
      var tip = mode === "total"
        ? p.label + ": total " + signed(p.total) + " (" + signed(p.change) + ")"
        : p.label + ": " + signed(p.value) + " points";
      dot.appendChild(el("title", {}, tip));
      svg.appendChild(dot);
    });

    els.graphWrap.appendChild(svg);
    if (els.graphNote) {
      var missing = (student.history || []).filter(function (i) { return i.has_points && !i.timestamp_iso; }).length;
      els.graphNote.textContent =
        (mode === "total" ? "GStatus Total after each day. " : mode === "week" ? "Points earned each week (positive minus negative). " : "Points earned each day (positive minus negative). ") +
        "Tap a point for details." + (missing ? " " + missing + " entr" + (missing === 1 ? "y has" : "ies have") + " no date and " + (missing === 1 ? "is" : "are") + " not plotted." : "");
    }
  }

  function setView(next) {
    view = next;
    var graph = view === "graph";
    if (els.viewList) { els.viewList.classList.toggle("active", !graph); els.viewList.setAttribute("aria-selected", String(!graph)); }
    if (els.viewGraph) { els.viewGraph.classList.toggle("active", graph); els.viewGraph.setAttribute("aria-selected", String(graph)); }
    if (els.list) els.list.hidden = graph;
    if (els.graphPanel) els.graphPanel.hidden = !graph;
    if (els.filterSearch) els.filterSearch.hidden = graph;
    if (graph) renderGraph();
  }

  function renderAll() {
    renderProfile();
    renderSummary();
    renderBoard();
    populateActivityFilter();
    renderHistory();
    if (view === "graph") renderGraph();
  }

  /* ---------------- drawer ---------------- */
  var lastFocused = null;

  function openDrawer() {
    lastFocused = document.activeElement;
    els.overlay.hidden = false;
    requestAnimationFrame(function () {
      els.overlay.classList.add("show");
      els.drawer.classList.add("open");
    });
    els.drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    if (els.closeBtn) els.closeBtn.focus();
  }

  function closeDrawer() {
    els.drawer.classList.remove("open");
    els.overlay.classList.remove("show");
    els.drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
    setTimeout(function () {
      els.overlay.hidden = true;
    }, 320);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  if (els.openBtn) els.openBtn.addEventListener("click", function () { setView("list"); openDrawer(); });
  if (els.graphBtn) els.graphBtn.addEventListener("click", function () { openDrawer(); setView("graph"); });
  if (els.viewList) els.viewList.addEventListener("click", function () { setView("list"); });
  if (els.viewGraph) els.viewGraph.addEventListener("click", function () { setView("graph"); });
  if (els.graphMode) els.graphMode.addEventListener("change", renderGraph);
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (view === "graph") renderGraph(); }, 150);
  });
  if (els.closeBtn) els.closeBtn.addEventListener("click", closeDrawer);
  if (els.overlay) els.overlay.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && els.drawer.classList.contains("open")) closeDrawer();
  });

  [els.filterActivity, els.filterRange].forEach(function (el) {
    if (el) el.addEventListener("change", function () { renderHistory(); if (view === "graph") renderGraph(); });
  });
  if (els.filterSearch) els.filterSearch.addEventListener("input", renderHistory);

  /* ---------------- live refresh ---------------- */
  function showToast() {
    if (!els.toast) return;
    els.toast.hidden = false;
    els.toast.classList.add("show");
    setTimeout(function () {
      els.toast.classList.remove("show");
      setTimeout(function () {
        els.toast.hidden = true;
      }, 350);
    }, 3200);
  }

  function markUpdated(ok) {
    if (!els.livePill || !els.updatedAt) return;
    var now = new Date();
    var stamp = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    if (ok) {
      els.livePill.classList.remove("stale");
      els.livePill.innerHTML = '<span class="dot"></span> LIVE';
      els.updatedAt.textContent = "Last updated: " + stamp;
    } else {
      els.livePill.classList.add("stale");
      els.livePill.innerHTML = '<span class="dot"></span> RETRYING';
      els.updatedAt.textContent = "Showing last known data";
    }
  }

  var fetching = false;

  function refresh(force) {
    if (fetching) return;
    fetching = true;
    if (force && els.refreshBtn) els.refreshBtn.disabled = true;

    fetch("/api/student/" + encodeURIComponent(cfg.memberId) + (force ? "?force=1" : ""), {
      headers: { Accept: "application/json" },
      cache: "no-store"
    })
      .then(function (res) {
        return res.json().then(function (body) {
          return { ok: res.ok, body: body };
        });
      })
      .then(function (result) {
        if (!result.ok || !result.body.ok) {
          markUpdated(false);
          return;
        }
        var next = result.body.student;
        var previousCount = (student.history || []).length;
        student = next;
        renderAll();
        markUpdated(true);
        if ((student.history || []).length > previousCount) showToast();
      })
      .catch(function () {
        markUpdated(false);
      })
      .finally(function () {
        fetching = false;
        if (els.refreshBtn) els.refreshBtn.disabled = false;
      });
  }

  if (els.refreshBtn) {
    els.refreshBtn.addEventListener("click", function () {
      refresh(true);
    });
  }

  setInterval(function () {
    if (!document.hidden) refresh(false);
  }, refreshMs);

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) refresh(false);
  });

  renderAll();
  markUpdated(true);
})();
