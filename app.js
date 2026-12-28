(() => {
  const handbook = [
    { num: '01', title: 'EXPLORER HANDBOOK', paragraphs: ['เอกสารฉบับนี้เป็นทรัพย์สินของ Soulchoric Project 006 ห้ามเผยแพร่หรือส่งมอบให้บุคคลภายนอกโดยไม่ได้รับอนุญาต', 'นักสำรวจทุกคนต้องปฏิบัติตามระเบียบการลงพื้นที่อย่างเคร่งครัด และตรวจสอบค่าสัญญาณชีพ (HP / Sanity) ของตนเองอยู่เสมอ'] },
    { num: '02', title: 'กฎการลงพื้นที่สำรวจ', paragraphs: ['1. ห้ามถอดอุปกรณ์ระบุตัวตนระหว่างปฏิบัติภารกิจ', '2. หากพบพื้นที่ที่มีแถบ WARNING ห้ามเข้าใกล้โดยไม่ได้รับคำสั่งจากผู้ดูแล', '3. เมื่อได้รับไอเทมสนับสนุน ให้ตรวจสอบรายการในหน้า “กระเป๋า” ทันที'] },
    { num: '03', title: 'การรายงานเหตุผิดปกติ', paragraphs: ['หากพบความผิดปกติของระบบหรือค่าสถานะไม่ตรงกับความเป็นจริง ให้รีบแจ้งผู้ดูแลระบบเพื่อบันทึกและแก้ไขข้อมูลในฐานข้อมูลกลาง'] }
  ];
  const $ = (id) => document.getElementById(id);
  let client;
  let profile;
  let hbOpen = false;
  let hbIndex = 0;
  let authMode = 'login';
  let noticeTimer;

  function showNotice(message, type = 'error') {
    const notice = $('notice');
    notice.textContent = message;
    notice.className = `notice ${type}`;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 7000);
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('th-TH');
  }

  function setLoading(loading) {
    $('auth-submit').disabled = loading;
    $('auth-submit').textContent = loading ? 'กำลังเชื่อมต่อ…' : (authMode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก');
  }

  function setAuthMode(mode) {
    authMode = mode;
    const signup = mode === 'signup';
    $('signup-name-wrap').hidden = !signup;
    $('auth-name').required = signup;
    $('auth-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('auth-submit').textContent = signup ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
    $('auth-mode-toggle').textContent = signup ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครใช้งาน';
  }

  function showApp(show) {
    $('login-screen').hidden = show;
    $('app-screen').hidden = !show;
  }

  async function loadCurrentUser(user) {
    const { data: currentProfile, error } = await client.from('profiles').select('*').eq('id', user.id).single();
    if (error) throw error;
    profile = currentProfile;
    const { error: loginError } = await client.rpc('record_my_login');
    if (loginError) throw loginError;
    profile.last_login = new Date().toISOString();
    $('header-user-info').textContent = `${user.email} | ${profile.role.toUpperCase()}`;
    $('admin-nav').hidden = profile.role !== 'admin';
    await renderData();
    showApp(true);
    switchTab('explorer');
  }

  async function renderData() {
    const isAdmin = profile.role === 'admin';
    const [inventoryResult, logsResult, profilesResult] = await Promise.all([
      client.from('inventory').select('id,user_id,item_name,quantity').order('item_name'),
      client.from('activity_logs').select('id,user_id,created_at,type,detail').order('created_at', { ascending: false }).limit(200),
      isAdmin ? client.from('profiles').select('id,email,display_name,role,status,hp,sanity,last_login').order('created_at') : Promise.resolve({ data: [], error: null })
    ]);
    for (const result of [inventoryResult, logsResult, profilesResult]) {
      if (result.error) throw result.error;
    }
    const inventory = inventoryResult.data || [];
    const logs = logsResult.data || [];
    const users = profilesResult.data || [];
    renderExplorer();
    renderBag(inventory.filter((item) => item.user_id === profile.id));
    renderHistory(logs.filter((log) => log.user_id === profile.id));
    if (isAdmin) renderAdmin(users, inventory);
    renderHandbookTabs();
  }

  function renderExplorer() {
    const name = escapeHtml(profile.display_name || 'นักสำรวจ');
    const id = escapeHtml(profile.email || profile.id);
    const hp = Math.max(0, Math.min(100, Number(profile.hp) || 0));
    const sanity = Math.max(0, Math.min(100, Number(profile.sanity) || 0));
    $('explorer-card-content').innerHTML = `
      <div class="avatar-frame">PHOTO: ${id}<span class="status-stamp">${escapeHtml(profile.status)}</span></div>
      <div><div class="file-kicker">EXPLORER FILE • PROJECT 006</div><h2 class="explorer-name">${name}</h2>
        <div class="info-row"><span class="info-label">รหัสนักสำรวจ</span><span class="mono">${id}</span></div>
        <div class="info-row"><span class="info-label">บทบาท</span><span class="mono">${profile.role === 'admin' ? 'OWNER / ADMIN' : 'EXPLORER'}</span></div>
        <div class="info-row"><span class="info-label">เข้าสู่ระบบล่าสุด</span><span class="mono">${escapeHtml(formatDate(profile.last_login))}</span></div>
        <div class="bar-wrap"><div class="bar-title"><span>HP</span><span>${hp} / 100</span></div><div class="bar-bg"><div class="bar-fill" style="width:${hp}%"></div></div></div>
        <div class="bar-wrap"><div class="bar-title"><span>SANITY</span><span>${sanity} / 100</span></div><div class="bar-bg"><div class="bar-fill sanity" style="width:${sanity}%"></div></div></div>
      </div>`;
  }

  function renderHistory(logs) {
    const tbody = $('history-tbody');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty-state">ยังไม่มีประวัติการเปลี่ยนแปลง</td></tr>';
      return;
    }
    tbody.innerHTML = logs.map((log) => `<tr><td class="mono">${escapeHtml(formatDate(log.created_at))}</td><td class="mono">${escapeHtml(log.type)}</td><td>${escapeHtml(log.detail)}</td></tr>`).join('');
  }

  function renderBag(items) {
    const wrap = $('bag-container');
    if (!items.length) {
      wrap.innerHTML = '<div class="empty-state">กระเป๋าว่างเปล่า</div>';
      return;
    }
    wrap.innerHTML = items.map((item) => `<article class="item-card"><h3>${escapeHtml(item.item_name)}</h3><div class="item-qty">จำนวน: x${Number(item.quantity)}</div></article>`).join('');
  }

  function renderAdmin(users, inventory) {
    const select = $('admin-target-user');
    select.innerHTML = users.map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.email)} — ${escapeHtml(user.display_name || 'นักสำรวจ')}</option>`).join('');
    $('admin-users-tbody').innerHTML = users.map((user) => {
      const items = inventory.filter((item) => item.user_id === user.id).map((item) => `${escapeHtml(item.item_name)} (x${Number(item.quantity)})`).join(', ') || '—';
      return `<tr><td class="mono">${escapeHtml(user.email)}</td><td>${escapeHtml(user.display_name || 'นักสำรวจ')}</td><td class="mono">${escapeHtml(user.role)}</td><td>${escapeHtml(user.status)}</td><td class="mono">${Number(user.hp)} / ${Number(user.sanity)}</td><td>${items}</td><td class="mono">${escapeHtml(formatDate(user.last_login))}</td></tr>`;
    }).join('');
  }

  function switchTab(tabId) {
    if (tabId === 'admin' && profile?.role !== 'admin') return;
    document.querySelectorAll('.section').forEach((section) => section.classList.toggle('active', section.id === tabId));
    document.querySelectorAll('.nav-btn').forEach((button) => button.classList.toggle('active', button.dataset.tab === tabId));
  }

  function toggleHandbook(open) {
    hbOpen = open;
    $('hb-cover-view').hidden = open;
    $('hb-open-view').hidden = !open;
    $('hb-toggle-btn').textContent = open ? 'ปิดเล่ม' : 'เปิดอ่าน';
    if (open) renderHandbookPage();
  }

  function renderHandbookPage() {
    const page = handbook[hbIndex];
    $('hb-page-num').textContent = page.num;
    $('hb-page-title').textContent = page.title;
    $('hb-page-body').replaceChildren(...page.paragraphs.map((text) => {
      const p = document.createElement('p');
      p.className = 'hb-body';
      p.textContent = text;
      return p;
    }));
    $('hb-page-counter').textContent = `${hbIndex + 1} / ${handbook.length}`;
    $('hb-prev-btn').disabled = hbIndex === 0;
    $('hb-next-btn').disabled = hbIndex === handbook.length - 1;
    renderHandbookTabs();
  }

  function renderHandbookTabs() {
    $('hb-tabs-container').innerHTML = handbook.map((page, index) => `<button class="hb-tab ${index === hbIndex ? 'active' : ''}" data-page="${index}" type="button" aria-label="หน้า ${page.num}">${page.num}</button>`).join('');
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
    profile = null;
    showApp(false);
  }

  function messageForError(error) {
    const text = error?.message || 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
    if (/Invalid login credentials/i.test(text)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    if (/Email not confirmed/i.test(text)) return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ';
    return text;
  }

  async function start() {
    const config = window.SOULCHORIC_CONFIG;
    if (!config || !config.supabaseUrl || config.supabaseUrl.includes('YOUR-PROJECT') || !config.supabaseAnonKey || config.supabaseAnonKey.includes('YOUR_SUPABASE')) {
      showNotice('ยังไม่ได้ตั้งค่า Supabase: แก้ supabaseUrl และ supabaseAnonKey ใน config.js ตามคู่มือ README');
      $('auth-submit').disabled = true;
      return;
    }
    if (!window.supabase?.createClient) {
      showNotice('โหลด Supabase client ไม่สำเร็จ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่');
      $('auth-submit').disabled = true;
      return;
    }
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session) await loadCurrentUser(data.session.user);
    } catch (error) {
      showNotice(`เชื่อมต่อระบบไม่สำเร็จ: ${messageForError(error)}`);
    }
  }

  $('auth-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!client) return;
    setLoading(true);
    try {
      const email = $('auth-email').value.trim();
      const password = $('auth-password').value;
      if (authMode === 'signup') {
        const { data, error } = await client.auth.signUp({ email, password, options: { data: { display_name: $('auth-name').value.trim() } } });
        if (error) throw error;
        if (data.session) await loadCurrentUser(data.session.user);
        else showNotice('สมัครสำเร็จแล้ว กรุณายืนยันอีเมลจากกล่องจดหมายก่อนเข้าสู่ระบบ', 'success');
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await loadCurrentUser(data.user);
      }
    } catch (error) {
      showNotice(messageForError(error));
    } finally {
      setLoading(false);
    }
  });

  $('auth-mode-toggle').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'signup' : 'login'));
  $('logout-btn').addEventListener('click', async () => {
    try { await signOut(); } catch (error) { showNotice(`ออกจากระบบไม่สำเร็จ: ${messageForError(error)}`); }
  });
  document.querySelectorAll('.nav-btn').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.tab)));
  $('admin-item-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (profile?.role !== 'admin') return;
    const itemName = $('admin-item-name').value.trim();
    const quantity = Number($('admin-item-qty').value);
    if (!itemName || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999) {
      showNotice('กรุณาระบุชื่อไอเทมและจำนวน 1–9999');
      return;
    }
    try {
      const { error } = await client.rpc('admin_add_inventory_item', { target_user: $('admin-target-user').value, item_name: itemName, item_quantity: quantity });
      if (error) throw error;
      $('admin-item-name').value = '';
      await renderData();
      showNotice('เพิ่มไอเทมเข้ากระเป๋าเรียบร้อยแล้ว', 'success');
    } catch (error) {
      showNotice(`เพิ่มไอเทมไม่สำเร็จ: ${messageForError(error)}`);
    }
  });
  $('hb-toggle-btn').addEventListener('click', () => toggleHandbook(!hbOpen));
  $('hb-close-btn').addEventListener('click', () => toggleHandbook(false));
  $('hb-prev-btn').addEventListener('click', () => { if (hbIndex > 0) { hbIndex--; renderHandbookPage(); } });
  $('hb-next-btn').addEventListener('click', () => { if (hbIndex < handbook.length - 1) { hbIndex++; renderHandbookPage(); } });
  $('hb-tabs-container').addEventListener('click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button) return;
    hbIndex = Number(button.dataset.page);
    renderHandbookPage();
  });
  start();
})();
