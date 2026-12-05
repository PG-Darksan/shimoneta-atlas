/* ==========================================================================
   下ネタ・エロ用語大百科（SHIMONETA ATLAS）— インタラクティブ機能モジュール
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.SHIMONETA_DATA;
  if (!DATA) return;

  const CAT_MAP = Object.fromEntries(DATA.categories.map((c) => [c.id, c]));
  const ENTRY_MAP = Object.fromEntries(DATA.entries.map((e) => [e.id, e]));

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    query: "",
    category: "all",
    level: "all",
    era: "all",
    sort: "default",
    filteredIds: DATA.entries.map((e) => e.id),
    activeModalId: null,
    lastTriggerEl: null,
    labTab: "myth",
    mythIdx: 0,
    avGapIdx: 0,
    etymIdx: 0,
    treadmillIdx: 0,
    curveTaboo: 56,
    curveSafety: 84,
    tpo: {
      partner: "friend",
      place: "private",
      genre: "trivia",
      style: "subtle"
    },
    quiz: {
      index: 0,
      score: 0,
      answered: false,
      finished: false
    }
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ------------------------------------------------------------------------
     Theme Toggle
     ------------------------------------------------------------------------ */
  function initTheme() {
    const btn = document.getElementById("theme-toggle-btn");
    const moon = document.getElementById("theme-icon-moon");
    const sun = document.getElementById("theme-icon-sun");
    const STORAGE_KEY = "shimoneta_atlas_theme_v1";

    function apply(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (moon) moon.style.display = theme === "dark" ? "none" : "block";
      if (sun) sun.style.display = theme === "dark" ? "block" : "none";
      if (btn) {
        btn.setAttribute(
          "aria-label",
          theme === "dark" ? "ライトテーマに切替" : "ダークテーマに切替"
        );
      }
    }

    let initial = "light";
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        initial = saved;
      } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        initial = "dark";
      }
    } catch (_) {}

    apply(initial);

    if (btn) {
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        apply(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch (_) {}
      });
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Nav Drawer
     ------------------------------------------------------------------------ */
  function initMobileNav() {
    const btn = document.getElementById("mobile-menu-btn");
    const drawer = document.getElementById("mobile-nav");
    if (!btn || !drawer) return;

    btn.addEventListener("click", () => {
      const open = drawer.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });

    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        drawer.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Categories Overview Section
     ------------------------------------------------------------------------ */
  function renderCategoryOverview() {
    const grid = document.getElementById("category-overview-grid");
    if (!grid) return;

    const counts = {};
    DATA.entries.forEach((e) => {
      counts[e.category] = (counts[e.category] || 0) + 1;
    });

    grid.innerHTML = DATA.categories
      .map((cat) => {
        const count = counts[cat.id] || 0;
        const selected = state.category === cat.id ? " is-selected" : "";
        return `
          <button type="button" class="category-card${selected}" data-cat-jump="${escapeHtml(cat.id)}">
            <div class="category-card-top">
              <span class="category-code">${escapeHtml(cat.code)}</span>
              <span class="category-count">${count}項目</span>
            </div>
            <h3 class="category-name">${escapeHtml(cat.name)}</h3>
            <p class="category-desc">${escapeHtml(cat.desc)}</p>
            <div class="category-foot">
              <span>${escapeHtml(cat.safeSummary)}</span>
              <span>辞典で見る →</span>
            </div>
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-cat-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const catId = btn.getAttribute("data-cat-jump");
        state.category = state.category === catId ? "all" : catId;
        syncFilterUI();
        renderEntries();
        const target = document.getElementById("encyclopedia");
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Encyclopedia Filters, Search & Grid
     ------------------------------------------------------------------------ */
  function renderCategoryFilterPills() {
    const wrap = document.getElementById("category-filter-pills");
    if (!wrap) return;

    const counts = {};
    DATA.entries.forEach((e) => {
      counts[e.category] = (counts[e.category] || 0) + 1;
    });

    const allBtn = `<button type="button" class="filter-pill${state.category === "all" ? " is-active" : ""}" data-cat-filter="all">すべて (${DATA.entries.length})</button>`;
    const catBtns = DATA.categories
      .map((cat) => {
        const active = state.category === cat.id ? " is-active" : "";
        return `<button type="button" class="filter-pill${active}" data-cat-filter="${escapeHtml(cat.id)}">${escapeHtml(cat.shortName)} (${counts[cat.id] || 0})</button>`;
      })
      .join("");

    wrap.innerHTML = allBtn + catBtns;

    wrap.querySelectorAll("[data-cat-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.getAttribute("data-cat-filter");
        syncFilterUI();
        renderEntries();
      });
    });
  }

  function syncFilterUI() {
    document.querySelectorAll("[data-cat-filter]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-cat-filter") === state.category);
    });
    document.querySelectorAll("[data-cat-jump]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-cat-jump") === state.category);
    });

    const levelSel = document.getElementById("filter-level");
    const eraSel = document.getElementById("filter-era");
    const sortSel = document.getElementById("filter-sort");
    const searchInput = document.getElementById("search-input");
    const clearBtn = document.getElementById("search-clear-btn");

    if (levelSel) levelSel.value = state.level;
    if (eraSel) eraSel.value = state.era;
    if (sortSel) sortSel.value = state.sort;
    if (searchInput && searchInput.value !== state.query) searchInput.value = state.query;
    if (clearBtn) clearBtn.hidden = !state.query;
  }

  function getFilteredEntries() {
    const q = normalizeText(state.query);
    let list = DATA.entries.filter((entry) => {
      if (state.category !== "all" && entry.category !== state.category) return false;
      if (state.level !== "all" && entry.level !== state.level) return false;
      if (state.era !== "all" && entry.eraGroup !== state.era) return false;
      if (q) {
        const catName = CAT_MAP[entry.category] ? CAT_MAP[entry.category].name : "";
        const haystack = normalizeText(
          [
            entry.code,
            entry.title,
            entry.reading,
            catName,
            entry.eraLabel,
            entry.summary,
            entry.mechanism,
            entry.history,
            entry.example,
            (entry.tags || []).join(" ")
          ].join(" ")
        );
        const terms = q.split(" ");
        if (!terms.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    const levelOrder = { "level-1": 1, "level-academic": 2, "level-2": 3, "level-3": 4 };
    const eraOrder = { "ancient-edo": 1, "modern-showa": 2, "heisei-reiwa": 3, universal: 4 };

    if (state.sort === "kana") {
      list = [...list].sort((a, b) => a.reading.localeCompare(b.reading, "ja"));
    } else if (state.sort === "mild") {
      list = [...list].sort((a, b) => (levelOrder[a.level] || 9) - (levelOrder[b.level] || 9));
    } else if (state.sort === "era") {
      list = [...list].sort((a, b) => (eraOrder[a.eraGroup] || 9) - (eraOrder[b.eraGroup] || 9));
    }

    return list;
  }

  function renderEntries() {
    const grid = document.getElementById("entries-grid");
    const summaryEl = document.getElementById("results-summary");
    const resetBtn = document.getElementById("reset-filters-btn");
    if (!grid) return;

    const list = getFilteredEntries();
    state.filteredIds = list.map((e) => e.id);

    const isFiltered =
      state.query.trim() !== "" ||
      state.category !== "all" ||
      state.level !== "all" ||
      state.era !== "all" ||
      state.sort !== "default";

    if (summaryEl) {
      summaryEl.innerHTML = `全 ${DATA.entries.length} 項目中 <strong>${list.length}</strong> 項目を表示中`;
    }
    if (resetBtn) {
      resetBtn.hidden = !isFiltered;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>一致する用語・項目が見つかりませんでした</h3>
          <p>検索キーワードを変えるか、絞り込み条件をリセットして全${DATA.entries.length}項目をご覧ください。</p>
          <button type="button" class="btn btn-secondary" id="empty-reset-btn">絞り込みをリセット</button>
        </div>
      `;
      const emptyBtn = document.getElementById("empty-reset-btn");
      if (emptyBtn) emptyBtn.addEventListener("click", resetFilters);
      return;
    }

    grid.innerHTML = list
      .map((entry) => {
        const cat = CAT_MAP[entry.category];
        return `
          <button type="button" class="entry-card" data-entry-id="${escapeHtml(entry.id)}" aria-label="${escapeHtml(entry.title)} の詳細を開く">
            <div class="entry-card-meta">
              <span class="entry-id">${escapeHtml(entry.code)}</span>
              <span class="level-badge ${escapeHtml(entry.level)}">${escapeHtml(entry.levelLabel)}</span>
            </div>
            <h3 class="entry-title">${escapeHtml(entry.title)}</h3>
            <p class="entry-reading">${escapeHtml(entry.reading)}</p>
            <p class="entry-summary">${escapeHtml(entry.summary)}</p>
            <div class="entry-card-footer">
              <span class="entry-cat-chip">${escapeHtml(cat ? cat.shortName : "")} · ${escapeHtml(entry.eraLabel)}</span>
              <span class="entry-read-more">詳細解説 →</span>
            </div>
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-entry-id]").forEach((card) => {
      card.addEventListener("click", () => {
        openModal(card.getAttribute("data-entry-id"), card);
      });
    });
  }

  function resetFilters() {
    state.query = "";
    state.category = "all";
    state.level = "all";
    state.era = "all";
    state.sort = "default";
    syncFilterUI();
    renderEntries();
  }

  function initSearchAndFilters() {
    const form = document.getElementById("global-search-form");
    const input = document.getElementById("search-input");
    const clearBtn = document.getElementById("search-clear-btn");
    const levelSel = document.getElementById("filter-level");
    const eraSel = document.getElementById("filter-era");
    const sortSel = document.getElementById("filter-sort");
    const resetBtn = document.getElementById("reset-filters-btn");

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const target = document.getElementById("encyclopedia");
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    }

    if (input) {
      input.addEventListener("input", () => {
        state.query = input.value;
        if (clearBtn) clearBtn.hidden = !state.query;
        renderEntries();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.query = "";
        if (input) {
          input.value = "";
          input.focus();
        }
        clearBtn.hidden = true;
        renderEntries();
      });
    }

    document.querySelectorAll("[data-quick-query]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.query = btn.getAttribute("data-quick-query") || "";
        state.category = "all";
        syncFilterUI();
        renderEntries();
        const target = document.getElementById("encyclopedia");
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    });

    if (levelSel) {
      levelSel.addEventListener("change", () => {
        state.level = levelSel.value;
        renderEntries();
      });
    }
    if (eraSel) {
      eraSel.addEventListener("change", () => {
        state.era = eraSel.value;
        renderEntries();
      });
    }
    if (sortSel) {
      sortSel.addEventListener("change", () => {
        state.sort = sortSel.value;
        renderEntries();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", resetFilters);
    }

    // "/" shortcut focuses search
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        !state.activeModalId &&
        document.activeElement &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        if (input) {
          input.focus();
          input.select();
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Accessible Entry Detail Modal
     ------------------------------------------------------------------------ */
  function openModal(entryId, triggerEl) {
    const entry = ENTRY_MAP[entryId];
    const backdrop = document.getElementById("entry-modal");
    if (!entry || !backdrop) return;

    state.activeModalId = entryId;
    if (triggerEl) state.lastTriggerEl = triggerEl;

    const cat = CAT_MAP[entry.category];
    document.getElementById("modal-code").textContent = entry.code;
    const lvlEl = document.getElementById("modal-level");
    lvlEl.textContent = entry.levelLabel;
    lvlEl.className = `level-badge ${entry.level}`;
    document.getElementById("modal-category").textContent = cat ? cat.name : "";
    document.getElementById("modal-era").textContent = entry.eraLabel;
    document.getElementById("modal-title").textContent = entry.title;
    document.getElementById("modal-reading").textContent = entry.reading;
    document.getElementById("modal-summary").textContent = entry.summary;
    document.getElementById("modal-mechanism").textContent = entry.mechanism;
    document.getElementById("modal-history").textContent = entry.history;
    document.getElementById("modal-example").textContent = entry.example;
    document.getElementById("modal-tpo-ok").textContent = entry.tpo.ok;
    document.getElementById("modal-tpo-warn").textContent = entry.tpo.warn;
    document.getElementById("modal-tpo-ng").textContent = entry.tpo.ng;

    const relatedWrap = document.getElementById("modal-related");
    if (relatedWrap) {
      const chips = (entry.related || [])
        .map((id) => ENTRY_MAP[id])
        .filter(Boolean)
        .map(
          (rel) =>
            `<button type="button" class="related-chip" data-open-related="${escapeHtml(rel.id)}">${escapeHtml(rel.code)} ${escapeHtml(rel.title)}</button>`
        )
        .join("");
      relatedWrap.innerHTML = chips || '<span style="font-size:13px;color:var(--ink-muted)">なし</span>';
      relatedWrap.querySelectorAll("[data-open-related]").forEach((btn) => {
        btn.addEventListener("click", () => openModal(btn.getAttribute("data-open-related")));
      });
    }

    const list = state.filteredIds.includes(entryId)
      ? state.filteredIds
      : DATA.entries.map((e) => e.id);
    const idx = list.indexOf(entryId);
    const prevBtn = document.getElementById("modal-prev-btn");
    const nextBtn = document.getElementById("modal-next-btn");
    if (prevBtn) {
      prevBtn.disabled = idx <= 0;
      prevBtn.dataset.targetId = idx > 0 ? list[idx - 1] : "";
    }
    if (nextBtn) {
      nextBtn.disabled = idx < 0 || idx >= list.length - 1;
      nextBtn.dataset.targetId = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : "";
    }

    backdrop.classList.add("is-open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.focus();

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", `#${entryId}`);
    }
  }

  function closeModal() {
    const backdrop = document.getElementById("entry-modal");
    if (!backdrop || !state.activeModalId) return;

    backdrop.classList.remove("is-open");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    state.activeModalId = null;

    if (window.history && window.history.replaceState && window.location.hash.startsWith("#entry-")) {
      window.history.replaceState(null, "", "#encyclopedia");
    }
    if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
      state.lastTriggerEl.focus();
    }
  }

  function initModal() {
    const backdrop = document.getElementById("entry-modal");
    const closeBtn = document.getElementById("modal-close-btn");
    const prevBtn = document.getElementById("modal-prev-btn");
    const nextBtn = document.getElementById("modal-next-btn");

    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
      });
    }
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (prevBtn.dataset.targetId) openModal(prevBtn.dataset.targetId);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (nextBtn.dataset.targetId) openModal(nextBtn.dataset.targetId);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (!state.activeModalId) return;
      if (e.key === "Escape") {
        closeModal();
      } else if (e.key === "ArrowLeft" && prevBtn && prevBtn.dataset.targetId) {
        openModal(prevBtn.dataset.targetId);
      } else if (e.key === "ArrowRight" && nextBtn && nextBtn.dataset.targetId) {
        openModal(nextBtn.dataset.targetId);
      }
    });

    const hash = window.location.hash.replace(/^#/, "");
    if (hash && ENTRY_MAP[hash]) {
      openModal(hash);
    }
  }

  /* ------------------------------------------------------------------------
     Sexology & Etymology Interactive Lab (5 Tabs)
     ------------------------------------------------------------------------ */
  const TREADMILL_EXAMPLES = [
    {
      label: "例1：アンダーヘアの呼称",
      steps: [
        { num: "STEP 1", title: "戦後の麻雀比喩スラング", desc: "無地牌の「白板（パイパン）」から俗語が誕生し、成人向け領域で広まる。" },
        { num: "STEP 2", title: "俗語イメージの固定化", desc: "語自体が強いアダルト連想を帯び、日常や美容の場では口にしにくくなる。" },
        { num: "STEP 3", title: "クリーンな美容用語へ刷新", desc: "医療・エステ分野で衛生を意味する「ハイジニーナ」「VIO脱毛」が普及。" },
        { num: "STEP 4", title: "介護・一般教養へ定着", desc: "将来の介護負担軽減（介護脱毛）という実用文脈で全世代に受け入れられる。" }
      ]
    },
    {
      label: "例2：トイレ・排泄の言い換え",
      steps: [
        { num: "STEP 1", title: "直接語（便所・厠）", desc: "機能そのものを指す言葉が日常的に使われていた時代。" },
        { num: "STEP 2", title: "上品な借用語の導入", desc: "仏語で化粧台を意味する「トイレ」や「化粧室」「WC」へ言い換える。" },
        { num: "STEP 3", title: "新語にもタブー感が追いつく", desc: "使い続けるうちに「トイレ」自体が直接的な連想を帯びる（トレッドミル回転）。" },
        { num: "STEP 4", title: "さらなる更新", desc: "「レストルーム」「パウダールーム」「お花摘み（登山）」等へ再進化。" }
      ]
    },
    {
      label: "例3：配信・SNSのアルゴスピーク",
      steps: [
        { num: "STEP 1", title: "直接的な性用語・俗語", desc: "YouTubeやSNSの自動審査で広告制限（黄ドル）や表示制限にかかりやすい語。" },
        { num: "STEP 2", title: "新世代の暗号・造語化", desc: "英語圏の seggs / spicy、日本の「大人の運動会」「薄い本」などが流行。" },
        { num: "STEP 3", title: "AI・一般層への浸透", desc: "言葉の意味が広く知られるにつれ、アルゴリズム側も次第に学習する。" },
        { num: "STEP 4", title: "次世代スラングへ更新", desc: "規制と言葉遊びのいたちごっこが永遠に続いていく。" }
      ]
    }
  ];

  function renderLab() {
    const body = document.getElementById("lab-body");
    if (!body) return;

    document.querySelectorAll("[data-lab-tab]").forEach((t) => {
      const active = t.getAttribute("data-lab-tab") === state.labTab;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });

    if (state.labTab === "myth") {
      const item = DATA.mythFacts[state.mythIdx];
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>俗説 vs 性科学ファクトチェック</h3>
            <p>
              Gスポット・潮吹き・オーラル感染・早漏基準・処女膜など、ネットや口コミで最も誤解されやすい5大テーマを医学・性科学のエビデンスで検証します。
            </p>
            <div class="dialogue-controls">
              ${DATA.mythFacts
                .map(
                  (m, i) =>
                    `<button type="button" class="filter-pill${i === state.mythIdx ? " is-active" : ""}" data-myth-idx="${i}">${i + 1}. ${escapeHtml(m.title.split("？")[0].slice(0, 14))}…</button>`
                )
                .join("")}
            </div>
            <div class="lab-formula-box">
              <strong>THEME</strong>
              ${escapeHtml(item.title)}
            </div>
          </div>

          <div class="lab-stage">
            <div class="vector-compare">
              <div class="vector-box">
                <h4 style="color:var(--accent-shu);">✕ よくある俗説・誤解</h4>
                <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);line-height:1.75;">${escapeHtml(item.myth)}</p>
              </div>
              <div class="vector-box">
                <h4 style="color:var(--accent-pine);">◎ 医学・性科学のファクト</h4>
                <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);line-height:1.75;">${escapeHtml(item.fact)}</p>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-myth-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.mythIdx = Number(btn.getAttribute("data-myth-idx"));
          renderLab();
        });
      });
      return;
    }

    if (state.labTab === "avgap") {
      const g = DATA.avGapItems[state.avGapIdx];
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>AV・創作演出 vs 現実の性（ギャップ比較）</h3>
            <p>
              成人向け映像や漫画は「カメラや画面に映えるエンターテインメント演出」であり、そのまま現実の教科書にするとすれ違いや痛みの原因になります。5つの決定的な違いを比較できます。
            </p>
            <div class="dialogue-controls">
              ${DATA.avGapItems
                .map(
                  (it, i) =>
                    `<button type="button" class="filter-pill${i === state.avGapIdx ? " is-active" : ""}" data-gap-idx="${i}">${escapeHtml(it.topic)}</button>`
                )
                .join("")}
            </div>
            <div class="lab-formula-box">
              <strong>MEDIA LITERACY</strong>
              アクション映画で運転技術を学ばないのと同じように、フィクション演出と現実のケアは切り分けて理解するのが大人の教養です。
            </div>
          </div>

          <div class="lab-stage">
            <div class="dialogue-row">
              <div class="dialogue-col">
                <div class="dialogue-col-head is-b">AV・フィクションの演出</div>
                <div class="dialogue-bubble is-current">${escapeHtml(g.av)}</div>
              </div>
              <div class="dialogue-col">
                <div class="dialogue-col-head">現実の性科学・ヘルスケア</div>
                <div class="dialogue-bubble">${escapeHtml(g.reality)}</div>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-gap-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.avGapIdx = Number(btn.getAttribute("data-gap-idx"));
          renderLab();
        });
      });
      return;
    }

    if (state.labTab === "etymology") {
      const node = DATA.etymologyNodes[state.etymIdx];
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>エロ用語・性用語の語源ルーツ解剖</h3>
            <p>
              普段なんとなく耳にする言葉も、ルーツを辿ると古代ラテン語・旧約聖書・欧州の文豪・麻雀牌・日本の寄席文化など驚くほど豊かな歴史が見えてきます。
            </p>
            <div class="dialogue-controls">
              ${DATA.etymologyNodes
                .map(
                  (n, i) =>
                    `<button type="button" class="filter-pill${i === state.etymIdx ? " is-active" : ""}" data-etym-idx="${i}">${escapeHtml(n.term)}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="lab-stage">
            <div class="spectrum-preview">
              <span class="level-badge level-academic" style="margin-bottom:8px;">${escapeHtml(node.lang)}</span>
              <p class="spectrum-quote">${escapeHtml(node.term)}</p>
              <p class="spectrum-verdict" style="margin-bottom:10px;"><strong>語源：</strong>${escapeHtml(node.origin)}</p>
              <p class="spectrum-verdict"><strong>文化的背景：</strong>${escapeHtml(node.note)}</p>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-etym-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.etymIdx = Number(btn.getAttribute("data-etym-idx"));
          renderLab();
        });
      });
      return;
    }

    if (state.labTab === "curve") {
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>良性違反・TPOマップ（教養・笑い・ハラスメントの境界）</h3>
            <p>
              性や下ネタの話題は<strong>ディープさ（タブー度）</strong>と<strong>場の同意・親密さ（安全性）</strong>の2軸によって、「学び・親密な笑い」になるか「セクハラ・ドン引き」になるかが決まります。
            </p>
            <div class="slider-row">
              <div class="slider-label-line">
                <label for="curve-taboo">話題のディープさ（タブー度）</label>
                <span class="tabular" id="curve-taboo-val">${state.curveTaboo}</span>
              </div>
              <input type="range" id="curve-taboo" class="lab-range" min="5" max="95" value="${state.curveTaboo}" />
            </div>
            <div class="slider-row">
              <div class="slider-label-line">
                <label for="curve-safety">関係性・同意・場の安心感</label>
                <span class="tabular" id="curve-safety-val">${state.curveSafety}</span>
              </div>
              <input type="range" id="curve-safety" class="lab-range" min="5" max="95" value="${state.curveSafety}" />
            </div>
            <div class="lab-formula-box" id="curve-status-box"></div>
          </div>

          <div class="lab-stage">
            <div class="curve-svg-wrap">
              <svg class="curve-svg" viewBox="0 0 360 240" role="img" aria-label="良性違反マップ（横軸：ディープさ、縦軸：場の同意・安心感）">
                <rect x="44" y="16" width="296" height="184" rx="6" fill="var(--bg-subtle)" stroke="var(--border-subtle)" />
                <ellipse cx="210" cy="68" rx="80" ry="42" fill="var(--accent-pine-soft)" stroke="var(--accent-pine)" stroke-dasharray="4 3" />
                <text x="210" y="72" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-pine)">同意ある親密・笑い圏</text>
                <rect x="192" y="130" width="144" height="64" rx="5" fill="var(--accent-shu-soft)" />
                <text x="264" y="166" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-shu)">不快・セクハラ危険帯</text>
                <text x="95" y="108" text-anchor="middle" font-size="11" fill="var(--ink-muted)">語源・一般雑学圏</text>
                <text x="192" y="226" text-anchor="middle" font-size="11" fill="var(--ink-secondary)">話題のディープさ（タブー度） →</text>
                <text x="16" y="112" text-anchor="middle" font-size="11" fill="var(--ink-secondary)" transform="rotate(-90 16 112)">同意・場の安心感 →</text>
                <circle id="curve-dot-ring" cx="200" cy="70" r="13" fill="var(--accent-shu-soft)" />
                <circle id="curve-dot" cx="200" cy="70" r="6.5" fill="var(--accent-shu)" stroke="#fff" stroke-width="2" />
              </svg>
            </div>
          </div>
        </div>
      `;

      const tabooInput = document.getElementById("curve-taboo");
      const safetyInput = document.getElementById("curve-safety");

      function updateCurve() {
        state.curveTaboo = Number(tabooInput.value);
        state.curveSafety = Number(safetyInput.value);
        document.getElementById("curve-taboo-val").textContent = state.curveTaboo;
        document.getElementById("curve-safety-val").textContent = state.curveSafety;

        const cx = 44 + (state.curveTaboo / 100) * 296;
        const cy = 200 - (state.curveSafety / 100) * 184;
        document.getElementById("curve-dot").setAttribute("cx", cx.toFixed(1));
        document.getElementById("curve-dot").setAttribute("cy", cy.toFixed(1));
        document.getElementById("curve-dot-ring").setAttribute("cx", cx.toFixed(1));
        document.getElementById("curve-dot-ring").setAttribute("cy", cy.toFixed(1));

        const statusBox = document.getElementById("curve-status-box");
        let label = "";
        let desc = "";
        if (state.curveTaboo < 32) {
          label = "判定：クリーンな語源・雑学ゾーン";
          desc = "語源トークや色彩比較・医療教養など、幅広い場で安心して話せる領域です。";
        } else if (state.curveSafety < 48 && state.curveTaboo >= 42) {
          label = "判定：ドン引き・ハラスメント危険帯";
          desc = "同意や信頼関係が整っていない場（職場・初対面・上下関係等）でディープな性用語を持ち出すと、即座に不快感・セクハラリスクになります。";
        } else if (state.curveSafety >= 58 && state.curveTaboo >= 32) {
          label = "判定：同意ある親密・理解ゾーン";
          desc = "高い信頼関係や明確な同意がある私的空間（パートナー間・親友との深い話・専門学習）であれば、有意義かつ楽しく共有できる領域です。";
        } else {
          label = "判定：様子見・オブラート必須ゾーン";
          desc = "相手の反応を見ながら、直接的表現を避け学術・語源・ユーモア寄りへ包むのが無難です。";
        }
        statusBox.innerHTML = `<strong>${escapeHtml(label)}</strong>${escapeHtml(desc)}`;
      }
      tabooInput.addEventListener("input", updateCurve);
      safetyInput.addEventListener("input", updateCurve);
      updateCurve();
      return;
    }

    if (state.labTab === "treadmill") {
      const ex = TREADMILL_EXAMPLES[state.treadmillIdx];
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>婉曲語のトレッドミル（言い換え進化ループ）</h3>
            <p>
              なぜ性や身体にまつわる用語ばかり時代ごとに次々と新しい言い換えが生まれるのか？ 認知心理学者ピンカーが名付けた言語進化の法則を3事例で辿れます。
            </p>
            <div class="dialogue-controls">
              ${TREADMILL_EXAMPLES.map(
                (item, i) =>
                  `<button type="button" class="filter-pill${i === state.treadmillIdx ? " is-active" : ""}" data-tm-idx="${i}">${escapeHtml(item.label)}</button>`
              ).join("")}
            </div>
            <div class="lab-formula-box">
              <strong>LINGUISTIC LAW</strong>
              新しい婉曲語も普及するにつれ元の連想を帯びていくため、ルームランナー（トレッドミル）のように言い換えが永遠に更新されます。
            </div>
          </div>

          <div class="lab-stage">
            <div class="treadmill-steps">
              ${ex.steps
                .map(
                  (st) => `
                  <div class="treadmill-step">
                    <span class="treadmill-step-num">${escapeHtml(st.num)}</span>
                    <h4>${escapeHtml(st.title)}</h4>
                    <p>${escapeHtml(st.desc)}</p>
                  </div>
                `
                )
                .join("")}
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-tm-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.treadmillIdx = Number(btn.getAttribute("data-tm-idx"));
          renderLab();
        });
      });
    }
  }

  function initLab() {
    document.querySelectorAll("[data-lab-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.labTab = btn.getAttribute("data-lab-tab");
        renderLab();
      });
    });
    renderLab();
  }

  /* ------------------------------------------------------------------------
     Historical Timeline
     ------------------------------------------------------------------------ */
  function renderTimeline() {
    const list = document.getElementById("timeline-list");
    if (!list) return;

    list.innerHTML = DATA.timeline
      .map(
        (era) => `
        <article class="timeline-item">
          <div class="timeline-top">
            <span class="timeline-period">${escapeHtml(era.period)}</span>
            <h3 class="timeline-era-title">${escapeHtml(era.title)}</h3>
          </div>
          <p class="timeline-body">${escapeHtml(era.body)}</p>
          <div class="timeline-keywords">
            ${era.keywords.map((kw) => `<span class="timeline-kw">${escapeHtml(kw)}</span>`).join("")}
          </div>
        </article>
      `
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     TPO Safety Diagnostic Simulator
     ------------------------------------------------------------------------ */
  function evaluateTpo() {
    const { partner, place, genre, style } = state.tpo;
    let score = 66;

    const partnerDelta = {
      partner_love: +28,
      friend: +18,
      colleague: -16,
      boss: -36,
      stranger: -30
    };
    const placeDelta = {
      private: +14,
      latenight: +10,
      work: -34,
      sns: -30
    };
    const genreDelta = {
      trivia: +24,
      health: +18,
      wordplay: +12,
      slang: -6,
      deep: -30
    };
    const styleDelta = {
      subtle: +14,
      direct: -24
    };

    score += (partnerDelta[partner] || 0) + (placeDelta[place] || 0) + (genreDelta[genre] || 0) + (styleDelta[style] || 0);

    if (genre === "deep" && (place === "work" || partner === "boss" || partner === "stranger" || place === "sns")) {
      score = Math.min(score, 16);
    }
    if (style === "direct" && (place === "work" || place === "sns" || partner === "boss" || partner === "stranger")) {
      score = Math.min(score, 22);
    }
    if (partner === "partner_love" && place === "private" && (genre === "health" || genre === "deep") && style === "subtle") {
      score = Math.max(score, 84);
    }

    score = Math.max(4, Math.min(98, Math.round(score)));

    let verdictClass = "is-safe";
    let verdictLabel = "GREEN · 安全圏（場になじみやすい）";
    let meterColor = "var(--accent-pine)";
    let title = "安心して共有しやすい組み合わせです";
    let desc = "相手との信頼関係・場所・話題の選び方のバランスが取れており、知的な会話や親密なコミュニケーションとして成立しやすい条件です。";

    if (score < 40) {
      verdictClass = "is-danger";
      verdictLabel = "RED · 厳禁・高リスク（セクハラ／炎上危険）";
      meterColor = "var(--accent-shu)";
      title = "この組み合わせでは話題にしないのが最善です";
      desc = "相手が断りにくい関係性や、公的・ログが残る場でのディープな性表現です。知識として持っていても、この場に出すと信頼喪失やハラスメント認定につながります。";
    } else if (score < 70) {
      verdictClass = "is-caution";
      verdictLabel = "AMBER · 要配慮（相手の様子と婉曲が必須）";
      meterColor = "var(--accent-amber)";
      title = "相手の反応を見ながら慎重に調整すべきライン";
      desc = "相手によって受け止め方が分かれる境界帯です。生々しい直接表現を避け、語源・医学知識・文化雑学のトーンに整えるのがスマートです。";
    }

    const tips = [];
    if (place === "work" || partner === "boss") {
      tips.push("職場・上下関係では相手が愛想笑いを強いられやすいため、ディープな性用語や個人詮索は完全に封印するのが鉄則です。");
    }
    if (place === "sns") {
      tips.push("公開SNSはスクリーンショットで半永久的に残ります。R-18系の話題はゾーニング（棲み分け）を徹底しましょう。");
    }
    if (partner === "partner_love") {
      tips.push("パートナー同士なら、行為の最中ではなくリラックスした普段の時間に「Iメッセージ（こうしてくれると安心する）」で話し合うと効果的です。");
    }
    if (style === "direct") {
      tips.push("同じ内容でも「語源」「医学ファクト」「客観的な辞典トーン」で語るだけで、いやらしさが消え知的な会話に変わります。");
    }
    if (tips.length < 3) {
      tips.push("実在の他人の容姿・経験人数・性的指向を話題にするのはどの場でもNG。あくまで「知識・構造・自分のこと」に留めましょう。");
    }
    if (tips.length < 3) {
      tips.push("相手が乗り気でないサインを感じたら、弁解せず即座に別の話題へ切り替えるのが大人のスマートな引き際です。");
    }

    const badge = document.getElementById("tpo-verdict-badge");
    const scoreEl = document.getElementById("tpo-score-num");
    const fill = document.getElementById("tpo-meter-fill");
    const titleEl = document.getElementById("tpo-advice-title");
    const textEl = document.getElementById("tpo-advice-text");
    const tipsEl = document.getElementById("tpo-tips-list");

    if (badge) {
      badge.className = `tpo-verdict-badge ${verdictClass}`;
      badge.textContent = verdictLabel;
    }
    if (scoreEl) scoreEl.textContent = `${score}`;
    if (fill) {
      fill.style.width = `${score}%`;
      fill.style.backgroundColor = meterColor;
    }
    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = desc;
    if (tipsEl) {
      tipsEl.innerHTML = tips.slice(0, 3).map((t) => `<li>${escapeHtml(t)}</li>`).join("");
    }
  }

  function initTpoChecker() {
    document.querySelectorAll("[data-tpo-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const group = btn.getAttribute("data-tpo-group");
        const val = btn.getAttribute("data-tpo-val");
        state.tpo[group] = val;
        document.querySelectorAll(`[data-tpo-group="${group}"]`).forEach((b) => {
          b.classList.toggle("is-selected", b === btn);
        });
        evaluateTpo();
      });
    });
    evaluateTpo();
  }

  /* ------------------------------------------------------------------------
     12-Question Literacy & Etymology Quiz
     ------------------------------------------------------------------------ */
  function renderQuiz() {
    const container = document.getElementById("quiz-container");
    if (!container) return;

    const total = DATA.quizQuestions.length;
    if (state.quiz.finished) {
      const s = state.quiz.score;
      let rank = "性リテラシー・見習い";
      let msg = "事典の語源解説やファクトチェックを読み返すと、知っているようで知らなかった発見がたっぷりあります。";
      if (s === total) {
        rank = "性科学＆語源のグランドマスター（満点！）";
        msg = "解剖学・ラテン語語源・予防医学・現代法規まで完全制覇！ 正確な知識と品格を兼ね備えた最高ランクです。";
      } else if (s >= 10) {
        rank = "大人の教養マスター級";
        msg = "俗説に惑わされず、歴史背景から医療・同意原則まで高いリテラシーをお持ちです。";
      } else if (s >= 7) {
        rank = "語源＆カルチャー通";
        msg = "主要ジャンルをしっかり理解しています！ 間違えた項目の辞典解説もぜひ覗いてみてください。";
      } else if (s >= 4) {
        rank = "ファクトチェック研究員";
        msg = "基礎はOK。意外な語源や医学的ファクトを押さえるとさらに一段深い教養になります。";
      }

      container.innerHTML = `
        <div class="quiz-summary">
          <p class="section-kicker">QUIZ RESULT</p>
          <div class="quiz-rank-badge">${escapeHtml(rank)}</div>
          <p class="quiz-final-score">${s} <span style="font-size:1.1rem;color:var(--ink-muted)">/ ${total} 問正解</span></p>
          <p style="max-width:540px;margin:0 auto 22px;color:var(--ink-secondary);font-size:14.5px;">${escapeHtml(msg)}</p>
          <button type="button" class="btn btn-primary" id="quiz-restart-btn">もう一度挑戦する</button>
        </div>
      `;
      document.getElementById("quiz-restart-btn").addEventListener("click", () => {
        state.quiz = { index: 0, score: 0, answered: false, finished: false };
        renderQuiz();
      });
      return;
    }

    const q = DATA.quizQuestions[state.quiz.index];
    const progressPct = Math.round(((state.quiz.index + (state.quiz.answered ? 1 : 0)) / total) * 100);
    const letters = ["A", "B", "C", "D"];

    container.innerHTML = `
      <div class="quiz-progress-row">
        <span>第 <strong>${state.quiz.index + 1}</strong> 問 / 全 ${total} 問</span>
        <span class="tabular">現在の正解数：${state.quiz.score}</span>
      </div>
      <div class="quiz-progress-bar">
        <div class="quiz-progress-fill" style="width:${progressPct}%"></div>
      </div>
      <span class="quiz-category-tag">${escapeHtml(q.category)}</span>
      <h3 class="quiz-question">${escapeHtml(q.question)}</h3>
      <div class="quiz-choices" id="quiz-choices">
        ${q.choices
          .map(
            (ch, idx) => `
            <button type="button" class="quiz-choice-btn" data-choice-idx="${idx}">
              <span class="quiz-choice-letter">${letters[idx]}</span>
              <span>${escapeHtml(ch)}</span>
            </button>
          `
          )
          .join("")}
      </div>
      <div id="quiz-feedback-slot"></div>
      <div id="quiz-next-slot"></div>
    `;

    container.querySelectorAll("[data-choice-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.quiz.answered) return;
        state.quiz.answered = true;
        const chosen = Number(btn.getAttribute("data-choice-idx"));
        const isCorrect = chosen === q.answer;
        if (isCorrect) state.quiz.score += 1;

        container.querySelectorAll("[data-choice-idx]").forEach((b) => {
          const i = Number(b.getAttribute("data-choice-idx"));
          b.disabled = true;
          if (i === q.answer) b.classList.add("is-correct");
          else if (i === chosen) b.classList.add("is-wrong");
        });

        const fb = document.getElementById("quiz-feedback-slot");
        fb.innerHTML = `
          <div class="quiz-feedback">
            <strong>${isCorrect ? "◎ 正解！" : "✕ 惜しい！ 正解は " + letters[q.answer] + " です"}</strong>
            ${escapeHtml(q.explanation)}
          </div>
        `;

        const nextSlot = document.getElementById("quiz-next-slot");
        const isLast = state.quiz.index >= total - 1;
        nextSlot.innerHTML = `<button type="button" class="btn btn-primary" id="quiz-next-btn">${isLast ? "結果を見る →" : "次の問題へ →"}</button>`;
        document.getElementById("quiz-next-btn").addEventListener("click", () => {
          if (isLast) {
            state.quiz.finished = true;
          } else {
            state.quiz.index += 1;
            state.quiz.answered = false;
          }
          renderQuiz();
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Scroll Spy for Sticky Nav
     ------------------------------------------------------------------------ */
  function initScrollSpy() {
    const links = Array.from(document.querySelectorAll(".site-nav a[href^='#']"));
    const sections = links
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    if (!sections.length || typeof IntersectionObserver !== "function") return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === id));
          }
        });
      },
      { rootMargin: "-28% 0px -60% 0px", threshold: 0 }
    );

    sections.forEach((sec) => io.observe(sec));
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function boot() {
    initTheme();
    initMobileNav();
    renderCategoryOverview();
    renderCategoryFilterPills();
    initSearchAndFilters();
    renderEntries();
    initModal();
    initLab();
    renderTimeline();
    initTpoChecker();
    renderQuiz();
    initScrollSpy();

    if (typeof window.initShimonetaVisitorCounter === "function") {
      window.initShimonetaVisitorCounter();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
