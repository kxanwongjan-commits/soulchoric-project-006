(() => {
  const $ = (id) => document.getElementById(id);
  let client = null;
  let profile = null;
  let demoMode = false;
  let authMode = "login";

  const demoProfiles = [
    {
      id: "JM-0015",
      email: "kxanwongjanloy@gmail.com",
      display_name: "วินาศ สันทะไว",
      nickname: "อาสัญ",
      personnel_code: "JM-0015",
      age: 21,
      role: "admin",
      status: "ประจำงาน",
      hp: 100,
      sanity: 100,
      personality: 3,
      balance: 120,
      portrait_url: "",
      last_login: "2026-12-28T17:30:38"
    },
    {
      id: "JM-0016",
      email: "manunchaya.ff@gmail.com",
      display_name: "มานุชญา",
      nickname: "นุน",
      personnel_code: "JM-0016",
      age: 21,
      role: "admin",
      status: "ประจำงาน",
      hp: 100,
      sanity: 100,
      personality: 3,
      balance: 120,
      portrait_url: "",
      last_login: "2026-12-28T17:30:38"
    },
    {
      id: "SC-002",
      email: "kai@example.com",
      display_name: "ไค อนันต์",
      nickname: "ไค",
      personnel_code: "SC-002",
      age: 20,
      role: "user",
      status: "เฝ้าระวัง",
      hp: 80,
      sanity: 75,
      personality: 2,
      balance: 50,
      portrait_url: "",
      last_login: "2026-12-26T22:30:00"
    }
  ];
  let demoInventory = [
    { id: "d1", user_id: "JM-0015", item_name: "ค่าความประพฤติดี", quantity: 1 },
    { id: "d2", user_id: "JM-0015", item_name: "ไอเทมพิเศษ", quantity: 1 }
  ];
  let demoLogs = [
    { id: "l1", user_id: "JM-0015", created_at: "2026-12-25", type: "เงิน", detail: "ได้ +฿120" },
    { id: "l2", user_id: "JM-0015", created_at: "2026-12-24", type: "ตำแหน่ง", detail: "จากประจำงาน → ปกติ" },
    { id: "l3", user_id: "JM-0015", created_at: "2026-12-24", type: "ความประพฤติ", detail: "3 ดาว" },
    { id: "l4", user_id: "JM-0015", created_at: "2026-12-24", type: "สาเหตุ", detail: "ค่าเริ่มต้นผู้ใช้ทำงาน" }
  ];
  const defaultSiteSettings = {
    site_title: "CAM 22 • Personnel Files",
    header_label: "CAM 22 • PERSONNEL FILES",
    color_bg: "#071126",
    color_nav: "#080f20",
    color_paper: "#eee7cf",
    color_accent: "#a63022"
  };
  let siteSettings = { ...defaultSiteSettings };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>\"']/g, (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("th-TH");
  }

  function showNotice(message, type = "error") {
    const notice = $("notice");
    notice.textContent = message;
    notice.className = `notice ${type}`;
    notice.hidden = false;
  }

  function showApp(show) {
    $("login-screen").hidden = show;
    $("app-screen").hidden = !show;
  }

  function applySiteSettings(settings) {
    siteSettings = { ...defaultSiteSettings, ...settings };
    const root = document.documentElement;
    root.style.setProperty("--site-bg", siteSettings.color_bg);
    root.style.setProperty("--site-nav", siteSettings.color_nav);
    root.style.setProperty("--site-paper", siteSettings.color_paper);
    root.style.setProperty("--site-accent", siteSettings.color_accent);
    document.title = siteSettings.site_title;
    $("site-header-label").textContent = siteSettings.header_label;
    document.querySelector('meta[name="theme-color"]').content = siteSettings.color_nav;
  }

  async function loadSiteSettings() {
    if (demoMode) {
      const saved = localStorage.getItem("soulchoric-site-settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("บันทึกธีมตัวอย่างในเครื่องไม่ถูกต้อง");
        }
        const safeSettings = {
          ...defaultSiteSettings,
          site_title: typeof parsed.site_title === "string" ? parsed.site_title.slice(0, 80) : defaultSiteSettings.site_title,
          header_label: typeof parsed.header_label === "string" ? parsed.header_label.slice(0, 80) : defaultSiteSettings.header_label
        };
        for (const key of ["color_bg", "color_nav", "color_paper", "color_accent"]) {
          safeSettings[key] = /^#[0-9a-f]{6}$/i.test(parsed[key]) ? parsed[key] : defaultSiteSettings[key];
        }
        applySiteSettings(safeSettings);
      } else {
        applySiteSettings(defaultSiteSettings);
      }
      return;
    }

    const { data, error } = await client.from("site_settings")
      .select("site_title,header_label,color_bg,color_nav,color_paper,color_accent")
      .eq("id", 1)
      .single();
    if (error) throw error;
    applySiteSettings(data);
  }

  function renderSiteSettingsForm() {
    $("setting-site-title").value = siteSettings.site_title;
    $("setting-header-label").value = siteSettings.header_label;
    $("setting-bg").value = siteSettings.color_bg;
    $("setting-nav").value = siteSettings.color_nav;
    $("setting-paper").value = siteSettings.color_paper;
    $("setting-accent").value = siteSettings.color_accent;
  }

  function setAuthMode(mode) {
    authMode = mode;
    const signup = mode === "signup";
    $("signup-name-wrap").hidden = !signup;
    $("auth-name").required = signup;
    $("auth-submit").textContent = signup ? "สมัครสมาชิก" : "เข้าสู่ระบบ";
    $("auth-mode-toggle").textContent = signup ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครใช้งาน";
  }

  function logoutButton() {
    let button = $("logout-btn");
    if (!button) {
      button = document.createElement("button");
      button.id = "logout-btn";
      button.type = "button";
      button.className = "logout";
      button.textContent = "ออกจากระบบ";
      document.querySelector(".nav-wrap").appendChild(button);
      button.addEventListener("click", async () => {
        if (demoMode) {
          profile = null;
          showApp(false);
          return;
        }
        await client.auth.signOut();
        profile = null;
        showApp(false);
      });
    }
  }

  function switchTab(tabId) {
    if (["admin", "site-settings"].includes(tabId) && profile?.role !== "admin") return;
    document.querySelectorAll(".section").forEach((section) =>
      section.classList.toggle("active", section.id === tabId)
    );
    document.querySelectorAll(".nav-btn").forEach((button) =>
      button.classList.toggle("active", button.dataset.tab === tabId)
    );
  }

  function hpBlocks(hp) {
    let html = "";
    for (let i = 1; i <= 20; i++) {
      html += `<span class="hp-block ${i <= Math.ceil(hp / 5) ? "live" : ""}"></span>`;
    }
    return html;
  }

  function renderExplorer() {
    const name = escapeHtml(profile.display_name || "นักสำรวจ");
    const code = escapeHtml(profile.personnel_code || profile.id);
    const hp = Math.max(0, Math.min(100, Number(profile.hp) || 0));
    const sanity = Math.max(0, Math.min(100, Number(profile.sanity) || 0));
    const personality = Math.max(0, Math.min(5, Number(profile.personality) || 0));
    const stars = "★".repeat(personality) + "☆".repeat(5 - personality);
    const needle = -100 + sanity * 2;
    const portrait = profile.portrait_url
      ? `<img class="portrait" src="${escapeHtml(profile.portrait_url)}" alt="${name}">`
      : `<div class="portrait-placeholder">${escapeHtml(code).slice(0, 8)}</div>`;

    $("explorer-card-content").innerHTML = `
      <article class="personnel-sheet">
        <div class="sheet-tab">แฟ้มประวัติพนักงาน · ${code}</div>
        <div class="sheet-top">
          <div class="portrait-wrap">${portrait}<div class="form-stamp">NORMAN</div></div>
          <div>
            <div class="sheet-kicker">PERSONNEL RECORD · FORM 14</div>
            <h1 class="sheet-name">${name}</h1>
            <p class="nickname">ชื่อเล่น “${escapeHtml(profile.nickname || "-")}”</p>
            <div class="profile-row"><span>รหัสพนักงาน</span><span class="value">${code}</span></div>
            <div class="profile-row"><span>อายุ</span><span class="value">${escapeHtml(profile.age)} ปี</span></div>
            <div class="profile-row"><span>บรรจุเมื่อ</span><span class="value">${escapeHtml(formatDate(profile.created_at || profile.last_login))}</span></div>
          </div>
        </div>
        <div class="sheet-bottom">
          <div class="sanity-gauge">
            <div class="gauge-arc" style="--needle:${needle}deg"></div>
            <div class="gauge-label"><span>SANITY</span><span>${sanity} / 100</span></div>
          </div>
          <div class="status-bars">
            <div class="status-label"><span>HP</span><span>${hp} / 100</span></div>
            <div class="hp-blocks">${hpBlocks(hp)}</div>
            <p class="personality">ความประพฤติ</p>
            <div class="stars">${stars} <span class="value">${personality}/5</span></div>
          </div>
          <aside class="money">
            <div class="money-label">เงินสะสม</div>
            <div class="money-value">฿${Number(profile.balance || 0)}</div>
            <div class="money-link" data-tab-jump="bag">ดูรายการเงิน</div>
          </aside>
        </div>
      </article>
    `;
  }

  function renderHistory(logs) {
    const tbody = $("history-tbody");
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty-state">ยังไม่มีประวัติการเปลี่ยนแปลง</td></tr>';
      return;
    }
    tbody.innerHTML = logs.map((log) => `
      <tr>
        <td class="value">${escapeHtml(formatDate(log.created_at))}</td>
        <td class="value">${escapeHtml(log.type)}</td>
        <td>${escapeHtml(log.detail)}</td>
      </tr>
    `).join("");
  }

  function renderBag(items) {
    const wrap = $("bag-container");
    if (!items.length) {
      wrap.innerHTML = '<div class="empty-state">ยังไม่มีรายการเงินหรือรายจ่าย</div>';
      return;
    }
    wrap.innerHTML = items.map((item) => `
      <article class="personnel-card">
        <h3>${escapeHtml(item.item_name)}</h3>
        <div class="item-qty">${Number(item.quantity) >= 0 ? "+" : ""}${Number(item.quantity)}</div>
      </article>
    `).join("");
  }

  function renderAdmin(users, inventory) {
    const select = $("admin-target-user");
    select.innerHTML = users.map((user) =>
      `<option value="${escapeHtml(user.id)}">${escapeHtml(user.personnel_code || user.id)} — ${escapeHtml(user.display_name || "นักสำรวจ")}</option>`
    ).join("");

    const fillAdminFields = () => {
      const user = users.find((item) => item.id === select.value);
      if (!user) return;
      $("admin-display-name").value = user.display_name || "";
      $("admin-nickname").value = user.nickname || "";
      $("admin-personnel-code").value = user.personnel_code || "";
      $("admin-age").value = user.age ?? "";
      $("admin-status").value = user.status || "";
      $("admin-hp").value = user.hp ?? 100;
      $("admin-sanity").value = user.sanity ?? 100;
      $("admin-personality").value = user.personality ?? 3;
      $("admin-balance").value = user.balance ?? 0;
      $("admin-portrait").value = user.portrait_url || "";
    };
    select.onchange = fillAdminFields;
    fillAdminFields();

    $("admin-users-tbody").innerHTML = users.map((user) => {
      const items = inventory.filter((item) => item.user_id === user.id)
        .map((item) => `${escapeHtml(item.item_name)} (${Number(item.quantity)})`)
        .join(", ") || "—";
      return `
        <tr>
          <td>${escapeHtml(user.email)}</td>
          <td>${escapeHtml(user.personnel_code || "—")}</td>
          <td>${escapeHtml(user.display_name || "นักสำรวจ")}</td>
          <td>${escapeHtml(user.role)}</td>
          <td>${Number(user.hp)} / ${Number(user.sanity)}</td>
          <td>${items}</td>
        </tr>
      `;
    }).join("");
  }

  async function renderData() {
    if (demoMode) {
      renderExplorer();
      renderHistory(demoLogs.filter((log) => log.user_id === profile.id));
      renderBag(demoInventory.filter((item) => item.user_id === profile.id));
      if (profile.role === "admin") renderAdmin(demoProfiles, demoInventory);
      $("admin-nav").hidden = profile.role !== "admin";
      $("site-settings-nav").hidden = profile.role !== "admin";
      if (profile.role === "admin") renderSiteSettingsForm();
      return;
    }

    const isAdmin = profile.role === "admin";
    const [inventoryResult, logsResult, profilesResult] = await Promise.all([
      client.from("inventory").select("id,user_id,item_name,quantity").order("item_name"),
      client.from("activity_logs").select("id,user_id,created_at,type,detail").order("created_at", { ascending: false }).limit(200),
      isAdmin
        ? client.from("profiles").select("id,email,display_name,nickname,personnel_code,age,role,status,hp,sanity,personality,balance,portrait_url,last_login,created_at").order("created_at")
        : Promise.resolve({ data: [], error: null })
    ]);
    for (const result of [inventoryResult, logsResult, profilesResult]) {
      if (result.error) throw result.error;
    }
    const inventory = inventoryResult.data || [];
    const logs = logsResult.data || [];
    const users = profilesResult.data || [];
    renderExplorer();
    renderHistory(logs.filter((log) => log.user_id === profile.id));
    renderBag(inventory.filter((item) => item.user_id === profile.id));
    if (isAdmin) renderAdmin(users, inventory);
    $("site-settings-nav").hidden = !isAdmin;
    if (isAdmin) renderSiteSettingsForm();
  }

  async function loadSupabaseUser(user) {
    const { data, error } = await client.from("profiles").select("*").eq("id", user.id).single();
    if (error) throw error;
    profile = data;
    await client.rpc("record_my_login");
    profile.last_login = new Date().toISOString();
    $("admin-nav").hidden = profile.role !== "admin";
    $("site-settings-nav").hidden = profile.role !== "admin";
    await renderData();
    showApp(true);
    switchTab("explorer");
  }

  async function start() {
    logoutButton();
    const config = window.SOULCHORIC_CONFIG;
    if (
      !config ||
      !config.supabaseUrl ||
      config.supabaseUrl.includes("YOUR-PROJECT") ||
      !config.supabaseAnonKey ||
      config.supabaseAnonKey.includes("YOUR_SUPABASE")
    ) {
      demoMode = true;
      $("auth-mode-toggle").hidden = true;
      await loadSiteSettings();
      showNotice("โหมดแสดงตัวอย่าง: ใช้อีเมลใดก็ได้และรหัสผ่านอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (!window.supabase?.createClient) {
      showNotice("โหลด Supabase client ไม่สำเร็จ");
      $("auth-submit").disabled = true;
      return;
    }
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    await loadSiteSettings();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (data.session) await loadSupabaseUser(data.session.user);
  }

  $("auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (demoMode) {
      const email = $("auth-email").value.trim();
      const password = $("auth-password").value;
      if (password.length < 8) {
        showNotice("รหัสผ่านตัวอย่างต้องอย่างน้อย 8 ตัวอักษร");
        return;
      }
      profile = demoProfiles.find((item) => item.email === email) || demoProfiles[1];
      $("admin-nav").hidden = profile.role !== "admin";
      await renderData();
      showApp(true);
      switchTab("explorer");
      showNotice("โหมดแสดงตัวอย่าง — ใช้บัญชีตัวอย่างได้ทันที", "success");
      return;
    }

    const email = $("auth-email").value.trim();
    const password = $("auth-password").value;
    try {
      if (authMode === "signup") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { display_name: $("auth-name").value.trim() } }
        });
        if (error) throw error;
        if (data.session) await loadSupabaseUser(data.session.user);
        else showNotice("สมัครสำเร็จ กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ", "success");
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await loadSupabaseUser(data.user);
      }
    } catch (error) {
      showNotice(error.message || "เข้าสู่ระบบไม่สำเร็จ");
    }
  });

  $("auth-mode-toggle").addEventListener("click", () =>
    setAuthMode(authMode === "login" ? "signup" : "login")
  );

  document.querySelectorAll(".nav-btn").forEach((button) =>
    button.addEventListener("click", () => switchTab(button.dataset.tab))
  );

  $("explorer-card-content").addEventListener("click", (event) => {
    const jump = event.target.closest("[data-tab-jump]");
    if (jump) switchTab(jump.dataset.tabJump);
  });

  $("admin-item-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (profile?.role !== "admin") return;
    const targetId = $("admin-target-user").value;
    const displayName = $("admin-display-name").value.trim();
    const nickname = $("admin-nickname").value.trim();
    const personnelCode = $("admin-personnel-code").value.trim();
    const age = Number($("admin-age").value);
    const status = $("admin-status").value.trim();
    const hp = Number($("admin-hp").value);
    const sanity = Number($("admin-sanity").value);
    const personality = Number($("admin-personality").value);
    const balance = Number($("admin-balance").value);
    const portraitUrl = $("admin-portrait").value.trim();
    const itemName = $("admin-item-name").value.trim();
    const quantity = $("admin-item-qty").value === "" ? 0 : Number($("admin-item-qty").value);
    if (!Number.isInteger(age) && $("admin-age").value !== "") {
      showNotice("อายุต้องเป็นจำนวนเต็ม");
      return;
    }
    if (![hp, sanity, personality, balance].every(Number.isFinite)) {
      showNotice("กรุณากรอกตัวเลขให้ครบ");
      return;
    }
    if (hp < 0 || hp > 100 || sanity < 0 || sanity > 100 || personality < 0 || personality > 5) {
      showNotice("HP/Sanity ต้องอยู่ในช่วง 0–100 และความประพฤติ 0–5");
      return;
    }

    if (demoMode) {
      const target = demoProfiles.find((item) => item.id === targetId);
      if (target) Object.assign(target, {
        display_name: displayName || target.display_name,
        nickname: nickname || target.nickname,
        personnel_code: personnelCode || target.personnel_code,
        age: $("admin-age").value === "" ? target.age : age,
        status: status || target.status,
        hp,
        sanity,
        personality,
        balance,
        portrait_url: portraitUrl
      });
      if (itemName && quantity !== 0) {
        const existing = demoInventory.find((item) => item.user_id === targetId && item.item_name === itemName);
        if (existing) existing.quantity += quantity;
        else demoInventory.push({ id: `d${Date.now()}`, user_id: targetId, item_name: itemName, quantity });
        demoLogs.unshift({
          id: `l${Date.now()}`,
          user_id: targetId,
          created_at: new Date().toISOString(),
          type: "รายการ",
          detail: `ผู้ดูแลเพิ่ม ${itemName} (${quantity >= 0 ? "+" : ""}${quantity})`
        });
      }
      $("admin-item-name").value = "";
      await renderData();
      showNotice("เพิ่มหรือปรับปรุงรายการเรียบร้อยแล้ว", "success");
      return;
    }

    try {
      const { error: updateError } = await client.rpc("admin_update_explorer", {
        target_user: targetId,
        new_display_name: displayName,
        new_nickname: nickname,
        new_personnel_code: personnelCode,
        new_age: $("admin-age").value === "" ? null : age,
        new_status: status,
        new_hp: hp,
        new_sanity: sanity,
        new_personality: personality,
        new_balance: balance,
        new_portrait_url: portraitUrl
      });
      if (updateError) throw updateError;
      if (itemName && quantity !== 0) {
        const { error: itemError } = await client.rpc("admin_add_inventory_item", {
          target_user: targetId,
          item_name: itemName,
          item_quantity: quantity
        });
        if (itemError) throw itemError;
      }
      $("admin-item-name").value = "";
      await renderData();
      showNotice("เพิ่มหรือปรับปรุงรายการเรียบร้อยแล้ว", "success");
    } catch (error) {
      showNotice(error.message || "ไม่มีสิทธิ์แก้ไข");
    }
  });

  $("site-settings-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (profile?.role !== "admin") return;
    const settings = {
      site_title: $("setting-site-title").value.trim(),
      header_label: $("setting-header-label").value.trim(),
      color_bg: $("setting-bg").value,
      color_nav: $("setting-nav").value,
      color_paper: $("setting-paper").value,
      color_accent: $("setting-accent").value
    };
    if (!settings.site_title || !settings.header_label) {
      showNotice("กรุณากรอกชื่อเว็บไซต์และข้อความหัวเว็บ");
      return;
    }

    try {
      if (demoMode) {
        localStorage.setItem("soulchoric-site-settings", JSON.stringify(settings));
        applySiteSettings(settings);
        showNotice("บันทึกในเครื่องนี้แล้ว โหมดตัวอย่างยังไม่ซิงก์ให้ผู้เข้าชมคนอื่น", "success");
        return;
      }

      const { error } = await client.rpc("admin_save_site_settings", {
        p_site_title: settings.site_title,
        p_header_label: settings.header_label,
        p_color_bg: settings.color_bg,
        p_color_nav: settings.color_nav,
        p_color_paper: settings.color_paper,
        p_color_accent: settings.color_accent
      });
      if (error) throw error;
      applySiteSettings(settings);
      showNotice("บันทึกแล้ว ผู้เข้าชมทุกคนจะเห็นการปรับแต่งนี้", "success");
    } catch (error) {
      showNotice(error.message || "บันทึกการปรับแต่งไม่สำเร็จ");
    }
  });

  start().catch((error) => showNotice(error.message || "เชื่อมต่อระบบไม่สำเร็จ"));
})();
