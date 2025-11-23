let hotKeywords = [];
let originalHotKeywords = [];
let editingId = null; // 수정 중인 id (null이면 새로 추가)

async function initSearchSettingsTab() {
  const params = new URLSearchParams(window.location.search);
  const currentTab = params.get("tab") || "basic";
  if (currentTab !== "search") return; // 검색 탭일 때만 동작

  const tableBody = document.querySelector("#hotKeywordTable tbody");
  const btnAdd = document.getElementById("btnAddHotKeyword");
  const btnReset = document.getElementById("btnResetHotKeywords");
  const btnSave = document.getElementById("btnSaveHotKeywords");

  if (!tableBody || !btnAdd) return;

  // 1) 데이터 로딩
  try {
    const res = await fetch("../data/hot-keywords.json?_=" + Date.now());
    hotKeywords = await res.json();
    // 원본 백업 (되돌리기용)
    originalHotKeywords = JSON.parse(JSON.stringify(hotKeywords));
    renderHotKeywordTable();
  } catch (e) {
    console.error("HOT 키워드 로딩 오류:", e);
    hotKeywords = [];
    originalHotKeywords = [];
  }

  // 2) 이벤트 바인딩
  btnAdd.addEventListener("click", () => openHotKeywordModal("create"));

  if (btnReset) {
    btnReset.addEventListener("click", () => {
      hotKeywords = JSON.parse(JSON.stringify(originalHotKeywords));
      renderHotKeywordTable();
    });
  }

  if (btnSave) {
    btnSave.addEventListener("click", () => {
      // ⚠️ 여기서 실제 저장 API 호출 필요
      console.log("저장해야 할 HOT 키워드 데이터:", hotKeywords);
      alert("지금은 프론트에서만 변경되었습니다.\n나중에 백엔드 API와 연결하면 실제로 저장할 수 있어요.");
    });
  }

  // 테이블 내 버튼들 이벤트 (이벤트 위임)
  tableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;

    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;

    if (!id || !action) return;

    if (action === "up") moveHotKeyword(id, -1);
    if (action === "down") moveHotKeyword(id, 1);
    if (action === "edit") openHotKeywordModal("edit", id);
    if (action === "delete") deleteHotKeyword(id);
  });

  // 모달 버튼
  const modalCancelBtn = document.getElementById("modalCancelBtn");
  const modalSaveBtn = document.getElementById("modalSaveBtn");

  if (modalCancelBtn) {
    modalCancelBtn.addEventListener("click", closeHotKeywordModal);
  }
  if (modalSaveBtn) {
    modalSaveBtn.addEventListener("click", saveHotKeywordFromModal);
  }
}

function renderHotKeywordTable() {
  const tbody = document.querySelector("#hotKeywordTable tbody");
  if (!tbody) return;

  // order 기준 정렬
  hotKeywords.sort((a, b) => (a.order || 0) - (b.order || 0));

  tbody.innerHTML = "";

  hotKeywords.forEach((item, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${item.keyword}</td>
      <td>${item.url || ""}</td>
      <td>${item.active ? "사용" : "미사용"}</td>
      <td>
        <button class="btn-small" data-action="up" data-id="${item.id}">▲</button>
        <button class="btn-small" data-action="down" data-id="${item.id}">▼</button>
        <button class="btn-small" data-action="edit" data-id="${item.id}">수정</button>
        <button class="btn-small btn-danger" data-action="delete" data-id="${item.id}">삭제</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function moveHotKeyword(id, direction) {
  const index = hotKeywords.findIndex(k => k.id === id);
  if (index === -1) return;

  const swapIndex = index + direction;
  if (swapIndex < 0 || swapIndex >= hotKeywords.length) return;

  const tmp = hotKeywords[index];
  hotKeywords[index] = hotKeywords[swapIndex];
  hotKeywords[swapIndex] = tmp;

  // order 다시 부여
  hotKeywords.forEach((k, idx) => {
    k.order = idx + 1;
  });

  renderHotKeywordTable();
}

function deleteHotKeyword(id) {
  if (!confirm("해당 HOT 키워드를 삭제하시겠습니까?")) return;
  hotKeywords = hotKeywords.filter(k => k.id !== id);
  hotKeywords.forEach((k, idx) => {
    k.order = idx + 1;
  });
  renderHotKeywordTable();
}

function openHotKeywordModal(mode, id) {
  const modal = document.getElementById("hotKeywordModal");
  const titleEl = document.getElementById("hotKeywordModalTitle");
  const keywordInput = document.getElementById("modalKeywordInput");
  const urlInput = document.getElementById("modalUrlInput");
  const activeInput = document.getElementById("modalActiveInput");

  if (!modal || !titleEl || !keywordInput || !urlInput || !activeInput) return;

  if (mode === "create") {
    editingId = null;
    titleEl.textContent = "HOT 키워드 추가";
    keywordInput.value = "";
    urlInput.value = "";
    activeInput.checked = true;
  } else if (mode === "edit" && id != null) {
    editingId = id;
    const item = hotKeywords.find(k => k.id === id);
    if (!item) return;

    titleEl.textContent = "HOT 키워드 수정";
    keywordInput.value = item.keyword || "";
    urlInput.value = item.url || "";
    activeInput.checked = !!item.active;
  }

  modal.style.display = "flex";
}

function closeHotKeywordModal() {
  const modal = document.getElementById("hotKeywordModal");
  if (modal) modal.style.display = "none";
}

function saveHotKeywordFromModal() {
  const keywordInput = document.getElementById("modalKeywordInput");
  const urlInput = document.getElementById("modalUrlInput");
  const activeInput = document.getElementById("modalActiveInput");

  const keyword = keywordInput.value.trim();
  const url = urlInput.value.trim();
  const active = activeInput.checked;

  if (!keyword) {
    alert("키워드를 입력해 주세요.");
    keywordInput.focus();
    return;
  }

  if (editingId == null) {
    // 새로 추가
    const newId = hotKeywords.length ? Math.max(...hotKeywords.map(k => k.id)) + 1 : 1;
    const newOrder = hotKeywords.length + 1;
    hotKeywords.push({
      id: newId,
      keyword,
      url,
      active,
      order: newOrder
    });
  } else {
    // 수정
    const item = hotKeywords.find(k => k.id === editingId);
    if (item) {
      item.keyword = keyword;
      item.url = url;
      item.active = active;
    }
  }

  renderHotKeywordTable();
  closeHotKeywordModal();
}
