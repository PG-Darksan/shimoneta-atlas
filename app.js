/* ==========================================================================
   下ネタ大百科（SHIMONETA ATLAS）— インタラクティブ機能モジュール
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
    labTab: "double",
    dialogueScenarioIdx: 0,
    dialogueStep: 1,
    treadmillIdx: 0,
    curveTaboo: 58,
    curveSafety: 82,
    vectorMode: "self",
    tpo: {
      partner: "friend",
      place: "private",
      genre: "wordplay",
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
          <h3>一致する項目が見つかりませんでした</h3>
          <p>検索キーワードを変えるか、絞り込み条件をリセットして全54項目をご覧ください。</p>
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

    // Prev / Next state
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

    // Deep link check
    const hash = window.location.hash.replace(/^#/, "");
    if (hash && ENTRY_MAP[hash]) {
      openModal(hash);
    }
  }

  /* ------------------------------------------------------------------------
     Structure Analyzer Lab (5 Interactive Humor Engines)
     ------------------------------------------------------------------------ */
  const TREADMILL_EXAMPLES = [
    {
      label: "例1：トイレの呼称進化",
      steps: [
        { num: "STEP 1", title: "直接語（旧来の表現）", desc: "「厠（かわや）」「便所」など機能そのものを指す言葉が一般的だった時代。" },
        { num: "STEP 2", title: "上品な婉曲語の誕生", desc: "直接表現を避けるため「手洗い」「化粧室」「WC」「トイレ（元は仏語で化粧台）」を導入。" },
        { num: "STEP 3", title: "意味の定着・タブー化", desc: "広く使われるうちに「トイレ」自体が直接的な連想を帯び始める（トレッドミル回転）。" },
        { num: "STEP 4", title: "さらなる新表現へ", desc: "商業施設や登山界で「レストルーム」「パウダールーム」「お花摘み」等へ再進化。" }
      ]
    },
    {
      label: "例2：テレビ・ネットの伏せ語",
      steps: [
        { num: "STEP 1", title: "直接的な俗語・NG語", desc: "地上波や配信プラットフォームでそのまま発声しにくい言葉が存在する。" },
        { num: "STEP 2", title: "ポップな隠語・伏せ語化", desc: "昭和の「チョメチョメ」や現代配信の「アルゴスピーク（言い換え造語）」が発明される。" },
        { num: "STEP 3", title: "一般浸透と意味の固定", desc: "視聴者全員が元語を瞬時に連想できるようになり、隠語自体がきわどい意味を帯びる。" },
        { num: "STEP 4", title: "次世代スラングへの更新", desc: "規制アルゴリズムや世代交代に合わせ、新しい比喩やメタ表現へ次々と移行する。" }
      ]
    },
    {
      label: "例3：恋愛段階の暗号",
      steps: [
        { num: "STEP 1", title: "思春期の言いにくさ", desc: "恋愛の進展を直接の言葉で口にするのは気恥ずかしく、仲間内の暗号が求められる。" },
        { num: "STEP 2", title: "順序体系へのマッピング", desc: "日本では「A・B・C」、英語圏では野球の「1st / 2nd / 3rd base」へ置き換える。" },
        { num: "STEP 3", title: "メディア定着とパロディ化", desc: "青春漫画や映画で定番化し、大人世代には懐かしいレトロ語彙へと変化する。" },
        { num: "STEP 4", title: "現代的な表現へ移行", desc: "現代では「距離感」「価値観」など、よりフラットで尊重を重んじる語彙が主流に。" }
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

    if (state.labTab === "double") {
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>二義性エンジン ＆ オブラート度スライダー</h3>
            <p>
              同じテーマでも「どれだけ直接言わずに包むか（オブラート度）」によって、単なる野暮な発言になるか、知的で粋なユーモアになるかが劇的に変わります。
            </p>
            <div class="lab-formula-box">
              <strong>COMEDY EQUATION</strong>
              笑いの品格 ＝（表の健全な文脈 × 裏の連想スピード）÷ 露骨さ
            </div>
            <p>
              右のスライダーを動かして、表現の「オブラート度（婉曲レベル）」を 0〜100 で調整してみてください。江戸落語の「粋」がどこにあるか体感できます。
            </p>
          </div>

          <div class="lab-stage">
            <div class="slider-row">
              <div class="slider-label-line">
                <label for="subtlety-slider">オブラート度（婉曲・機知レベル）</label>
                <span class="tabular" id="subtlety-val">72%</span>
              </div>
              <input type="range" id="subtlety-slider" class="lab-range" min="0" max="100" value="72" />
            </div>

            <div class="spectrum-preview">
              <p class="spectrum-quote" id="subtlety-quote"></p>
              <p class="spectrum-verdict" id="subtlety-verdict"></p>
            </div>

            <div class="mini-metrics">
              <div class="mini-metric">
                <span class="mini-metric-val" id="m-wit">--</span>
                <span class="mini-metric-lbl">機知・粋スコア</span>
              </div>
              <div class="mini-metric">
                <span class="mini-metric-val" id="m-safe">--</span>
                <span class="mini-metric-lbl">TPO安全度</span>
              </div>
              <div class="mini-metric">
                <span class="mini-metric-val" id="m-laugh">--</span>
                <span class="mini-metric-lbl">笑い成立度</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const slider = document.getElementById("subtlety-slider");
      function updateSubtlety() {
        const v = Number(slider.value);
        document.getElementById("subtlety-val").textContent = `${v}%`;
        let quote = "";
        let verdict = "";
        let wit = 0;
        let safe = 0;
        let laugh = 0;

        if (v < 25) {
          quote = "状態：ド直球・オブラートゼロの直接発言";
          verdict = "ひねりが一切ないため「機知の笑い」が起きず、相手の警戒心や不快感（ドン引き・ハラスメントリスク）だけが急上昇する危険帯。";
          wit = Math.round(10 + v * 0.6);
          safe = Math.round(8 + v * 0.5);
          laugh = Math.round(15 + v * 0.7);
        } else if (v < 55) {
          quote = "状態：やや強引なダジャレ・匂わせ発言";
          verdict = "意味はすぐ伝わるが、やや露骨さが残る「深夜ラジオ〜気心の知れた仲間向け」ゾーン。TPOを誤るとスベりやすい。";
          wit = Math.round(35 + (v - 25) * 1.3);
          safe = Math.round(30 + (v - 25) * 1.1);
          laugh = Math.round(45 + (v - 25) * 1.1);
        } else if (v <= 85) {
          quote = "状態：黄金帯「粋なダブルミーニング／江戸落語の領域」";
          verdict = "表面上は100%健全な文章なのに、気づいた人だけが思わずニヤリとする理想ゾーン。逃げ道（健全な意味）があるため品位と笑いが両立します。";
          wit = Math.round(88 + Math.sin(((v - 55) / 30) * Math.PI) * 10);
          safe = Math.round(74 + (v - 55) * 0.6);
          laugh = Math.round(86 + Math.sin(((v - 55) / 30) * Math.PI) * 11);
        } else {
          quote = "状態：婉曲しすぎて「ただの真面目な文章」化";
          verdict = "安全性は満点ですが、裏の意味に誰も気づけないため笑いのトリガーが発火しません。解説を始めると途端に野暮になるゾーン。";
          wit = Math.round(70 - (v - 85) * 2.2);
          safe = 99;
          laugh = Math.round(60 - (v - 85) * 3);
        }

        document.getElementById("subtlety-quote").textContent = quote;
        document.getElementById("subtlety-verdict").textContent = verdict;
        document.getElementById("m-wit").textContent = `${wit}点`;
        document.getElementById("m-safe").textContent = `${safe}点`;
        document.getElementById("m-laugh").textContent = `${laugh}点`;
      }
      slider.addEventListener("input", updateSubtlety);
      updateSubtlety();
      return;
    }

    if (state.labTab === "dialogue") {
      const sc = DATA.dialogueScenarios[state.dialogueScenarioIdx];
      const visibleLines = sc.lines.slice(0, state.dialogueStep);
      const currentNote = sc.lines[state.dialogueStep - 1].note;

      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>すれ違い構文シミュレーター</h3>
            <p>
              Aさんは100%健全な日常トピックを話しているのに、主語の省略によってBさんの脳内では別のストーリーが進行する「アンビギュアス・ダイアログ」の構造を1行ずつ体験できます。
            </p>
            <div class="dialogue-controls">
              ${DATA.dialogueScenarios
                .map(
                  (s, i) =>
                    `<button type="button" class="filter-pill${i === state.dialogueScenarioIdx ? " is-active" : ""}" data-sc-idx="${i}">${escapeHtml(s.title)}</button>`
                )
                .join("")}
            </div>
            <div class="lab-formula-box">
              <strong>STRUCTURAL COMMENTARY（ステップ ${state.dialogueStep} / ${sc.lines.length}）</strong>
              ${escapeHtml(currentNote)}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" id="dlg-next-btn"${state.dialogueStep >= sc.lines.length ? " disabled" : ""}>次のセリフへ →</button>
              <button type="button" class="btn btn-secondary" id="dlg-reset-btn">最初から見る</button>
            </div>
          </div>

          <div class="lab-stage">
            <div class="dialogue-row">
              <div class="dialogue-col">
                <div class="dialogue-col-head">話し手Aの頭の中：${escapeHtml(sc.speakerATopic)}</div>
                ${visibleLines
                  .map(
                    (ln, i) =>
                      `<div class="dialogue-bubble${i === visibleLines.length - 1 ? " is-current" : ""}">${escapeHtml(ln.a)}</div>`
                  )
                  .join("")}
              </div>
              <div class="dialogue-col">
                <div class="dialogue-col-head is-b">聞き手Bの勘違い：${escapeHtml(sc.speakerBAssumed)}</div>
                ${visibleLines
                  .map(
                    (ln, i) =>
                      `<div class="dialogue-bubble${i === visibleLines.length - 1 ? " is-current" : ""}">${escapeHtml(ln.b)}</div>`
                  )
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-sc-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.dialogueScenarioIdx = Number(btn.getAttribute("data-sc-idx"));
          state.dialogueStep = 1;
          renderLab();
        });
      });
      const nextBtn = document.getElementById("dlg-next-btn");
      const resetBtn = document.getElementById("dlg-reset-btn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          if (state.dialogueStep < sc.lines.length) {
            state.dialogueStep += 1;
            renderLab();
          }
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          state.dialogueStep = 1;
          renderLab();
        });
      }
      return;
    }

    if (state.labTab === "treadmill") {
      const ex = TREADMILL_EXAMPLES[state.treadmillIdx];
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>婉曲語のトレッドミル（言い換え進化ループ）</h3>
            <p>
              言語学で「なぜトイレや恋愛に関する言い換え表現ばかり歴史上こんなに増え続けるのか？」を説明する法則です。上品な言葉に置き換えても、使ううちに元の連想が追いつき、再び新語が必要になります。
            </p>
            <div class="dialogue-controls">
              ${TREADMILL_EXAMPLES.map(
                (item, i) =>
                  `<button type="button" class="filter-pill${i === state.treadmillIdx ? " is-active" : ""}" data-tm-idx="${i}">${escapeHtml(item.label)}</button>`
              ).join("")}
            </div>
            <div class="lab-formula-box">
              <strong>LINGUISTIC PRINCIPLE</strong>
              言葉の響きを変えても「指し示す対象のタブー感」は消えないため、時代ごとに婉曲表現が更新され続けます。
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
      return;
    }

    if (state.labTab === "curve") {
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>良性違反マップ（笑いとドン引きの境界線）</h3>
            <p>
              心理学の「良性違反理論（Benign Violation Theory）」では、<strong>タブーによる緊張（違反度）</strong>と<strong>場の安心感・同意（良性度）</strong>の2軸が交差する領域でのみ心地よい笑いが生まれます。
            </p>
            <div class="slider-row">
              <div class="slider-label-line">
                <label for="curve-taboo">タブー・際どさ（違反度）</label>
                <span class="tabular" id="curve-taboo-val">${state.curveTaboo}</span>
              </div>
              <input type="range" id="curve-taboo" class="lab-range" min="5" max="95" value="${state.curveTaboo}" />
            </div>
            <div class="slider-row">
              <div class="slider-label-line">
                <label for="curve-safety">関係性・場の安心感（良性度）</label>
                <span class="tabular" id="curve-safety-val">${state.curveSafety}</span>
              </div>
              <input type="range" id="curve-safety" class="lab-range" min="5" max="95" value="${state.curveSafety}" />
            </div>
            <div class="lab-formula-box" id="curve-status-box"></div>
          </div>

          <div class="lab-stage">
            <div class="curve-svg-wrap">
              <svg class="curve-svg" viewBox="0 0 360 240" role="img" aria-label="良性違反マップ（横軸：タブー度、縦軸：場の安心感）">
                <rect x="44" y="16" width="296" height="184" rx="6" fill="var(--bg-subtle)" stroke="var(--border-subtle)" />
                <!-- Sweet spot ellipse -->
                <ellipse cx="205" cy="72" rx="76" ry="44" fill="var(--accent-pine-soft)" stroke="var(--accent-pine)" stroke-dasharray="4 3" />
                <text x="205" y="76" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-pine)">笑いのスイートスポット</text>
                <!-- Danger zone -->
                <rect x="195" y="130" width="140" height="64" rx="5" fill="var(--accent-shu-soft)" />
                <text x="265" y="166" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-shu)">不快・ドン引き危険帯</text>
                <!-- Boring zone -->
                <text x="95" y="108" text-anchor="middle" font-size="11" fill="var(--ink-muted)">穏やか・日常会話</text>
                <!-- Axes labels -->
                <text x="192" y="226" text-anchor="middle" font-size="11" fill="var(--ink-secondary)">タブー度・際どさ（違反） →</text>
                <text x="16" y="112" text-anchor="middle" font-size="11" fill="var(--ink-secondary)" transform="rotate(-90 16 112)">場の安心感（良性） →</text>
                <!-- Dynamic dot -->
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
          label = "判定：穏やかな日常トークゾーン";
          desc = "タブー感が薄いためリスクはほぼゼロ。排泄系の軽いあるあるやほのぼの会話がここに位置します。";
        } else if (state.curveSafety < 45 && state.curveTaboo >= 45) {
          label = "判定：ドン引き・ハラスメント危険帯";
          desc = "場の安心感や信頼関係が不足した状態で際どい話題を振ると、笑いではなく強い不快感・警戒心を引き起こします。";
        } else if (state.curveSafety >= 55 && state.curveTaboo >= 32 && state.curveTaboo <= 82) {
          label = "判定：心地よい笑いのスイートスポット";
          desc = "「適度なタブーのくすぐり」と「誰も傷つかない安心感」が両立し、最もスマートに笑いが起きる理想領域です。";
        } else {
          label = "判定：バランス要調整ゾーン";
          desc = "かなり攻めた内容のため、親密な仲でも表現をマイルドに包む（婉曲化）か自虐に寄せると安全にウケます。";
        }
        statusBox.innerHTML = `<strong>${escapeHtml(label)}</strong>${escapeHtml(desc)}`;
      }
      tabooInput.addEventListener("input", updateCurve);
      safetyInput.addEventListener("input", updateCurve);
      updateCurve();
      return;
    }

    if (state.labTab === "vector") {
      body.innerHTML = `
        <div class="lab-grid">
          <div class="lab-copy">
            <h3>笑いの「攻撃ベクトル」比較</h3>
            <p>
              同じユーモアでも、笑いの矢印が<strong>「自分（自虐）」</strong>に向くか、<strong>「人間共通の構造（あるある）」</strong>に向くか、<strong>「目の前の他者」</strong>に向くかで、信頼を得るか失うかが真逆になります。
            </p>
            <div class="lab-formula-box">
              <strong>GOLDEN RULE OF HUMOR</strong>
              品のある笑いは「自分」か「言葉の構造」を笑い、決して目の前の誰かの尊厳を標的にしません。
            </div>
          </div>

          <div class="lab-stage">
            <div class="vector-compare">
              <div class="vector-box">
                <h4 style="color:var(--accent-pine);">◎ 安全・好感度が高いベクトル</h4>
                <ul>
                  <li><strong>自分 → 自分（自虐・失敗談）</strong>：思春期の赤面失敗や勘違いをカラッと語る。</li>
                  <li><strong>自分 → 構造・言語（言葉遊び）</strong>：すれ違い構文、語源トリビア、古典落語の機知。</li>
                  <li><strong>自分 → 普遍あるある</strong>：健康診断や家族とテレビ観賞中の気まずさなど全員が共感できる体験。</li>
                </ul>
              </div>
              <div class="vector-box">
                <h4 style="color:var(--accent-shu);">✕ 危険・信頼を失うベクトル</h4>
                <ul>
                  <li><strong>自分 → 他者の容姿・私生活</strong>：相手の身体や恋愛事情を笑いものにする。</li>
                  <li><strong>上位者 → 下位者（権力勾配）</strong>：上司や先輩が、断りにくい後輩へ性的冗談を振る。</li>
                  <li><strong>多数派 → 特定の個人</strong>：逃げ場のないグループ内で1人を晒し上げる。</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      `;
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
    let score = 68;

    const partnerDelta = {
      friend: +22,
      colleague: -14,
      boss: -34,
      stranger: -28,
      family: -8
    };
    const placeDelta = {
      private: +12,
      work: -32,
      sns: -30,
      latenight: +10
    };
    const genreDelta = {
      excretion: +12,
      wordplay: +14,
      selfdep: +16,
      trivia: +24,
      adult: -32
    };
    const styleDelta = {
      subtle: +14,
      direct: -26
    };

    score += (partnerDelta[partner] || 0) + (placeDelta[place] || 0) + (genreDelta[genre] || 0) + (styleDelta[style] || 0);

    // Hard compliance guardrails
    if (genre === "adult" && (place === "work" || partner === "boss" || partner === "family" || place === "sns")) {
      score = Math.min(score, 18);
    }
    if (style === "direct" && (place === "work" || place === "sns" || partner === "boss" || partner === "stranger")) {
      score = Math.min(score, 24);
    }
    if (genre === "trivia" && style === "subtle") {
      score = Math.max(score, 72);
    }

    score = Math.max(4, Math.min(98, Math.round(score)));

    let verdictClass = "is-safe";
    let verdictLabel = "GREEN · 安全圏（場になじみやすい）";
    let meterColor = "var(--accent-pine)";
    let title = "心地よい笑いになりやすい組み合わせです";
    let desc = "相手との距離感・場・表現のバランスが良く、軽やかなコミュニケーションとして受け入れられやすい条件です。";

    if (score < 40) {
      verdictClass = "is-danger";
      verdictLabel = "RED · 厳禁・高リスク（ハラスメント／炎上危険）";
      meterColor = "var(--accent-shu)";
      title = "この組み合わせは言わないのが最善です";
      desc = "相手がNOと言いにくい関係性、または公的・記録に残る場での際どい表現です。冗談のつもりでも信頼喪失やハラスメント認定に直結する恐れがあります。";
    } else if (score < 70) {
      verdictClass = "is-caution";
      verdictLabel = "AMBER · 要配慮（空気とオブラートが必須）";
      meterColor = "var(--accent-amber)";
      title = "相手の様子を見ながら慎重に扱うべきライン";
      desc = "ウケる可能性もありますが、受け手によっては気まずく感じる境界帯です。表現を一段マイルドにするか、語源・あるある話へ寄せるのが安全です。";
    }

    const tips = [];
    if (place === "work" || partner === "boss") {
      tips.push("職場・上下関係では「愛想笑い」と「本心の歓迎」の見分けがつかないため、性的ニュアンスは完全に封印するのがプロのマナーです。");
    }
    if (place === "sns") {
      tips.push("公開SNSは文脈を切り取られて半永久的に残ります。内輪ノリはクローズドな場だけに留めましょう。");
    }
    if (style === "direct") {
      tips.push("直接的な表現を「比喩・すれ違い・語源トーク」に包み直すだけで、安全性と面白さの両方が大きく向上します。");
    }
    if (genre === "excretion") {
      tips.push("排泄・トイレ系は性的リスクが低い反面、食事中や会食前後だけは避けるのがエチケットです。");
    }
    if (genre === "adult") {
      tips.push("大人の話題は「双方の明確な同意・親密な関係・私的空間・自虐ベース」の4条件が揃った時だけ解禁しましょう。");
    }
    if (tips.length < 3) {
      tips.push("笑いの矛先は他者ではなく「自分の失敗談」または「日本語の仕組み・歴史雑学」に向けると失敗しません。");
    }
    if (tips.length < 3) {
      tips.push("相手が乗ってこないと感じたら、弁解せず0.5秒で爽やかに話題を切り替える「引き際の良さ」が粋の条件です。");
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
     12-Question Cultural & Etiquette Quiz
     ------------------------------------------------------------------------ */
  function renderQuiz() {
    const container = document.getElementById("quiz-container");
    if (!container) return;

    const total = DATA.quizQuestions.length;
    if (state.quiz.finished) {
      const s = state.quiz.score;
      let rank = "下ネタ教養・見習い";
      let msg = "事典の解説や年表を読み返すと、言葉遊びと歴史の奥深さがさらに見えてきます。";
      if (s === total) {
        rank = "艶笑文化の人間国宝（満点！）";
        msg = "語源・古典・心理学・令和のマナーまで完全制覇。品格とユーモアを兼ね備えた真の粋人です！";
      } else if (s >= 10) {
        rank = "寄席の粋人（マスター級）";
        msg = "歴史背景から現代コンプライアンスまで極めて高い教養をお持ちです。";
      } else if (s >= 7) {
        rank = "深夜ラジオのハガキ職人級";
        msg = "笑いの構造と文化への理解が深い好成績！ もう一歩で全問制覇です。";
      } else if (s >= 4) {
        rank = "マナー優等生・研究員";
        msg = "基本はしっかり押さえています。気になる項目の詳細解説もぜひ覗いてみてください。";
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
