/* Lost buildings of Kunda: map page.
   Coordinates are the Estonian national grid L-EST97 (easting, northing, metres); Leaflet runs on that grid directly.
   Tiles: tiles/<layer>/<z>/<x>_<y>.jpg, 1024 px, z0 = 16 m per pixel, z4 = 1 m per pixel. */
(function () {
  'use strict';

  var E0 = 640500, N0 = 6595500, E1 = 646500, N1 = 6601700;

  var LAYERS = [
    { id: 'today', name: 'Today', sub: 'state map', maxNative: 4 },
    { id: 'photo2025', name: 'Photo 2025', sub: 'air photo', maxNative: 4 },
    { id: 'relief', name: 'Laser relief', sub: 'ground shape', maxNative: 4 },
    { id: 'photo1996', partial: true, name: 'Photo 1996', sub: 'air photo', maxNative: 4 },
    { id: 'map1978', name: 'Map 1978', sub: 'Soviet 1:10 000', maxNative: 4 },
    { id: 'photo1959', partial: true, name: 'Photo 1959', sub: 'air photo', maxNative: 4 },
    { id: 'map1931', name: 'Map 1931', sub: 'Estonian 1:25 000', maxNative: 3 },
    { id: 'map1897', name: 'Map 1897', sub: 'Russian one-verst', maxNative: 3 }
  ];

  var STATUS = {
    gone: { label: 'Gone', long: 'Gone', css: '--gone' },
    trace: { label: 'Traces', long: 'Traces: foundations or marks in the ground', css: '--trace' },
    ruin: { label: 'Ruin', long: 'Ruin: walls still stand', css: '--ruin' },
    derelict: { label: 'Empty or failing', long: 'Standing, but empty or failing', css: '--derelict' },
    unknown: { label: 'Uncertain', long: 'Present condition uncertain', css: '--unknown' },
    standing: { label: 'Standing', long: 'Standing', css: '--standing' }
  };
  var STATUS_ORDER = ['gone', 'trace', 'ruin', 'derelict', 'standing', 'unknown'];

  var KIND = {
    industry: 'Works and mills', housing: 'Housing', manor: 'Manor', farm: 'Farms',
    civic: 'Town life', port: 'Port and coast', railway: 'Railway', military: 'War and military',
    early: 'Earliest traces', other: 'Other'
  };
  var KIND_ORDER = ['industry', 'housing', 'civic', 'manor', 'farm', 'port', 'railway', 'military', 'early', 'other'];

  var DOC = {
    protected: 'Protected monument',
    written: 'In books, papers or registers',
    thin: 'Only a short mention found',
    none: 'No written record found'
  };
  var HOW = {
    written: 'Found in written sources',
    register: 'Found in public registers',
    scan: 'Found by comparing laser scans',
    statemap: 'Marked as a ruin or foundation on the state map',
    map: 'Found on old maps and air photos'
  };
  var ACC = {
    source: 'See location source below',
    exact: 'Exact: the building or its footprint is identified',
    close: 'Close: within about 50 m',
    area: 'Approximate map location',
    unknown: 'Not located: the marker shows only the general area'
  };

  var ERAS = [
    [1240, 'Villages by the river; Kunda first written down in 1241'],
    [1443, 'Kunda manor and its water mills'],
    [1805, 'Manor port, sawmills and sea trade'],
    [1870, 'The cement works grows on the river bank'],
    [1918, 'Republic of Estonia; town rights in 1938'],
    [1940, 'War and occupations'],
    [1945, 'Soviet years: the works Punane Kunda'],
    [1992, 'Since independence']
  ];

  // slider position 0..1000 <-> year; the centuries before 1800 get the first eighth of the strip
  var Y_MIN = 1241, Y_BREAK = 1800, Y_MAX = 2026, P_BREAK = 125, P_MAX = 1000;
  function posToYear(p) {
    if (p <= P_BREAK) return Math.round(Y_MIN + (Y_BREAK - Y_MIN) * p / P_BREAK);
    return Math.round(Y_BREAK + (Y_MAX - Y_BREAK) * (p - P_BREAK) / (P_MAX - P_BREAK));
  }
  function yearToPos(y) {
    if (y <= Y_BREAK) return P_BREAK * (y - Y_MIN) / (Y_BREAK - Y_MIN);
    return P_BREAK + (P_MAX - P_BREAK) * (y - Y_BREAK) / (Y_MAX - Y_BREAK);
  }
  function layerForYear(y) {
    if (y >= 2011) return 'photo2025';
    if (y >= 1991) return 'photo1996';
    if (y >= 1969) return 'map1978';
    if (y >= 1946) return 'photo1959';
    if (y >= 1916) return 'map1931';
    return 'map1897';
  }

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  // ---------- map ----------
  var crs = L.extend({}, L.CRS.Simple, {
    transformation: new L.Transformation(1 / 16, -E0 / 16, -1 / 16, N1 / 16)
  });
  var frame = L.latLngBounds([N0, E0], [N1, E1]);
  var map = L.map('map', {
    crs: crs, zoomControl: false, attributionControl: false,
    minZoom: 1, maxZoom: 6.5, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    maxBounds: frame.pad(0.15), maxBoundsViscosity: 0.9
  });
  map.createPane('traces').style.zIndex = 410;
  map.createPane('sites').style.zIndex = 420;
  map.createPane('pick').style.zIndex = 430;

  function tileLayer(def, opacity) {
    var layer = L.tileLayer('tiles/' + def.id + '/{z}/{x}_{y}.' + (def.partial ? 'webp' : 'jpg'), {
      tileSize: 1024, minNativeZoom: 0, maxNativeZoom: def.maxNative, minZoom: 0, maxZoom: 8,
      bounds: frame, noWrap: true, keepBuffer: 1, opacity: opacity == null ? 1 : opacity
    });
    if (window.atlasTiles) {
      layer.getTileUrl = function (coords) {
        return window.atlasTiles[L.TileLayer.prototype.getTileUrl.call(this, coords)];
      };
    }
    return layer;
  }
  var layerDefs = {};
  LAYERS.forEach(function (d) { layerDefs[d.id] = d; });
  var baseLayer = tileLayer(layerDefs.today).addTo(map);   // always underneath
  var topLayer = null, topId = 'today';

  function setLayer(id, fromUser) {
    if (!layerDefs[id]) return;
    if (fromUser) $('follow').checked = false;
    $('credit').textContent = '© Maa- ja Ruumiamet' +
      (id === 'photo1959' || id === 'photo1996' ? ' · Colour shows today outside the survey' : '');
    topId = id;
    if (topLayer) { map.removeLayer(topLayer); topLayer = null; }
    if (id !== 'today') {
      topLayer = tileLayer(layerDefs[id], +$('fade').value / 100).addTo(map);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.lchip'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false');
    });
    $('fadewrap').style.visibility = id === 'today' ? 'hidden' : 'visible';

  }

  LAYERS.forEach(function (d) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lchip'; b.dataset.id = d.id;
    b.innerHTML = esc(d.name) + '<small>' + esc(d.sub) + '</small>';
    b.addEventListener('click', function () { setLayer(d.id, true); });
    $('layerchips').appendChild(b);
  });
  $('fade').addEventListener('input', function () { if (topLayer) topLayer.setOpacity(+this.value / 100); });
  $('zin').addEventListener('click', function () { map.zoomIn(); });
  $('zout').addEventListener('click', function () { map.zoomOut(); });

  function updateScale() {
    var mPerPx = 16 / Math.pow(2, map.getZoom());
    var target = 110 * mPerPx, steps = [10, 20, 50, 100, 200, 500, 1000, 2000], len = steps[0];
    steps.forEach(function (s) { if (s <= target) len = s; });
    $('scalebar').style.width = (len / mPerPx) + 'px';
    $('scaletext').textContent = len >= 1000 ? (len / 1000) + ' km' : len + ' m';
  }
  map.on('zoomend', updateScale);

  // ---------- data ----------
  var places = [], byId = Object.create(null), selected = null;
  var filters = { status: {}, kind: {}, q: '', traces: true, year: null };

  function isTrace(p) { return p.how === 'scan' || p.how === 'statemap' || p.how === 'register'; }
  function inYear(p, y) {
    if (y == null) return true;
    var start = p.observed || p.f;
    if (start == null || start > y) return false;
    if (p.t == null && (p.s === 'gone' || p.s === 'trace')) {
      return p.how === 'map' ? y <= 1996 : y === start;
    }
    if (p.s !== 'standing' && p.t != null && p.t < y) return false;
    return true;
  }
  function anyOn(o) { for (var k in o) if (o[k]) return true; return false; }
  function passes(p) {
    if (!filters.traces && isTrace(p)) return false;
    if (anyOn(filters.status) && !filters.status[p.s]) return false;
    if (anyOn(filters.kind) && !filters.kind[p.k]) return false;
    if (!inYear(p, filters.year)) return false;
    if (filters.q) {
      var hay = ((p.aliases || []).join(' ') + ' ' + p.n + ' ' + (p.et || '') + ' ' + (p.w || '') + ' ' + (p.loc || '')).toLowerCase();
      if (hay.indexOf(filters.q) < 0) return false;
    }
    return true;
  }
  function yearsText(p) {
    var a = p.ft || (p.f != null ? String(p.f) : ''), b = p.tt || (p.t != null ? String(p.t) : '');
    if (p.f != null || p.t != null) {
      return (p.f != null ? p.f : '?') + '–' + (p.t != null ? p.t : (p.s === 'gone' || p.s === 'trace' ? '?' : ''));
    }
    return a || b ? '' : '';
  }

  function styleFor(p, picked) {
    var c = cssVar(STATUS[p.s].css) || '#d81b4a';
    var hollow = p.d === 'none';
    return {
      marker: {
        pane: picked ? 'pick' : 'sites', radius: picked ? 9 : (isTrace(p) ? 4.5 : 6.5),
        color: picked ? '#111' : '#fff', weight: picked ? 3 : 1.5,
        fillColor: hollow && !picked ? '#fff' : c, fillOpacity: 1,
        className: ''
      },
      ring: { pane: picked ? 'pick' : 'sites', radius: isTrace(p) ? 4.5 : 6.5, color: c, weight: 3, fill: false, interactive: false },
      poly: {
        pane: 'traces', color: c, weight: picked ? 4 : 2, opacity: 1,
        fillColor: c, fillOpacity: picked ? 0.35 : 0.18, dashArray: hollow ? '5 4' : null
      }
    };
  }

  function buildLayers() {
    places.forEach(function (p) {
      var st = styleFor(p, false), parts = [];
      if (p.poly) {
        (Array.isArray(p.poly[0][0]) ? p.poly : [p.poly]).forEach(function (ring) {
          parts.push(L.polygon(ring.map(function (c) { return [c[1], c[0]]; }), st.poly));
        });
      }
      var m = L.circleMarker([p.nn, p.e], st.marker);
      parts.push(m);
      if (p.d === 'none') parts.push(L.circleMarker([p.nn, p.e], st.ring));
      p._parts = parts;
      p._group = L.featureGroup(parts);
      p._group.on('click', function (ev) { L.DomEvent.stopPropagation(ev); select(p.id, false); });
      parts.forEach(function (x) {
        if (x.options.interactive !== false) {
          x.bindTooltip(esc(p.n) + (p.f || p.t ? ' · ' + yearsText(p) : ''), { className: 'tip', direction: 'top', sticky: true, offset: [0, -4] });
        }
      });
    });
  }

  function restyle(p) {
    var st = styleFor(p, selected === p.id);
    p._parts.forEach(function (x) {
      if (x instanceof L.Polygon) x.setStyle(st.poly);
      else if (x.options.fill === false) x.setStyle(st.ring);
      else { x.setStyle(st.marker); x.setRadius(st.marker.radius); }
    });
    if (selected === p.id) p._parts.forEach(function (x) { if (x.bringToFront) x.bringToFront(); });
  }

  // ---------- list, chips, counts ----------
  function chip(container, key, label, count, colorVar, group) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = (colorVar ? '<span class="dot" style="--c:var(' + colorVar + ')"></span>' : '') +
      esc(label) + ' <span class="n">' + count + '</span>';
    b.addEventListener('click', function () {
      group[key] = !group[key];
      b.setAttribute('aria-pressed', group[key] ? 'true' : 'false');
      refresh();
    });
    container.appendChild(b);
  }
  function buildChips() {
    var sc = {}, kc = {};
    places.forEach(function (p) { sc[p.s] = (sc[p.s] || 0) + 1; kc[p.k] = (kc[p.k] || 0) + 1; });
    STATUS_ORDER.forEach(function (s) { if (sc[s]) chip($('statuschips'), s, STATUS[s].label, sc[s], STATUS[s].css, filters.status); });
    KIND_ORDER.forEach(function (k) { if (kc[k]) chip($('kindchips'), k, KIND[k], kc[k], null, filters.kind); });
  }

  function refresh() {
    var shown = [];
    places.forEach(function (p) {
      var ok = passes(p);
      if (ok) { shown.push(p); if (!map.hasLayer(p._group)) p._group.addTo(map); }
      else if (map.hasLayer(p._group)) map.removeLayer(p._group);
    });
    var ol = $('list'); ol.textContent = '';
    var frag = document.createDocumentFragment();
    shown.forEach(function (p) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'row'; b.dataset.id = p.id;
      if (selected === p.id) b.setAttribute('aria-current', 'true');
      b.innerHTML = '<span class="dot' + (p.d === 'none' ? ' hollow' : '') + '" style="--c:var(' + STATUS[p.s].css + ')"></span>' +
        '<span><span class="nm">' + esc(p.n) + '</span><span class="sub">' + esc(STATUS[p.s].label) + ' · ' + esc(KIND[p.k] || '') + '</span></span>' +
        '<span class="yrs">' + esc(yearsText(p)) + '</span>';
      b.addEventListener('click', function () { select(p.id, true); });
      li.appendChild(b); frag.appendChild(li);
    });
    ol.appendChild(frag);
    $('count').textContent = shown.length + ' of ' + places.length + ' places' + (filters.year != null ? ' dated to ' + filters.year : '');
  }

  // ---------- detail ----------
  function linkOrText(text, url) {
    return /^https?:\/\//i.test(url) ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : esc(text);
  }
  function showDetail(p) {
    var h = '<div class="detail">';
    h += '<h3>' + esc(p.n) + '</h3>';
    if (p.et && p.et !== p.n) h += '<p class="et" lang="et">' + esc(p.et) + '</p>';
    h += '<div class="pills">' +
      '<span class="pill"><span class="dot" style="--c:var(' + STATUS[p.s].css + ')"></span>' + esc(STATUS[p.s].long) + '</span>' +
      '<span class="pill">' + esc(DOC[p.d] || '') + '</span>' +
      '<span class="pill">' + esc(KIND[p.k] || '') + '</span></div>';
    h += '<dl class="facts">';
    h += '<dt>Built</dt><dd>' + esc(p.ft || (p.f != null ? p.f : 'not known')) + '</dd>';
    if (p.s !== 'standing' || p.tt || p.t != null) h += '<dt>Ended</dt><dd>' + esc(p.tt || (p.t != null ? p.t : 'not known')) + '</dd>';
    h += '<dt>How we know</dt><dd>' + esc(HOW[p.how] || '') + '</dd>';
    h += '<dt>Position</dt><dd>' + esc(ACC[p.acc] || '') + '</dd>';
    if (p.ll) h += '<dt>Lat, lon</dt><dd>' + p.ll[0].toFixed(5) + ', ' + p.ll[1].toFixed(5) + '</dd>';
    h += '</dl>';
    if (p.position) h += '<p class="note">' + esc(p.position) + '</p>';
    if (p.observed) h += '<p>Documented here or nearby in ' + p.observed + '.</p>';
    if (p.w) h += '<p>' + esc(p.w) + '</p>';
    if (p.h) h += '<h2>What happened</h2><p>' + esc(p.h) + '</p>';
    if (p.r) h += '<h2>What is there now</h2><p>' + esc(p.r) + '</p>';
    if (p.loc) h += '<h2>Where</h2><p>' + esc(p.loc) + '</p>';
    h += '<div class="btnrow"><button type="button" class="btn" id="zoomto">Zoom to it</button>';
    if (p.ll) {
      h += '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + p.ll[0].toFixed(6) + ',' + p.ll[1].toFixed(6) + '">Open in Google Maps</a>';
      h += '<button type="button" class="btn" id="copyll">Copy coordinates</button>';
    }
    h += '</div>';
    if (p.see && p.see.length) {
      h += '<h2>Look for it on</h2><div class="btnrow">';
      p.see.forEach(function (id) { if (layerDefs[id]) h += '<button type="button" class="btn seebtn" data-id="' + id + '">' + esc(layerDefs[id].name) + '</button>'; });
      h += '</div>';
    }
    h += '<h2>Old photos</h2>';
    if (p.ph && p.ph.length) {
      h += '<ul>';
      p.ph.forEach(function (x) {
        h += '<li>' + linkOrText(x.c || 'Photo', x.u) + (x.y ? ', ' + esc(x.y) : '') + (x.h ? ' <span class="note">(' + esc(x.h) + ')</span>' : '') + '</li>';
      });
      h += '</ul>';
    } else {
      h += '<p class="note">No old ground-level photo of this place was found.</p>';
    }
    if (p.accounts && p.accounts.length) {
      h += '<h2>Related accounts</h2>';
      p.accounts.forEach(function (a) {
        h += '<details><summary>' + esc(a.name) + '</summary><p>' + esc(a.text) + ' ' + esc(a.end) + '</p></details>';
      });
    }
    if (p.notes) h += '<details><summary>Research notes</summary><p>' + esc(p.notes) + '</p></details>';
    h += '<h2>Sources</h2>';
    if (p.src && p.src.length) {
      h += '<ul>';
      p.src.forEach(function (x) {
        h += '<li>' + linkOrText(x.c || 'Source', x.u) + (x.q ? '<blockquote' + (x.l ? ' lang="' + esc(x.l) + '"' : '') + '>' + esc(x.q) + '</blockquote>' : '') + '</li>';
      });
      h += '</ul>';
    } else {
      h += '<p class="note">No written source. This place is known only from maps, air photos or laser scans.</p>';
    }
    h += '</div>';
    $('detailbody').innerHTML = h;
    $('zoomto').addEventListener('click', function () { zoomTo(p); });
    var c = $('copyll');
    if (c) c.addEventListener('click', function () {
      var t = p.ll[0].toFixed(6) + ', ' + p.ll[1].toFixed(6);
      try { navigator.clipboard.writeText(t).then(function () { c.textContent = 'Copied'; }, function () { c.textContent = t; }); }
      catch (e) { c.textContent = t; }
    });
    Array.prototype.forEach.call(document.querySelectorAll('.seebtn'), function (b) {
      b.addEventListener('click', function () { setLayer(b.dataset.id, true); zoomTo(p); });
    });
    $('listview').hidden = true; $('detail').hidden = false;
    $('panel').scrollTop = 0;
  }

  function zoomTo(p) {
    var z = Math.max(map.getZoom(), 4.5);
    map.flyTo([p.nn, p.e], z, { duration: 0.6 });
  }

  function select(id, pan) {
    var prev = selected ? byId[selected] : null;
    selected = id && byId[id] ? id : null;
    if (prev) restyle(prev);
    if (!selected) {
      $('detail').hidden = true; $('listview').hidden = false;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      refresh();
      return;
    }
    var p = byId[selected];
    if (!map.hasLayer(p._group)) p._group.addTo(map);
    restyle(p);
    showDetail(p);
    if (pan) zoomTo(p);
    else if (!map.getBounds().pad(-0.1).contains([p.nn, p.e])) map.panTo([p.nn, p.e]);
    if (location.hash !== '#' + id) { try { location.hash = id; } catch (e) { /* hash may be refused */ } }
  }
  $('back').addEventListener('click', function () { select(null); });
  map.on('click', function () { if (selected) select(null); });
  window.addEventListener('hashchange', function () {
    var id = location.hash.replace(/^#/, '');
    if (id && byId[id] && id !== selected) select(id, true);
    if (!id && selected) select(null);
  });

  // ---------- timeline ----------
  function eraFor(y) {
    var t = ERAS[0][1];
    ERAS.forEach(function (e) { if (y >= e[0]) t = e[1]; });
    return t;
  }
  function applyYear() {
    var all = $('allyears').checked;
    var y = posToYear(+$('yr').value);
    filters.year = all ? null : y;
    $('year').textContent = all ? 'All years' : y;
    $('era').textContent = all ? '1241 to today' : eraFor(y);
    var next = all ? 'today' : layerForYear(y);
    if ($('follow').checked && topId !== next) setLayer(next, false);
    if (selected && !passes(byId[selected])) select(null);
    refresh();
  }
  $('yr').addEventListener('input', function () { $('allyears').checked = false; applyYear(); });
  $('allyears').addEventListener('change', applyYear);
  $('follow').addEventListener('change', applyYear);

  function drawTicks() {
    var t = $('ticks'); t.textContent = '';
    [1241, 1800, 1870, 1900, 1940, 1960, 1991, 2026].forEach(function (y) {
      var s = document.createElement('span');
      s.textContent = y; s.style.left = (yearToPos(y) / P_MAX * 100) + '%';
      t.appendChild(s);
    });
  }
  function drawSpark() {
    var cv = $('spark'), w = cv.clientWidth, h = 46, dpr = window.devicePixelRatio || 1;
    if (!w) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    var n = Math.max(60, Math.floor(w / 3)), counts = [], losses = [], max = 1, i;
    for (i = 0; i < n; i++) {
      var y0 = posToYear(i / n * P_MAX), y1 = posToYear((i + 1) / n * P_MAX), c = 0, l = 0;
      places.forEach(function (p) {
        if (inYear(p, y0)) c++;
        if (p.t != null && p.t >= y0 && p.t < y1 + (y1 === y0 ? 1 : 0)) l++;
      });
      counts.push(c); losses.push(l); if (c > max) max = c;
    }
    var bw = w / n;
    g.fillStyle = cssVar('--line');
    for (i = 0; i < n; i++) { var bh = counts[i] / max * (h - 8); g.fillRect(i * bw, h - bh, Math.max(1, bw - 0.5), bh); }
    g.fillStyle = cssVar('--gone');
    for (i = 0; i < n; i++) { if (losses[i]) g.fillRect(i * bw, 0, Math.max(1.5, bw - 0.5), Math.min(7, 2 + losses[i] * 1.2)); }
  }
  window.addEventListener('resize', function () { drawSpark(); syncTimelineHeight(); });
  function syncTimelineHeight() {
    document.documentElement.style.setProperty('--tl-h', $('timeline').offsetHeight + 'px');
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onTheme = function () { drawSpark(); places.forEach(restyle); };
    if (mq.addEventListener) mq.addEventListener('change', onTheme);
    new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ---------- start ----------
  $('q').addEventListener('input', function () { filters.q = this.value.trim().toLowerCase(); refresh(); });
  $('showtraces').addEventListener('change', function () { filters.traces = this.checked; refresh(); });

  setLayer('today', false);
  map.fitBounds([[6597300, 642300], [6600000, 644700]]);
  updateScale(); drawTicks(); syncTimelineHeight();

  var catalogue = window.atlasPlaces ? Promise.resolve(window.atlasPlaces) : fetch('data/places.json').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
  catalogue.then(function (data) {
    places = data;
    places.forEach(function (p) { byId[p.id] = p; });
    var lost = places.filter(function (p) { return p.s === 'gone' || p.s === 'trace'; }).length;
    var ruins = places.filter(function (p) { return p.s === 'ruin' || p.s === 'derelict'; }).length;

    $('lede').innerHTML = '<b>' + places.length + '</b> records around the cement town. <br> <b>' + lost +
      '</b> are gone or have left traces, <b>' + ruins + '</b> are ruins or disused. Pick a place or move the year.';
    buildLayers(); buildChips(); applyYear(); drawSpark();
    var id = location.hash.replace(/^#/, '');
    if (id && byId[id]) select(id, true);
  }).catch(function (err) {
    $('lede').textContent = 'The list of places could not be loaded (' + err.message + '). Reload the page to try again.';
  });
})();
