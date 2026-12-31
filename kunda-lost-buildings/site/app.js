/* Lost buildings of Kunda: map page.
   Coordinates are the Estonian national grid L-EST97 (easting, northing, metres); Leaflet runs on that grid directly.
   Tiles: tiles/<layer>/<z>/<x>_<y>.jpg, 1024 px, z0 = 16 m per pixel, z4 = 1 m per pixel. */
(function () {
  'use strict';

  var E0 = 640500, N0 = 6595500, E1 = 646500, N1 = 6601700;

  var LAYERS = [
    { id: 'today', name: 'Today', sub: 'state map', maxNative: 4 },
    { id: 'local', name: 'Local relief', sub: 'pits and banks', maxNative: 4 },
    { id: 'photo2025', name: 'Photo 2025', sub: 'air photo', maxNative: 4 },
    { id: 'photo2022', name: 'Photo 2022', sub: 'air photo', maxNative: 4 },
    { id: 'photo2012', name: 'Photo 2012', sub: 'air photo', maxNative: 4 },
    { id: 'relief', name: 'Laser relief', sub: 'ground shape', maxNative: 4 },
    { id: 'photo1996', partial: true, name: 'Photo 1996', sub: 'air photo', maxNative: 4 },
    { id: 'map1978', name: 'Map 1978', sub: 'Soviet 1:10 000', maxNative: 4 },
    { id: 'photo1959', partial: true, name: 'Photo 1959', sub: 'air photo', maxNative: 4 },
    { id: 'map1931', name: 'Map 1930–31', sub: 'Estonian 1:25 000', maxNative: 3 },
    { id: 'map1897', name: 'Map 1897', sub: 'Russian one-verst', maxNative: 3 },
    { id: 'map1867', name: 'Map 1867', sub: 'Russian three-verst', maxNative: 2 }
  ];

  var STATUS = {
    gone: { label: 'Gone', long: 'Gone', css: '--gone' },
    trace: { label: 'Traces', long: 'Traces: foundations or marks in the ground', css: '--trace' },
    ruin: { label: 'Ruin', long: 'Ruin: walls still stand', css: '--ruin' },
    derelict: { label: 'Disused', long: 'Standing, but empty or failing', css: '--derelict' },
    unknown: { label: 'Unknown', long: 'Unknown status or origin', css: '--unknown' },
    standing: { label: 'Standing', long: 'Standing', css: '--standing' }
  };
  var STATUS_ORDER = ['gone', 'unknown', 'ruin', 'trace', 'standing', 'derelict'];

  var KIND = {
    pit: 'Pit or hollow', foundation: 'Possible foundation', rise: 'Raised feature',
    industry: 'Works and mills', housing: 'Housing', manor: 'Manor', farm: 'Farms',
    civic: 'Town life', port: 'Port and coast', railway: 'Railway', military: 'War and military',
    early: 'Earliest traces', other: 'Other'
  };
  var KIND_ORDER = ['pit', 'foundation', 'rise', 'industry', 'housing', 'civic', 'manor', 'farm', 'port', 'railway', 'military', 'early', 'other'];

  var DOC = {
    protected: 'Protected monument',
    written: 'In books, papers or registers',
    thin: 'Limited documentation',
    none: 'No written record found'
  };
  var HOW = {
    terrain: 'LiDAR ground models and map comparison',
    written: 'Found in written sources',
    register: 'Found in public registers',
    scan: 'Found by comparing laser scans',
    statemap: 'Marked as a ruin or foundation on the state map',
    map: 'Found on old maps and air photos'
  };
  var ACC = {
    terrain: 'Centre of a terrain feature, approximate outline',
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
    if (y >= 2024) return 'photo2025';
    if (y >= 2017) return 'photo2022';
    if (y >= 2004) return 'photo2012';
    if (y >= 1991) return 'photo1996';
    if (y >= 1969) return 'map1978';
    if (y >= 1946) return 'photo1959';
    if (y >= 1916) return 'map1931';
    return y >= 1882 ? 'map1897' : 'map1867';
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
    minZoom: -0.75, maxZoom: 6.5, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    maxBounds: frame.pad(0.15), maxBoundsViscosity: 0.9
  });
  map.createPane('traces').style.zIndex = 410;
  map.createPane('sites').style.zIndex = 420;
  map.createPane('pick').style.zIndex = 430;

  function tileLayer(def, opacity) {
    var layer = L.tileLayer('tiles/' + def.id + '/{z}/{x}_{y}.' + (def.partial ? 'webp' : 'jpg'), {
      tileSize: 1024, minNativeZoom: 0, maxNativeZoom: Math.min(def.maxNative, window.atlasMaxZoom || 4), minZoom: -0.75, maxZoom: 8,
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
    $('groundkey').hidden = id !== 'local';
    topId = id;
    if (topLayer) { map.removeLayer(topLayer); topLayer = null; }
    if (id !== 'today') {
      topLayer = tileLayer(layerDefs[id], +$('fade').value / 100).addTo(map);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.lchip'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false');
    });
    var active = document.querySelector('.lchip[aria-pressed="true"]');
    if (active) {
      var strip = $('layerchips');
      var left = active.offsetLeft - strip.offsetLeft;
      if (left < strip.scrollLeft || left + active.offsetWidth > strip.scrollLeft + strip.clientWidth) {
        strip.scrollLeft = left - strip.clientWidth / 2 + active.offsetWidth / 2;
      }
    }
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
  var places = [], archive = [], byId = Object.create(null), selected = null;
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
  function passes(p, skipStatus) {
    var scope = $('scope').value;
    if (scope === 'unidentified' && !(p.d === 'none' && (p.how === 'map' || p.how === 'scan'))) return false;
    if (scope === 'terrain' && !p.terrain) return false;
    if (['foundation','pit','rise'].includes(scope) && p.k !== scope) return false;
    if (scope === 'mapped' && p.etak !== 'foundation') return false;
    if (scope === 'scan' && !p.scan) return false;
    if (scope === 'map' && p.how !== 'map' && !p.src.some(function (s) { return (s.c || '').includes('1978 topographic map · footprint'); })) return false;
    if (scope === 'sparse' && p.d !== 'none' && p.d !== 'thin') return false;
    if (scope === 'photos' && !(p.ph && p.ph.length)) return false;
    if (!filters.traces && isTrace(p)) return false;
    if (!skipStatus && anyOn(filters.status) && !filters.status[p.s]) return false;
    if (anyOn(filters.kind) && !filters.kind[p.k]) return false;
    if (!inYear(p, filters.year)) return false;
    if (filters.q) {
      var hay = p.search;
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
    b.dataset.key = key; b.type = 'button'; b.className = 'chip'; b.setAttribute('aria-pressed', 'false');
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
    var index = $('scope').value === 'archive';
    var shown = [], counts = {};
    (index ? archive : places).forEach(function (p) {
      if (!passes(p,true)) return;
      counts[p.s] = (counts[p.s] || 0) + 1;
      if (!anyOn(filters.status) || filters.status[p.s]) shown.push(p);
    });
    $('statuschips').querySelectorAll('button').forEach(function (b) {
      b.querySelector('.n').textContent = counts[b.dataset.key] || 0;
    });
    $('empty').hidden = shown.length > 0;
    var visible = new Set(shown);
    places.forEach(function (p) {
      if (visible.has(p)) { if (!map.hasLayer(p._group)) p._group.addTo(map); }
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
    $('count').textContent = shown.length + ' of ' + (index ? archive.length + ' unplaced accounts' : places.length + ' mapped records') + (filters.year != null ? ' dated to ' + filters.year : '');
  }

  // ---------- detail ----------
  function linkOrText(text, url) {
    return /^https?:\/\//i.test(url) ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : esc(text);
  }
  // Render both dates at the same centre and scale, even across a tile seam.
  function compareSurvey(canvas, p) {
    var def = layerDefs[canvas.dataset.id];
    var z = Math.min(def.maxNative, window.atlasMaxZoom || 4);
    var resolution = 16 / Math.pow(2, z);
    var span = p.terrain ? 80 : 160;
    var size = span / resolution;
    var left = ((p.e - E0) - span / 2) / resolution;
    var top = ((N1 - p.nn) - span / 2) / resolution;
    var ctx = canvas.getContext('2d');
    ctx.scale(160 / size, 160 / size);
    for (let x = Math.max(0, Math.floor(left / 1024)); x * 1024 < left + size && x * 1024 * resolution < E1-E0; x++) {
      for (let y = Math.max(0, Math.floor(top / 1024)); y * 1024 < top + size && y * 1024 * resolution < N1-N0; y++) {
        var path = 'tiles/' + def.id + '/' + z + '/' + x + '_' + y + (def.partial ? '.webp' : '.jpg');
        let img = new Image();
        img.onload = function () { ctx.drawImage(img, x * 1024 - left, y * 1024 - top); };
        img.src = window.atlasTiles ? window.atlasTiles[path] : path;
      }
    }
  }

  function showDetail(p) {
    var h = '<div class="detail">';
    h += '<h3>' + esc(p.n) + '</h3>';
    if (p.et && p.et !== p.n) h += '<p class="et" lang="et">' + esc(p.et) + '</p>';
    h += '<div class="pills">' +
      '<span class="pill"><span class="dot" style="--c:var(' + STATUS[p.s].css + ')"></span>' + esc(STATUS[p.s].long) + '</span>' +
      '<span class="pill">' + esc(p.terrain ? 'Interpretation unverified' : DOC[p.d] || '') + '</span>' +
      '<span class="pill">' + esc(KIND[p.k] || '') + '</span></div>';
    if (!p.unplaced) {
      var dates = p.terrain ? ['local','photo2025','map1978','relief'] : p.scan ? ['photo2012','photo2022'] : ['photo1996','photo2025'];
      h += '<div class="compare">';
      dates.forEach(function (id) {
        h += '<button type="button" class="seebtn" data-id="' + id + '"><canvas aria-hidden="true" width="160" height="160" data-id="' + id + '"></canvas>' + esc(layerDefs[id].name) + '</button>';
      });
      h += '</div><p class="note">' + (p.terrain ? 'Same 80 m square · blue is lower, rust is higher. Select a view to enlarge.' : 'Same 160 m square · select a photo to enlarge. Grey areas have no coverage.') + '</p>';
    }
    h += '<dl class="facts">';
    if (!p.terrain) h += '<dt>Built</dt><dd>' + esc(p.ft || (p.f != null ? p.f : 'not known')) + '</dd>';
    if (!p.terrain && (p.s !== 'standing' || p.tt || p.t != null)) h += '<dt>Ended</dt><dd>' + esc(p.tt || (p.t != null ? p.t : 'not known')) + '</dd>';
    h += '<dt>How we know</dt><dd>' + esc(HOW[p.how] || '') + '</dd>';
    h += '<dt>Position</dt><dd>' + esc(p.unplaced ? 'No confirmed map location' : ACC[p.acc] || '') + '</dd>';
    if (p.ll) h += '<dt>Lat, lon</dt><dd>' + p.ll[0].toFixed(5) + ', ' + p.ll[1].toFixed(5) + '</dd>';
    h += '</dl>';
    if (p.terrain) {
      var t = p.terrain;
      function metres(v) { return (v > 0 ? '+' : '') + v.toFixed(2) + ' m'; }
      h += '<p>' + esc(p.w) + '</p><h2>Ground height compared with surroundings</h2>';
      h += '<table><thead><tr><th>Ground model</th><th>Difference</th></tr></thead><tbody>';
      h += '<tr><td>2017–2020</td><td>' + metres(t.early) + '</td></tr><tr><td>Current 1 m grid</td><td>' + metres(t.dtm) + '</td></tr></tbody></table>';
      if (t.flights.length) {
        h += '<table><thead><tr><th>Flight</th><th>Centre / ring points</th><th>Difference</th></tr></thead><tbody>';
        t.flights.forEach(function (f) {
          h += '<tr><td>' + esc(f.file.split('_')[1]) + '</td><td>' + f.core + ' / ' + f.ring + '</td><td>' + metres(f.delta) + '</td></tr>';
        });
        h += '</tbody></table>';
      } else h += '<p>No individual flight met the sampling requirements here.</p>';
      h += '<p class="note">Median height within 3 m minus the median 12–18 m away. This measures local contrast, not excavation depth. Slopes, trees and ground classification can affect the result. Models can share survey data.</p>';
    }
    if (p.scan) {
      h += '<h2>Laser scans · ' + p.scan.area + ' m²</h2>';
      h += '<table><thead><tr><th>Flight</th><th>Building coverage</th><th>Height</th></tr></thead><tbody>';
      Object.keys(p.scan.cover).forEach(function (year) {
        var fraction = p.scan.cover[year], height = p.scan.height[year];
        h += '<tr><td>' + year + '</td><td>' + (fraction == null ? 'No survey' : Math.round(fraction * 100) + '%') +
          '</td><td>' + (height == null ? '—' : height.toFixed(1) + ' m') + '</td></tr>';
      });
      h += '</tbody></table><p class="note">Coverage shows the share of the footprint with a building signal above 1.8 m. Height is the 90th percentile of positive building heights. The signal fell between ' + p.scan.last + ' and ' + p.scan.absent + '. The scans alone cannot date a demolition.</p>';
    }
    if (p.crosscheck) h += '<p>' + esc(p.crosscheck) + '</p>';
    if (p.position) h += '<p class="note">' + esc(p.position) + '</p>';
    if (p.observed) h += '<p>Documented here or nearby in ' + p.observed + '.</p>';
    if (p.w && !p.terrain) h += '<p>' + esc(p.w) + '</p>';
    if (p.h) h += '<h2>What happened</h2><p>' + esc(p.h) + '</p>';
    if (p.r) h += '<h2>What is there now</h2><p>' + esc(p.r) + '</p>';
    if (p.loc) h += '<h2>Where</h2><p>' + esc(p.loc) + '</p>';
    if (!p.unplaced) h += '<div class="btnrow"><button type="button" class="btn" id="zoomto">Zoom to it</button>';
    if (p.ll) {
      h += '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + p.ll[0].toFixed(6) + ',' + p.ll[1].toFixed(6) + '">Open in Google Maps</a>';
      h += '<button type="button" class="btn" id="copyll">Copy coordinates</button>';
    }
    if (!p.unplaced) h += '</div>';
    if (p.see && p.see.length) {
      h += '<h2>Look for it on</h2><div class="btnrow">';
      p.see.forEach(function (id) { if (layerDefs[id]) h += '<button type="button" class="btn seebtn" data-id="' + id + '">' + esc(layerDefs[id].name) + '</button>'; });
      h += '</div>';
    }
    if (!p.unplaced) {
      var others = places.filter(function (other) {
        return other !== p && Math.hypot(other.e-p.e, other.nn-p.nn) < 12;
      });
      if (others.length) {
        h += '<h2>Other records within 12 m</h2>';
        others.forEach(function (other) {
          h += '<p><a href="#' + esc(other.id) + '">' + esc(other.n) + '</a></p>';
        });
      }
    }
    h += '<h2>Archive photographs</h2>';
    if (p.ph && p.ph.length) {
      h += '<ul>';
      p.ph.forEach(function (x) {
        h += '<li>' + linkOrText(x.c || 'Photo', x.u) + (x.y ? ', ' + esc(x.y) : '') + (x.h ? ' <span class="note">(' + esc(x.h) + ')</span>' : '') + '</li>';
      });
      h += '</ul>';
    } else {
      h += '<p class="note">No archive photograph is linked to this record.</p>';
    }
    if (p.accounts && p.accounts.length) {
      h += '<h2>Related accounts</h2>';
      p.accounts.forEach(function (a) {
        h += '<details><summary>' + esc(a.name) + '</summary><p>' + esc(a.text) + ' ' + esc(a.end) + '</p></details>';
      });
    }
    if (p.notes) h += '<details><summary>Original research notes (may predate updates)</summary><p>' + esc(p.notes) + '</p></details>';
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
    $('detailbody').querySelectorAll('canvas').forEach(function (c) { compareSurvey(c,p); });
    if ($('zoomto')) $('zoomto').addEventListener('click', function () { zoomTo(p); });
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
    var z = Math.max(map.getZoom(), p.terrain ? 5.75 : 4.75);
    map.flyTo([p.nn, p.e], z, { duration: 0.6 });
  }

  var listScroll = 0;
  function select(id, pan) {
    if (!selected) listScroll = $('panel').scrollTop;
    var prev = selected ? byId[selected] : null;
    selected = id && byId[id] ? id : null;
    if (prev && !prev.unplaced) restyle(prev);
    $('masthead').hidden = !!selected;
    if (!selected) {
      $('detail').hidden = true; $('listview').hidden = false;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      refresh();
      $('panel').scrollTop = listScroll;
      return;
    }
    var p = byId[selected];
    if (p.terrain) { $('fade').value = 100; setLayer('local', true); }
    showDetail(p);
    if (!p.unplaced) {
      if (!map.hasLayer(p._group)) p._group.addTo(map);
      restyle(p);
      if (pan) zoomTo(p);
      else if (!map.getBounds().pad(-0.1).contains([p.nn, p.e])) map.panTo([p.nn, p.e]);
    }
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
    $('yr').setAttribute('aria-valuetext', all ? 'All years' : String(y));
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
  function changeScope() {
    var value = $('scope').value;
    if (['terrain','pit','foundation','rise'].includes(value)) {
      $('allyears').checked = true;
      $('fade').value = 100;
      setLayer('local', true);
      var bounds = L.latLngBounds(places.filter(function (p) {
        return p.terrain && (value === 'terrain' || value === p.k);
      }).map(function (p) { return [p.nn,p.e]; }));
      if (bounds.isValid()) map.fitBounds(bounds, {padding:[20,55], maxZoom:4, animate:false});
    }
    applyYear();
  }
  $('scope').addEventListener('change', changeScope);
  $('reset').addEventListener('click', function () {
    $('scope').value = 'all';
    if (topId === 'local') setLayer('today',false);
    $('allyears').checked = true;
    $('showtraces').checked = filters.traces = true;
    filters.q = $('q').value = '';
    [filters.status, filters.kind].forEach(function (group) {
      Object.keys(group).forEach(function (key) { delete group[key]; });
    });
    document.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed','false'); });
    applyYear();
  });
  $('pins').addEventListener('click', function () {
    var hide = this.getAttribute('aria-pressed') === 'true';
    this.setAttribute('aria-pressed', String(!hide));
    this.textContent = hide ? 'Show pins' : 'Hide pins';
    ['sites','traces','pick'].forEach(function (pane) { map.getPane(pane).hidden = hide; });
  });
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
    data.forEach(function (p) {
      byId[p.id] = p;
      p.search = [p.n,p.et,p.aliases,KIND[p.k],p.w,p.loc,p.crosscheck,p.h,
        (p.accounts || []).map(function (a) { return a.name; }),
        (p.src || []).map(function (a) { return a.c; })].join(' ').toLowerCase();
      (p.unplaced ? archive : places).push(p);
    });
    $('scope').lastElementChild.textContent += ' (' + archive.length + ')';

    var terrainCount = places.filter(function (p) { return p.terrain; }).length;
    $('lede').innerHTML = '<b>' + places.length + '</b> mapped records · <a href="?scope=terrain">' + terrainCount + ' unexplained terrain features</a>';
    buildLayers(); buildChips(); applyYear(); drawSpark();
    var scope = new URLSearchParams(location.search).get('scope');
    if (scope && Array.from($('scope').options).some(function (o) { return o.value === scope; })) {
      $('scope').value = scope;
      changeScope();
    }
    var id = location.hash.replace(/^#/, '');
    if (id && byId[id]) {
      if (byId[id].unplaced) { $('scope').value = 'archive'; refresh(); }
      select(id, true);
    }
  }).catch(function (err) {
    $('lede').textContent = 'The list of places could not be loaded (' + err.message + '). Reload the page to try again.';
  });
})();
