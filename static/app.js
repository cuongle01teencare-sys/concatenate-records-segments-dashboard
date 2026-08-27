const PAGE_SIZE = 25;
const DEBOUNCE_MS = 450;
const POST_LOAD_REFRESH_MS = 5 * 60 * 1000;
const CHART_SESSION_LIMIT = 14;

const i18n = {
  en: {
    appTitle: "Records Dashboard",
    appSubtitle: "Explore GCS capture sessions and concatenated WebM outputs.",
    segmentDefinitionsTitle: "Segment notes",
    segmentDefinitions: "segment_a is the capture room/folder, segment_b is the session folder, and segment_c is the participant/student folder inside participants.",
    bucket: "Bucket",
    blobPrefix: "Blob prefix",
    segmentA: "Segment A",
    segmentB: "Segment B",
    segmentC: "Segment C",
    totalSessions: "Total Sessions",
    totalSegmentC: "Total Segment C",
    segmentCConcatenated: "Segment C Concatenated",
    segmentCFailureRate: "Segment C Failure Rate",
    segmentBFromC: "Segment B From C",
    segmentBDirect: "Segment B Direct",
    fromCRate: "From C Rate",
    directRate: "Direct Rate",
    charts: "Charts",
    chartsSubtitle: "Drawn live from the sessions currently loaded below.",
    chartCompletionTitle: "Segment C completion",
    chartCompletionSub: "Concatenated vs missing across all loaded segment_c",
    chartCoverageTitle: "Session output coverage",
    chartCoverageSub: "How many sessions have from_c / direct outputs",
    chartPerSessionTitle: "Per-session segment_c completion",
    chartPerSessionSub: "Worst-completion sessions first (done vs missing)",
    chartChunksTitle: "Source chunk distribution",
    chartChunksSub: "Sessions grouped by source WebM chunk count",
    chartNoData: "Load sessions to draw this chart.",
    legendDone: "Concatenated",
    legendMissing: "Missing",
    covBoth: "Both",
    covFromC: "From C only",
    covDirect: "Direct only",
    covNone: "Neither",
    backlogs: "Backlogs",
    refresh: "Refresh",
    loadMore: "Load More",
    previous: "Previous",
    next: "Next",
    theme: "Theme",
    loadBacklogs: "Load Backlogs",
    loadMoreBacklogs: "Load More Backlogs",
    ready: "Ready",
    expandAll: "Expand all",
    collapseAll: "Collapse all",
    sortLabel: "Sort",
    sortPath: "Path (default)",
    sortCompletionDesc: "C success ↓",
    sortCompletionAsc: "C success ↑",
    sortFailureDesc: "C failure ↓",
    sortChunksDesc: "Chunks ↓",
    sortSegmentB: "Segment B name",
    rangeLabel: "C success %",
    reset: "Reset",
    showingOf: "shown",
    openFolderA: "Open segment_a folder in Google Cloud Console.",
    openFolderB: "Open segment_b folder in Google Cloud Console.",
    openFolderC: "Open segment_c participant folder in Google Cloud Console.",
    sessionDeeplink: "Session deeplink",
    completionRate: "C completion rate",
    sessions_loaded: "sessions loaded",
    page: "Page",
  },
  vi: {
    appTitle: "Dashboard bản ghi",
    appSubtitle: "Explore dữ liệu GCS theo buổi, participant và output WebM đã ghép.",
    segmentDefinitionsTitle: "Ghi chú segment",
    segmentDefinitions: "segment_a là thư mục/phòng capture, segment_b là thư mục buổi học/session, segment_c là thư mục participant/student bên trong participants.",
    bucket: "Bucket",
    blobPrefix: "Blob prefix",
    segmentA: "Segment A",
    segmentB: "Segment B",
    segmentC: "Segment C",
    totalSessions: "Tổng số buổi",
    totalSegmentC: "Tổng segment C",
    segmentCConcatenated: "Segment C đã ghép",
    segmentCFailureRate: "Tỉ lệ lỗi segment C",
    segmentBFromC: "Segment B từ C",
    segmentBDirect: "Segment B trực tiếp",
    fromCRate: "Tỉ lệ từ C",
    directRate: "Tỉ lệ trực tiếp",
    charts: "Biểu đồ",
    chartsSubtitle: "Vẽ trực tiếp từ các session đang load bên dưới.",
    chartCompletionTitle: "Tỉ lệ hoàn thành segment C",
    chartCompletionSub: "Đã ghép so với còn thiếu trên toàn bộ segment_c đã load",
    chartCoverageTitle: "Độ phủ output theo buổi",
    chartCoverageSub: "Số buổi có output from_c / direct",
    chartPerSessionTitle: "Hoàn thành segment_c theo từng buổi",
    chartPerSessionSub: "Buổi hoàn thành thấp nhất lên trước (xong vs thiếu)",
    chartChunksTitle: "Phân phối số chunk nguồn",
    chartChunksSub: "Nhóm buổi theo số chunk WebM nguồn",
    chartNoData: "Load session để vẽ biểu đồ này.",
    legendDone: "Đã ghép",
    legendMissing: "Còn thiếu",
    covBoth: "Cả hai",
    covFromC: "Chỉ from C",
    covDirect: "Chỉ direct",
    covNone: "Không có",
    backlogs: "Backlogs",
    refresh: "Refresh",
    loadMore: "Load thêm",
    previous: "Trước",
    next: "Sau",
    theme: "Theme",
    loadBacklogs: "Load backlogs",
    loadMoreBacklogs: "Load thêm backlogs",
    ready: "Sẵn sàng",
    expandAll: "Mở tất cả",
    collapseAll: "Đóng tất cả",
    sortLabel: "Sắp xếp",
    sortPath: "Path (mặc định)",
    sortCompletionDesc: "C thành công ↓",
    sortCompletionAsc: "C thành công ↑",
    sortFailureDesc: "C thất bại ↓",
    sortChunksDesc: "Chunks ↓",
    sortSegmentB: "Tên segment B",
    rangeLabel: "% C thành công",
    reset: "Reset",
    showingOf: "hiển thị",
    openFolderA: "Mở thư mục segment_a trên Google Cloud Console.",
    openFolderB: "Mở thư mục segment_b trên Google Cloud Console.",
    openFolderC: "Mở thư mục participant segment_c trên Google Cloud Console.",
    sessionDeeplink: "Deeplink buổi",
    completionRate: "Tỉ lệ C hoàn thành",
    sessions_loaded: "sessions đã load",
    page: "Trang",
  },
};

const state = {
  sessionMap: new Map(),
  sessions: [],
  backlogs: [],
  // Rows are CLOSED by default. We only track the ones the user explicitly opened.
  openRows: new Set(),
  nextPageToken: null,
  nextBacklogPageToken: null,
  loading: false,
  loadingBacklogs: false,
  selectedBacklogName: "",
  page: 0,
  sortKey: "path",
  rateMin: 0,
  rateMax: 100,
  excludeFullFailure: false,
  debounceTimer: null,
  refreshTimer: null,
  lastMeta: null,
  activeRequestId: 0,
  lang: localStorage.getItem("dashboard_lang") || "en",
  theme: localStorage.getItem("dashboard_theme") || "light",
};

const els = {
  bucket: document.getElementById("bucketInput"),
  prefix: document.getElementById("prefixInput"),
  segmentA: document.getElementById("segmentAInput"),
  segmentB: document.getElementById("segmentBInput"),
  segmentC: document.getElementById("segmentCInput"),
  refresh: document.getElementById("refreshButton"),
  theme: document.getElementById("themeButton"),
  language: document.getElementById("languageButton"),
  loadMore: document.getElementById("loadMoreButton"),
  prev: document.getElementById("prevPageButton"),
  next: document.getElementById("nextPageButton"),
  expandAll: document.getElementById("expandAllButton"),
  collapseAll: document.getElementById("collapseAllButton"),
  sortSelect: document.getElementById("sortSelect"),
  rateMin: document.getElementById("rateMin"),
  rateMax: document.getElementById("rateMax"),
  resetFilters: document.getElementById("resetFiltersButton"),
  loadAllOk: document.getElementById("loadAllOkButton"),
  presetChips: document.querySelectorAll(".presetChips .chip"),
  status: document.getElementById("statusText"),
  scan: document.getElementById("scanText"),
  body: document.getElementById("sessionsBody"),
  tableCount: document.getElementById("tableCount"),
  pageInfo: document.getElementById("pageInfo"),
  totalSessions: document.getElementById("totalSessions"),
  totalSegmentC: document.getElementById("totalSegmentC"),
  segmentCConcatenated: document.getElementById("segmentCConcatenated"),
  segmentCFailureRate: document.getElementById("segmentCFailureRate"),
  segmentBFromC: document.getElementById("segmentBFromC"),
  segmentBDirect: document.getElementById("segmentBDirect"),
  segmentBFromCRate: document.getElementById("segmentBFromCRate"),
  segmentBDirectRate: document.getElementById("segmentBDirectRate"),
  chartCompletion: document.getElementById("chartCompletion"),
  chartCoverage: document.getElementById("chartCoverage"),
  chartPerSession: document.getElementById("chartPerSession"),
  chartChunks: document.getElementById("chartChunks"),
  loadBacklogs: document.getElementById("loadBacklogsButton"),
  loadMoreBacklogs: document.getElementById("loadMoreBacklogsButton"),
  backlogStatus: document.getElementById("backlogStatus"),
  backlogList: document.getElementById("backlogList"),
  backlogContent: document.getElementById("backlogContent"),
};

function t(key) {
  return i18n[state.lang][key] || i18n.en[key] || key;
}

function filters() {
  return {
    bucket: els.bucket.value.trim() || "meet-captures-2026",
    prefix: els.prefix.value.trim(),
    segment_a: els.segmentA.value.trim(),
    segment_b: els.segmentB.value.trim(),
    segment_c: els.segmentC.value.trim(),
  };
}

function debounceReload() {
  window.clearTimeout(state.debounceTimer);
  state.debounceTimer = window.setTimeout(() => {
    startRefresh({
      replaceOnFirstPage: true,
      reason: state.lang === "vi" ? "Filter thay đổi" : "Filters changed",
    });
  }, DEBOUNCE_MS);
}

function scheduleRefreshAfterLoad() {
  window.clearTimeout(state.refreshTimer);
  state.refreshTimer = window.setTimeout(() => {
    startRefresh({
      replaceOnFirstPage: false,
      reason: state.lang === "vi" ? "Refresh theo lịch" : "Scheduled refresh",
    });
  }, POST_LOAD_REFRESH_MS);
}

async function startRefresh({
  replaceOnFirstPage,
  reason,
}) {
  state.nextPageToken = null;
  state.page = 0;

  await loadPage({
    replaceOnFirstPage,
    reason,
  });

  if (state.backlogs.length === 0 && !state.loadingBacklogs) {
    await resetAndLoadBacklogs();
  }
}

async function loadPage({
  replaceOnFirstPage = false,
  reason = "Loading",
} = {}) {
  if (state.loading) return;

  const requestId = state.activeRequestId + 1;
  state.activeRequestId = requestId;
  state.loading = true;
  setStatus(`${reason}: ${state.lang === "vi" ? "đang load GCS page..." : "loading GCS page..."}`, true);
  renderControls();

  const params = new URLSearchParams({
    ...filters(),
    max_sessions: String(PAGE_SIZE),
    gcs_page_size: "1000",
    max_gcs_pages: "30",
  });

  if (state.nextPageToken) {
    params.set("page_token", state.nextPageToken);
  }

  const isFirstPage = !state.nextPageToken;

  try {
    const response = await fetch(`/api/sessions?${params.toString()}`);

    if (!response.ok) {
      throw new Error(await response.text());
    }

    if (requestId !== state.activeRequestId) {
      return;
    }

    const payload = await response.json();

    if (replaceOnFirstPage && isFirstPage) {
      state.sessionMap = new Map();
      state.openRows = new Set();
    }

    mergeSessions(payload.sessions);
    state.nextPageToken = payload.next_page_token;
    state.lastMeta = payload;

    setStatus(
      payload.has_more
        ? (state.lang === "vi" ? "Đã load page. Còn dữ liệu để load thêm." : "Loaded page. More data available.")
        : (state.lang === "vi" ? "Đã load hết phần matching. Refresh tiếp theo sau 5 phút nghỉ." : "Loaded all matching pages. Next refresh is scheduled after a 5-minute pause.")
    );

    if (!payload.has_more) {
      scheduleRefreshAfterLoad();
    }
  } catch (error) {
    setStatus(`Load failed: ${error.message}`);
    scheduleRefreshAfterLoad();
  } finally {
    if (requestId === state.activeRequestId) {
      state.loading = false;
      render();
      renderControls();
    }
  }
}

function mergeSessions(items) {
  for (const item of items) {
    state.sessionMap.set(item.session_path, item);
  }

  state.sessions = Array.from(state.sessionMap.values()).sort((a, b) => (
    a.session_path.localeCompare(b.session_path)
  ));
}

function render() {
  applyLanguage();
  renderMetrics();
  renderCharts();
  renderSessions();
  renderBacklogs();
}

function renderMetrics() {
  const totalSessions = state.sessions.length;
  const totalSegmentC = sum("segment_c_total");
  const totalSegmentCConcatenated = sum("segment_c_concatenated");
  const fromC = state.sessions.filter((item) => item.segment_b_from_c_concatenated).length;
  const direct = state.sessions.filter((item) => item.segment_b_direct_concatenated).length;
  const cFailureRate = totalSegmentC ? 1 - (totalSegmentCConcatenated / totalSegmentC) : 0;

  els.totalSessions.textContent = fmtInt(totalSessions);
  els.totalSegmentC.textContent = fmtInt(totalSegmentC);
  els.segmentCConcatenated.textContent = fmtInt(totalSegmentCConcatenated);
  els.segmentCFailureRate.textContent = fmtPct(cFailureRate);
  els.segmentBFromC.textContent = fmtInt(fromC);
  els.segmentBDirect.textContent = fmtInt(direct);
  els.segmentBFromCRate.textContent = fmtPct(totalSessions ? fromC / totalSessions : 0);
  els.segmentBDirectRate.textContent = fmtPct(totalSessions ? direct / totalSessions : 0);
}

/* ------------------------------------------------------------------ */
/* Charts (dependency-free inline SVG, drawn from loaded sessions)     */
/* ------------------------------------------------------------------ */

function renderCharts() {
  renderCompletionChart();
  renderCoverageChart();
  renderPerSessionChart();
  renderChunkChart();
}

function noData(el) {
  el.innerHTML = `<div class="chartEmpty">${t("chartNoData")}</div>`;
}

function svgWrap(inner, viewBox) {
  return `<svg viewBox="${viewBox}" class="chartSvg" role="img" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
}

function renderCompletionChart() {
  const el = els.chartCompletion;
  if (!el) return;

  const total = sum("segment_c_total");
  const done = sum("segment_c_concatenated");

  if (total === 0) {
    noData(el);
    return;
  }

  const missing = total - done;
  const pct = done / total;
  const cx = 90;
  const cy = 90;
  const r = 68;
  const stroke = 26;
  const circ = 2 * Math.PI * r;
  const doneLen = circ * pct;

  const legend = `
    <div class="chartLegend">
      <span><i class="swatch" style="background:var(--chart-done)"></i>${t("legendDone")} · ${fmtInt(done)}</span>
      <span><i class="swatch" style="background:var(--chart-missing)"></i>${t("legendMissing")} · ${fmtInt(missing)}</span>
    </div>`;

  const donut = svgWrap(`
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--chart-missing)" stroke-width="${stroke}"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--chart-done)" stroke-width="${stroke}"
      stroke-dasharray="${doneLen.toFixed(2)} ${circ.toFixed(2)}" stroke-linecap="butt"
      transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donutValue">${fmtPct(pct)}</text>
    <text x="${cx}" y="${cy + 18}" text-anchor="middle" class="donutLabel">${fmtInt(done)} / ${fmtInt(total)}</text>
  `, "0 0 180 180");

  el.innerHTML = `<div class="donutWrap">${donut}${legend}</div>`;
}

function renderCoverageChart() {
  const el = els.chartCoverage;
  if (!el) return;

  const n = state.sessions.length;
  if (n === 0) {
    noData(el);
    return;
  }

  let both = 0;
  let fromCOnly = 0;
  let directOnly = 0;
  let none = 0;

  for (const s of state.sessions) {
    const f = !!s.segment_b_from_c_concatenated;
    const d = !!s.segment_b_direct_concatenated;
    if (f && d) both += 1;
    else if (f) fromCOnly += 1;
    else if (d) directOnly += 1;
    else none += 1;
  }

  const rows = [
    { label: t("covBoth"), value: both, color: "var(--chart-done)" },
    { label: t("covFromC"), value: fromCOnly, color: "var(--chart-bar)" },
    { label: t("covDirect"), value: directOnly, color: "var(--chart-accent)" },
    { label: t("covNone"), value: none, color: "var(--chart-missing)" },
  ];

  const max = Math.max(1, ...rows.map((r) => r.value));
  const w = 320;
  const barH = 22;
  const gap = 16;
  const left = 96;
  const right = 40;
  const top = 8;
  const h = top * 2 + rows.length * barH + (rows.length - 1) * gap;

  const bars = rows.map((row, i) => {
    const y = top + i * (barH + gap);
    const bw = (row.value / max) * (w - left - right);
    return `
      <text x="${left - 10}" y="${y + barH / 2}" text-anchor="end" dominant-baseline="central" class="barLabel">${escapeHtml(row.label)}</text>
      <rect x="${left}" y="${y}" width="${(w - left - right)}" height="${barH}" rx="4" class="barTrack"/>
      <rect x="${left}" y="${y}" width="${Math.max(0, bw).toFixed(2)}" height="${barH}" rx="4" fill="${row.color}"/>
      <text x="${left + Math.max(bw, 0) + 8}" y="${y + barH / 2}" dominant-baseline="central" class="barValue">${fmtInt(row.value)}</text>
    `;
  }).join("");

  el.innerHTML = svgWrap(bars, `0 0 ${w} ${h}`);
}

function renderPerSessionChart() {
  const el = els.chartPerSession;
  if (!el) return;

  const withC = state.sessions.filter((s) => (s.segment_c_total || 0) > 0);
  if (withC.length === 0) {
    noData(el);
    return;
  }

  const sorted = withC.slice().sort((a, b) => (
    (b.segment_c_failure_rate || 0) - (a.segment_c_failure_rate || 0)
  )).slice(0, CHART_SESSION_LIMIT);

  const w = 340;
  const barH = 16;
  const gap = 10;
  const left = 116;
  const right = 12;
  const top = 6;
  const h = top * 2 + sorted.length * barH + (sorted.length - 1) * gap;
  const trackW = w - left - right;

  const bars = sorted.map((s, i) => {
    const y = top + i * (barH + gap);
    const total = s.segment_c_total || 0;
    const done = s.segment_c_concatenated || 0;
    const doneW = total ? (done / total) * trackW : 0;
    const missW = trackW - doneW;
    const short = shortSessionLabel(s.segment_b);
    return `
      <text x="${left - 8}" y="${y + barH / 2}" text-anchor="end" dominant-baseline="central" class="barLabel mono"><title>${escapeHtml(s.segment_b)}</title>${escapeHtml(short)}</text>
      <rect x="${left}" y="${y}" width="${trackW}" height="${barH}" rx="3" class="barTrack"/>
      <rect x="${left}" y="${y}" width="${doneW.toFixed(2)}" height="${barH}" rx="3" fill="var(--chart-done)"/>
      <rect x="${(left + doneW + (doneW > 2 && missW > 2 ? 2 : 0)).toFixed(2)}" y="${y}" width="${Math.max(0, missW - (doneW > 2 && missW > 2 ? 2 : 0)).toFixed(2)}" height="${barH}" rx="3" fill="var(--chart-missing)"/>
      <text x="${w - right}" y="${y + barH / 2}" text-anchor="end" dominant-baseline="central" class="barValueTiny">${done}/${total}</text>
    `;
  }).join("");

  const legend = `
    <div class="chartLegend">
      <span><i class="swatch" style="background:var(--chart-done)"></i>${t("legendDone")}</span>
      <span><i class="swatch" style="background:var(--chart-missing)"></i>${t("legendMissing")}</span>
    </div>`;

  el.innerHTML = svgWrap(bars, `0 0 ${w} ${h}`) + legend;
}

function renderChunkChart() {
  const el = els.chartChunks;
  if (!el) return;

  const values = state.sessions.map((s) => s.source_chunks || 0);
  if (values.length === 0) {
    noData(el);
    return;
  }

  const buckets = [
    { label: "0", test: (v) => v === 0, count: 0 },
    { label: "1–5", test: (v) => v >= 1 && v <= 5, count: 0 },
    { label: "6–20", test: (v) => v >= 6 && v <= 20, count: 0 },
    { label: "21–50", test: (v) => v >= 21 && v <= 50, count: 0 },
    { label: "51–100", test: (v) => v >= 51 && v <= 100, count: 0 },
    { label: "100+", test: (v) => v > 100, count: 0 },
  ];

  for (const v of values) {
    for (const b of buckets) {
      if (b.test(v)) { b.count += 1; break; }
    }
  }

  const w = 340;
  const h = 180;
  const left = 28;
  const right = 8;
  const top = 12;
  const bottom = 34;
  const plotW = w - left - right;
  const plotH = h - top - bottom;
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const slot = plotW / buckets.length;
  const barW = slot * 0.62;

  const gridLines = [0, 0.5, 1].map((f) => {
    const y = top + plotH - f * plotH;
    return `<line x1="${left}" y1="${y}" x2="${w - right}" y2="${y}" class="gridLine"/>
      <text x="${left - 6}" y="${y}" text-anchor="end" dominant-baseline="central" class="axisTick">${Math.round(f * max)}</text>`;
  }).join("");

  const bars = buckets.map((b, i) => {
    const bh = (b.count / max) * plotH;
    const x = left + i * slot + (slot - barW) / 2;
    const y = top + plotH - bh;
    return `
      <rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${bh.toFixed(2)}" rx="3" fill="var(--chart-bar)"><title>${b.label}: ${b.count}</title></rect>
      ${b.count > 0 ? `<text x="${(x + barW / 2).toFixed(2)}" y="${(y - 5).toFixed(2)}" text-anchor="middle" class="barValueTiny">${b.count}</text>` : ""}
      <text x="${(x + barW / 2).toFixed(2)}" y="${h - bottom + 16}" text-anchor="middle" class="axisTick">${b.label}</text>
    `;
  }).join("");

  el.innerHTML = svgWrap(gridLines + bars, `0 0 ${w} ${h}`);
}

function shortSessionLabel(name) {
  const s = String(name || "");
  if (s.length <= 16) return s;
  return `${s.slice(0, 7)}…${s.slice(-6)}`;
}

/* ------------------------------------------------------------------ */
/* Sessions table                                                      */
/* ------------------------------------------------------------------ */

function isRowOpen(path) {
  return state.openRows.has(path);
}

// Client-side sort + range filter over the already-loaded sessions.
function visibleSessions() {
  const min = Math.min(state.rateMin, state.rateMax);
  const max = Math.max(state.rateMin, state.rateMax);
  let ranged = (min <= 0 && max >= 100)
    ? state.sessions.slice()
    : state.sessions.filter((s) => {
        const rate = segmentCSuccessRate(s) * 100;
        return rate >= min - 1e-6 && rate <= max + 1e-6;
      });

  if (state.excludeFullFailure) {
    // failure != 100%  ->  at least one segment_c concatenated
    ranged = ranged.filter((s) => (s.segment_c_failure_rate || 0) < 1 - 1e-6);
  }

  return sortSessions(ranged);
}

function sortSessions(list) {
  const sr = (s) => segmentCSuccessRate(s);
  const byPath = (a, b) => a.session_path.localeCompare(b.session_path);

  switch (state.sortKey) {
    case "completion_desc":
      return list.sort((a, b) => (sr(b) - sr(a)) || byPath(a, b));
    case "completion_asc":
      return list.sort((a, b) => (sr(a) - sr(b)) || byPath(a, b));
    case "failure_desc":
      return list.sort((a, b) => ((b.segment_c_failure_rate || 0) - (a.segment_c_failure_rate || 0)) || byPath(a, b));
    case "chunks_desc":
      return list.sort((a, b) => ((b.source_chunks || 0) - (a.source_chunks || 0)) || byPath(a, b));
    case "segmentb":
      return list.sort((a, b) => a.segment_b.localeCompare(b.segment_b) || byPath(a, b));
    case "path":
    default:
      return list.sort(byPath);
  }
}

function filtersActive() {
  return state.sortKey !== "path" || state.rateMin > 0 || state.rateMax < 100 || state.excludeFullFailure;
}

function renderSessions() {
  const visible = visibleSessions();
  const maxPage = Math.max(0, Math.ceil(visible.length / PAGE_SIZE) - 1);
  if (state.page > maxPage) state.page = maxPage;

  const start = state.page * PAGE_SIZE;
  const pageItems = visible.slice(start, start + PAGE_SIZE);

  els.body.innerHTML = pageItems.length
    ? pageItems.map((item) => sessionRowHtml(item)).join("")
    : `<div class="emptyState">${state.lang === "vi" ? "Không có session nào khớp bộ lọc." : "No sessions match the current filter."}</div>`;

  const loaded = state.sessions.length;
  els.tableCount.textContent = (visible.length !== loaded)
    ? `${fmtInt(visible.length)} / ${fmtInt(loaded)} ${t("sessions_loaded")}`
    : `${fmtInt(loaded)} ${t("sessions_loaded")}`;
  els.pageInfo.textContent = `${t("page")} ${state.page + 1} / ${Math.max(1, Math.ceil(visible.length / PAGE_SIZE))} (${PAGE_SIZE} rows/page)`;

  if (state.lastMeta) {
    els.scan.textContent = `Prefix: ${state.lastMeta.effective_prefix} | Last scan: ${state.lastMeta.scanned_blobs} blobs, ${state.lastMeta.scanned_pages} pages`;
  } else {
    els.scan.textContent = "";
  }

  for (const row of els.body.querySelectorAll(".sessionRow")) {
    const path = row.dataset.path;
    const summary = row.querySelector(".sessionSummary");
    summary.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      toggleRow(path);
    });
    summary.addEventListener("keydown", (event) => {
      if (event.target.closest("a")) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleRow(path);
      }
    });
  }
}

function sessionRowHtml(item) {
  const open = isRowOpen(item.session_path);
  const segmentBLink = gcsFolderLink(item.segment_b_prefix);
  const segmentALink = gcsFolderLink(segmentAPrefix(item));
  const caret = open ? "▾" : "▸";

  return `
    <article class="sessionRow ${open ? "open" : ""}" data-path="${escapeHtml(item.session_path)}">
      <div class="sessionSummary" role="button" tabindex="0" aria-expanded="${open}" title="${open ? (state.lang === "vi" ? "Bấm để đóng chi tiết." : "Click to collapse details.") : (state.lang === "vi" ? "Bấm để mở chi tiết segment_c." : "Click to expand segment_c details.")}">
        <div class="mono cellA"><span class="caret">${caret}</span><a href="${segmentALink}" target="_blank" rel="noreferrer" title="${t("openFolderA")}">${escapeHtml(item.segment_a)}</a></div>
        <div class="mono"><a href="${segmentBLink}" target="_blank" rel="noreferrer" title="${t("openFolderB")}">${escapeHtml(item.segment_b)}</a></div>
        <div>${fmtInt(item.segment_c_total)}</div>
        <div>${fmtInt(item.segment_c_concatenated)}</div>
        <div>${failureCell(item.segment_c_failure_rate)}</div>
        <div>${boolWithLink(item.segment_b_from_c_concatenated, item.segment_b_from_c_blob)}</div>
        <div>${boolWithLink(item.segment_b_direct_concatenated, item.segment_b_direct_blob)}</div>
        <div>${fmtInt(item.source_chunks)}</div>
      </div>
      <div class="sessionDetails">
        <div class="detailGrid">
          <article><span>segment_a</span><strong class="mono"><a href="${segmentALink}" target="_blank" rel="noreferrer" title="${t("openFolderA")}">${escapeHtml(item.segment_a)}</a></strong></article>
          <article><span>segment_b</span><strong class="mono"><a href="${segmentBLink}" target="_blank" rel="noreferrer" title="${t("openFolderB")}">${escapeHtml(item.segment_b)}</a></strong></article>
          <article><span>${t("completionRate")}</span><strong>${completionBar(segmentCSuccessRate(item))}</strong></article>
          <article><span>${t("sessionDeeplink")}</span><strong><a href="${segmentBLink}" target="_blank" rel="noreferrer">Open segment_b</a></strong></article>
        </div>
        <div class="segmentCList">
          ${segmentCDetailsHtml(item)}
        </div>
      </div>
    </article>
  `;
}

function completionBar(rate) {
  const pct = Math.round(rate * 100);
  return `<span class="miniBarWrap" title="${fmtPct(rate)}"><span class="miniBar"><span class="miniBarFill" style="width:${pct}%"></span></span><span class="miniBarText">${fmtPct(rate)}</span></span>`;
}

function failureCell(rate) {
  const cls = rate === 0 ? "ok" : (rate >= 0.5 ? "no" : "warn");
  return `<span class="${cls}">${fmtPct(rate)}</span>`;
}

function segmentCDetailsHtml(item) {
  const details = item.segment_c_details || [];

  if (details.length === 0) {
    return `<div class="emptyState">${state.lang === "vi" ? "Không có segment_c trong phần đã load." : "No segment_c in this loaded slice."}</div>`;
  }

  return details.map((detail) => `
    <div class="segmentCItem">
      <div class="mono"><a href="${gcsFolderLink(segmentCPrefix(item, detail.segment_c))}" target="_blank" rel="noreferrer" title="${t("openFolderC")}">${escapeHtml(detail.segment_c)}</a></div>
      <div>${fmtInt(detail.source_chunks)} chunks</div>
      <div>${detail.concatenated ? `<span class="ok">100%</span>` : `<span class="no">0%</span>`}</div>
      <div>${detail.concatenated_blob ? `<a href="${gcsObjectLink(detail.concatenated_blob)}" target="_blank" rel="noreferrer">concatenated</a>` : `<span class="no">${state.lang === "vi" ? "chưa có output" : "missing output"}</span>`}</div>
    </div>
  `).join("");
}

function toggleRow(path) {
  if (state.openRows.has(path)) {
    state.openRows.delete(path);
  } else {
    state.openRows.add(path);
  }

  renderSessions();
}

function expandAllRows() {
  state.openRows = new Set(state.sessions.map((s) => s.session_path));
  renderSessions();
}

function collapseAllRows() {
  state.openRows = new Set();
  renderSessions();
}

function segmentCSuccessRate(item) {
  return item.segment_c_total
    ? item.segment_c_concatenated / item.segment_c_total
    : 0;
}

function boolWithLink(value, blobName) {
  if (!value) {
    return `<span class="no">No</span>`;
  }

  if (!blobName) {
    return `<span class="ok">Yes</span>`;
  }

  return `<a class="ok" href="${gcsObjectLink(blobName)}" target="_blank" rel="noreferrer">Yes</a>`;
}

/* ------------------------------------------------------------------ */
/* GCS deeplinks                                                       */
/* ------------------------------------------------------------------ */

function segmentAPrefix(item) {
  return `captures/${item.segment_a}/`;
}

function segmentCPrefix(item, segmentC) {
  return `${item.session_path}/participants/${segmentC}/`;
}

function gcsObjectLink(blobName) {
  const bucket = encodeURIComponent(filters().bucket);
  const encodedBlob = String(blobName).split("/").map(encodeURIComponent).join("/");
  return `https://console.cloud.google.com/storage/browser/_details/${bucket}/${encodedBlob}`;
}

function gcsFolderLink(prefix) {
  const bucket = encodeURIComponent(filters().bucket);
  const encodedPrefix = String(prefix || "").replace(/\/$/, "").split("/").map(encodeURIComponent).join("/");
  return `https://console.cloud.google.com/storage/browser/${bucket}/${encodedPrefix}`;
}

/* ------------------------------------------------------------------ */

function renderControls() {
  const maxPage = Math.max(0, Math.ceil(visibleSessions().length / PAGE_SIZE) - 1);
  const hasSessions = state.sessions.length > 0;

  els.refresh.disabled = state.loading;
  els.loadMore.disabled = state.loading || !state.nextPageToken;
  els.prev.disabled = state.loading || state.page <= 0;
  els.next.disabled = state.loading || state.page >= maxPage;
  if (els.expandAll) els.expandAll.disabled = !hasSessions;
  if (els.collapseAll) els.collapseAll.disabled = !hasSessions;
  if (els.resetFilters) els.resetFilters.disabled = !filtersActive();
  if (els.loadAllOk) {
    els.loadAllOk.disabled = state.loading;
    els.loadAllOk.classList.toggle("active", state.excludeFullFailure);
  }
  if (els.presetChips) {
    for (const chip of els.presetChips) {
      const active = Number(chip.dataset.min) === state.rateMin && Number(chip.dataset.max) === state.rateMax;
      chip.classList.toggle("active", active);
    }
  }
  els.loadBacklogs.disabled = state.loadingBacklogs;
  els.loadMoreBacklogs.disabled = state.loadingBacklogs || !state.nextBacklogPageToken;
  els.refresh.classList.toggle("isLoading", state.loading);
}

function clampRate(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

function applyFilterChange() {
  state.page = 0;
  renderSessions();
  renderControls();
}

function resetFilters() {
  state.sortKey = "path";
  state.rateMin = 0;
  state.rateMax = 100;
  state.excludeFullFailure = false;
  syncFilterInputs();
  applyFilterChange();
}

// Fetch every remaining GCS page, then keep only sessions with failure < 100%.
async function loadAllExcludingFullFailure() {
  if (state.loading) return;

  // Second click toggles the filter off without unloading data.
  if (state.excludeFullFailure) {
    state.excludeFullFailure = false;
    applyFilterChange();
    return;
  }

  state.excludeFullFailure = true;
  state.nextPageToken = null;
  state.page = 0;

  await loadPage({
    replaceOnFirstPage: true,
    reason: state.lang === "vi" ? "Tải hết (failure < 100%)" : "Load all (failure < 100%)",
  });

  let guard = 0;
  while (state.nextPageToken && guard < 1000) {
    guard += 1;
    await loadPage({
      replaceOnFirstPage: false,
      reason: state.lang === "vi" ? "Tải hết (failure < 100%)" : "Load all (failure < 100%)",
    });
  }

  applyFilterChange();
}

function syncFilterInputs() {
  if (els.sortSelect) els.sortSelect.value = state.sortKey;
  if (els.rateMin) els.rateMin.value = state.rateMin === 0 ? "" : String(state.rateMin);
  if (els.rateMax) els.rateMax.value = state.rateMax === 100 ? "" : String(state.rateMax);
}

async function resetAndLoadBacklogs() {
  state.backlogs = [];
  state.nextBacklogPageToken = null;
  state.selectedBacklogName = "";
  els.backlogContent.textContent = state.lang === "vi"
    ? "Chọn một backlog để load nội dung."
    : "Select a backlog to load its content.";
  await loadBacklogs();
}

async function loadBacklogs() {
  if (state.loadingBacklogs) return;

  state.loadingBacklogs = true;
  els.backlogStatus.textContent = state.lang === "vi" ? "Đang load danh sách backlog..." : "Loading backlog list...";
  renderControls();

  const params = new URLSearchParams({
    bucket: filters().bucket,
    prefix: "backlogs/",
    page_size: "100",
  });

  if (state.nextBacklogPageToken) {
    params.set("page_token", state.nextBacklogPageToken);
  }

  try {
    const response = await fetch(`/api/backlogs?${params.toString()}`);

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const payload = await response.json();
    mergeBacklogs(payload.backlogs);
    state.nextBacklogPageToken = payload.next_page_token;
    els.backlogStatus.textContent = payload.has_more
      ? `${fmtInt(state.backlogs.length)} backlogs loaded. More available.`
      : `${fmtInt(state.backlogs.length)} backlogs loaded.`;
  } catch (error) {
    els.backlogStatus.textContent = `Backlog load failed: ${error.message}`;
  } finally {
    state.loadingBacklogs = false;
    renderBacklogs();
    renderControls();
  }
}

function mergeBacklogs(items) {
  const byName = new Map(state.backlogs.map((item) => [item.name, item]));

  for (const item of items) {
    byName.set(item.name, item);
  }

  state.backlogs = Array.from(byName.values()).sort((a, b) => (
    b.name.localeCompare(a.name)
  ));
}

function renderBacklogs() {
  if (!els.backlogList) return;

  if (state.backlogs.length === 0) {
    els.backlogList.innerHTML = `<div class="emptyState">${state.lang === "vi" ? "Chưa load backlog." : "No backlogs loaded."}</div>`;
    return;
  }

  els.backlogList.innerHTML = state.backlogs.map((item) => `
    <button
      class="backlogItem ${item.name === state.selectedBacklogName ? "active" : ""}"
      type="button"
      data-name="${escapeHtml(item.name)}"
      title="Click to load this backlog's full text content."
    >
      <strong>${escapeHtml(item.name)}</strong>
      <span>${fmtBytes(item.size)}${item.updated ? ` | ${escapeHtml(item.updated)}` : ""}</span>
    </button>
  `).join("");

  for (const button of els.backlogList.querySelectorAll(".backlogItem")) {
    button.addEventListener("click", () => {
      loadBacklogContent(button.dataset.name);
    });
  }
}

async function loadBacklogContent(name) {
  if (!name) return;

  state.selectedBacklogName = name;
  els.backlogContent.textContent = state.lang === "vi" ? "Đang load nội dung backlog..." : "Loading backlog content...";
  renderBacklogs();

  const params = new URLSearchParams({
    bucket: filters().bucket,
    name,
  });

  try {
    const response = await fetch(`/api/backlogs/content?${params.toString()}`);

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const payload = await response.json();
    els.backlogContent.textContent = payload.content || "(empty backlog)";
  } catch (error) {
    els.backlogContent.textContent = `Failed to load backlog content: ${error.message}`;
  }
}

function applyLanguage() {
  document.documentElement.lang = state.lang;

  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }

  els.refresh.textContent = t("refresh");
  els.loadMore.textContent = t("loadMore");
  els.prev.textContent = t("previous");
  els.next.textContent = t("next");
  if (els.expandAll) els.expandAll.textContent = t("expandAll");
  if (els.collapseAll) els.collapseAll.textContent = t("collapseAll");
  if (els.resetFilters) els.resetFilters.textContent = t("reset");
  els.theme.textContent = `${t("theme")}: ${state.theme === "dark" ? "Dark" : "Light"}`;
  els.language.textContent = state.lang === "en" ? "VI" : "EN";
  els.loadBacklogs.textContent = t("loadBacklogs");
  els.loadMoreBacklogs.textContent = t("loadMoreBacklogs");
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
}

function setStatus(message, loading = false) {
  els.status.textContent = message;
  els.status.classList.toggle("statusLoading", loading);
}

function sum(key) {
  return state.sessions.reduce((total, item) => total + Number(item[key] || 0), 0);
}

function fmtInt(value) {
  return Number(value || 0).toLocaleString();
}

function fmtPct(value) {
  return `${(Number(value || 0) * 100).toFixed(1)}%`;
}

function fmtBytes(value) {
  const bytes = Number(value || 0);

  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;",
  }[char]));
}

for (const input of [els.bucket, els.prefix, els.segmentA, els.segmentB, els.segmentC]) {
  input.addEventListener("input", debounceReload);
}

els.refresh.addEventListener("click", () => {
  startRefresh({
    replaceOnFirstPage: false,
    reason: state.lang === "vi" ? "Refresh thủ công" : "Manual refresh",
  });
  loadBacklogs();
});
els.theme.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem("dashboard_theme", state.theme);
  applyTheme();
  applyLanguage();
});
els.language.addEventListener("click", () => {
  state.lang = state.lang === "en" ? "vi" : "en";
  localStorage.setItem("dashboard_lang", state.lang);
  render();
});
if (els.expandAll) els.expandAll.addEventListener("click", expandAllRows);
if (els.collapseAll) els.collapseAll.addEventListener("click", collapseAllRows);
els.loadBacklogs.addEventListener("click", resetAndLoadBacklogs);
els.loadMoreBacklogs.addEventListener("click", loadBacklogs);
els.loadMore.addEventListener("click", () => {
  loadPage({
    replaceOnFirstPage: false,
    reason: state.lang === "vi" ? "Load thêm" : "Loading more",
  });
});
els.prev.addEventListener("click", () => {
  state.page = Math.max(0, state.page - 1);
  render();
  renderControls();
});
els.next.addEventListener("click", () => {
  const maxPage = Math.max(0, Math.ceil(visibleSessions().length / PAGE_SIZE) - 1);
  state.page = Math.min(maxPage, state.page + 1);
  render();
  renderControls();
});

if (els.sortSelect) {
  els.sortSelect.addEventListener("change", () => {
    state.sortKey = els.sortSelect.value;
    applyFilterChange();
  });
}
for (const rateInput of [els.rateMin, els.rateMax]) {
  if (!rateInput) continue;
  rateInput.addEventListener("input", () => {
    state.rateMin = els.rateMin.value === "" ? 0 : clampRate(els.rateMin.value, 0);
    state.rateMax = els.rateMax.value === "" ? 100 : clampRate(els.rateMax.value, 100);
    applyFilterChange();
  });
}
if (els.presetChips) {
  for (const chip of els.presetChips) {
    chip.addEventListener("click", () => {
      const min = Number(chip.dataset.min);
      const max = Number(chip.dataset.max);
      // Toggle off if the same preset is clicked again.
      if (state.rateMin === min && state.rateMax === max) {
        state.rateMin = 0;
        state.rateMax = 100;
      } else {
        state.rateMin = min;
        state.rateMax = max;
      }
      syncFilterInputs();
      applyFilterChange();
    });
  }
}
if (els.resetFilters) els.resetFilters.addEventListener("click", resetFilters);
if (els.loadAllOk) els.loadAllOk.addEventListener("click", loadAllExcludingFullFailure);

window.addEventListener("resize", () => {
  // charts are pure SVG with viewBox, so they scale automatically; nothing to do.
});

applyTheme();
render();
startRefresh({
  replaceOnFirstPage: true,
  reason: state.lang === "vi" ? "Load ban đầu" : "Initial load",
});
