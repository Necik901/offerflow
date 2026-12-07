/* ==========================================================
   OfferFlow · 校招投递管理
   纯前端应用：localStorage 持久化 + DeepSeek 辅助
   ========================================================== */

/* ---------------- 常量 ---------------- */
const DB_KEY = 'offerflow.db.v1';

const STAGE_TYPES = ['网申/测评', '笔试', 'AI面试', '一面', '二面', '三面', 'HR面试', '终面', '其他'];
const STATUS_OPTIONS = ['已投递', '简历筛选', '笔试', 'AI面试', '一面', '二面', '三面', 'HR面试', 'Offer', '已结束'];
const RESULTS = ['待进行', '通过', '未通过', '已放弃'];
const INTERVIEW_TYPES = ['AI面试', '一面', '二面', '三面', 'HR面试', '终面'];

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'interview', label: '面试阶段' },
  { key: 'offer', label: 'Offer' },
  { key: 'closed', label: '已结束' },
];

const VIEW_META = {
  overview: { title: '概览', sub: '掌握你的校招进度全局' },
  records: { title: '投递记录', sub: '管理每一次投递与面试进展' },
  compare: { title: '对比分析', sub: '横向比较岗位的薪资、地点与进度' },
  assistant: { title: '智能助手', sub: '基于你的投递数据，给出可执行建议' },
  settings: { title: '设置', sub: '配置 DeepSeek 模型与本地数据' },
};

const ICO = {
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 6.5"/></svg>',
  cross: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  dash: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  ring: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};

/* ---------------- 状态 ---------------- */
const state = {
  records: [],
  settings: { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  view: 'overview',
  q: '',
  filter: 'all',
  city: 'all',
  sort: 'updated',
  drawerId: null,
  compareIds: [],
  compareResult: '',
  chat: [],
};

let parsedDraft = null; // 表单「智能填充」时暂存的解析结果

/* ---------------- 工具函数 ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const pad2 = (n) => String(n).padStart(2, '0');

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseISO(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function fmtDate(iso, withYear = false) {
  const d = parseISO(iso);
  if (!d) return '—';
  const y = d.getFullYear();
  const now = new Date().getFullYear();
  if (withYear || y !== now) return `${y}年${d.getMonth() + 1}月${d.getDate()}日`;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function fmtShort(iso) {
  const d = parseISO(iso);
  if (!d) return '';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function weekday(iso) {
  const d = parseISO(iso);
  if (!d) return '';
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
}

function relTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60e3) return '刚刚';
  if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
  if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
  if (diff < 30 * 86400e3) return Math.floor(diff / 86400e3) + ' 天前';
  return fmtDate(new Date(ts).toISOString().slice(0, 10), true);
}

function cityOf(rec) {
  const loc = (rec.location || '').trim();
  if (!loc) return '未填写';
  return loc.split(/[·\s,，/—-]/).filter(Boolean)[0] || loc;
}

function sortedStages(rec) {
  return (rec.stages || []).slice().sort((a, b) => {
    const ka = (a.date || '9999') + (a.time || '');
    const kb = (b.date || '9999') + (b.time || '');
    return ka.localeCompare(kb);
  });
}

function latestStage(rec) {
  const s = sortedStages(rec);
  return s.length ? s[s.length - 1] : null;
}

function activeStage(rec) {
  return sortedStages(rec).find((s) => s.result === '待进行') || null;
}

function nextStageType(rec) {
  const order = ['网申/测评', '笔试', 'AI面试', '一面', '二面', '三面', 'HR面试'];
  const done = sortedStages(rec).filter((s) => s.result !== '已放弃').map((s) => s.type);
  return order.find((t) => !done.includes(t)) || '一面';
}

const STATUS_COLORS = {
  '已投递': '#c9ced9', '简历筛选': '#9aa6c9', '笔试': '#e0a53c', 'AI面试': '#7d97fb',
  '一面': '#4d6ef5', '二面': '#2b57f0', '三面': '#4b3fd6', 'HR面试': '#7a52c9',
  'Offer': '#0e9f6e', '已结束': '#dfe3ea',
};

function statusColor(s) {
  return STATUS_COLORS[s] || '#c9ced9';
}

function countdown(dateStr) {
  const d = parseISO(dateStr);
  if (!d) return null;
  const days = Math.round((d - parseISO(todayISO())) / 864e5);
  if (days < 0) return { label: '已过 ' + Math.abs(days) + ' 天', cls: 'over' };
  if (days === 0) return { label: '今天', cls: 'today' };
  if (days === 1) return { label: '明天', cls: 'today' };
  if (days <= 3) return { label: '还有 ' + days + ' 天', cls: 'soon' };
  return { label: '还有 ' + days + ' 天', cls: '' };
}

function statusClass(status) {
  if (status === 'Offer') return 'b-green';
  if (status === '已结束') return 'b-gray';
  if (INTERVIEW_TYPES.includes(status)) return 'b-blue';
  if (status === '笔试') return 'b-amber';
  return 'b-gray';
}

function logoClass(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h = (h * 31 + name.charCodeAt(i)) % 5;
  return 'c' + (h + 1);
}

function touch(rec) {
  rec.updatedAt = Date.now();
}

function getRecord(id) {
  return state.records.find((r) => r.id === id) || null;
}

/* ---------------- 存储 ---------------- */
function save() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify({ records: state.records, settings: state.settings }));
  } catch (e) {
    console.warn('保存失败', e);
  }
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      state.records = Array.isArray(d.records) ? d.records : [];
      state.settings = Object.assign(state.settings, d.settings || {});
      state.records.forEach((r) => { if (!Array.isArray(r.stages)) r.stages = []; });
      return;
    }
  } catch (e) { console.warn('读取失败', e); }
  state.records = seedRecords();
  save();
}

/* ---------------- 示例数据 ---------------- */
function seedRecords() {
  const now = Date.now();
  const day = 86400e3;
  const S = (type, mode, date, time, result, note = '') => ({ id: uid(), type, mode, date, time, result, note });
  const R = (o) => Object.assign({
    id: uid(), company: '', position: '', applyDate: '', status: '已投递',
    salary: '', location: '', notes: '', stages: [], aiSummary: '',
    createdAt: now, updatedAt: now,
  }, o);

  return [
    R({
      company: '字节跳动', position: '产品经理（增长方向）', applyDate: '2026-09-08', status: '二面',
      salary: '28K × 15薪', location: '北京 · 海淀',
      notes: 'HR 提到团队做国际化增长，二面偏业务 case。',
      stages: [
        S('网申/测评', '线上', '2026-09-08', '21:00', '通过', '测评 60 分钟，行测 + 性格'),
        S('笔试', '线上', '2026-09-15', '19:00', '通过', '产品 sense 题 2 道 + 数据分析 1 道'),
        S('AI面试', '线上', '2026-09-22', '16:30', '通过', '录播式，6 道题，每题 3 分钟'),
        S('一面', '线下', '2026-10-09', '10:00', '通过', '面试官是 P6，重点问校园项目的数据指标'),
        S('二面', '线上', '2026-12-10', '14:00', '待进行', '准备：国际化增长案例、竞品拆解'),
      ],
      updatedAt: now - 2 * 3600e3,
    }),
    R({
      company: '腾讯', position: '产品策划', applyDate: '2026-09-05', status: '一面',
      salary: '26K × 16薪', location: '深圳 · 南山',
      notes: '事业群 PCG，偏内容生态。',
      stages: [
        S('网申/测评', '线上', '2026-09-05', '', '通过', ''),
        S('笔试', '线上', '2026-09-18', '20:00', '通过', ''),
        S('一面', '线下', '2026-11-20', '15:00', '通过', '群面 + 单面连场，节奏很快'),
        S('二面', '线上', '2026-12-12', '11:00', '待进行', '总监面，准备自我介绍 2 分钟版本'),
      ],
      updatedAt: now - 8 * 3600e3,
    }),
    R({
      company: '阿里巴巴', position: '数据分析师', applyDate: '2026-09-10', status: 'HR面试',
      salary: '24K × 16薪', location: '杭州 · 余杭',
      notes: '已收到口头意向，等待正式 offer 审批。',
      stages: [
        S('网申/测评', '线上', '2026-09-10', '', '通过', ''),
        S('笔试', '线上', '2026-09-20', '10:00', '通过', 'SQL + 业务分析'),
        S('一面', '线上', '2026-10-15', '14:00', '通过', ''),
        S('二面', '线下', '2026-11-06', '09:30', '通过', '交叉面，偏技术深度'),
        S('HR面试', '线上', '2026-12-09', '15:00', '待进行', '主要聊薪资期望与入职时间'),
      ],
      updatedAt: now - 26 * 3600e3,
    }),
    R({
      company: '美团', position: '商业分析', applyDate: '2026-08-28', status: '已结束',
      salary: '23K × 15.5薪', location: '北京 · 朝阳',
      notes: '二面未通过，反馈是行业理解不够深，可作为后续复盘样本。',
      stages: [
        S('网申/测评', '线上', '2026-08-28', '', '通过', ''),
        S('笔试', '线上', '2026-09-06', '19:30', '通过', ''),
        S('一面', '线上', '2026-09-27', '16:00', '通过', ''),
        S('二面', '线下', '2026-10-12', '10:00', '未通过', '被追问本地生活毛利率结构，答得比较表面'),
      ],
      updatedAt: now - 6 * day,
    }),
    R({
      company: '小红书', position: '用户增长运营', applyDate: '2026-09-02', status: 'Offer',
      salary: '22K × 15薪 + 期权', location: '上海 · 徐汇',
      notes: '已接口头 offer，签约截止 12 月 20 日，需在此之前答复。',
      stages: [
        S('网申/测评', '线上', '2026-09-02', '', '通过', ''),
        S('笔试', '线上', '2026-09-12', '20:00', '通过', ''),
        S('一面', '线上', '2026-10-18', '11:00', '通过', ''),
        S('二面', '线下', '2026-11-02', '14:30', '通过', ''),
        S('HR面试', '线上', '2026-11-19', '17:00', '通过', '沟通薪资与期权细节'),
      ],
      updatedAt: now - 3 * day,
    }),
    R({
      company: '华为', position: '解决方案工程师', applyDate: '2026-11-25', status: '笔试',
      salary: '20K × 14薪', location: '南京 · 雨花台',
      notes: '校招官网投递，流程较慢。',
      stages: [
        S('网申/测评', '线上', '2026-11-25', '', '通过', ''),
        S('笔试', '线上', '2026-12-15', '19:00', '待进行', '准备：网络基础 + 行测'),
      ],
      updatedAt: now - 4 * day,
    }),
    R({
      company: '商汤科技', position: '算法工程师（CV）', applyDate: '2026-11-18', status: 'AI面试',
      salary: '30K × 15薪', location: '上海 · 浦东',
      notes: '师兄内推，简历已进入算法组评估。',
      stages: [
        S('网申/测评', '线上', '2026-11-18', '', '通过', ''),
        S('AI面试', '线上', '2026-12-11', '10:30', '待进行', '准备：项目细节 + 手撕代码思路'),
      ],
      updatedAt: now - 5 * day,
    }),
    R({
      company: '网易', position: '游戏策划', applyDate: '2026-12-01', status: '已投递',
      salary: '21K × 14薪', location: '广州 · 天河',
      notes: '官网投递，等待笔试通知。',
      stages: [],
      updatedAt: now - 5 * day,
    }),
  ];
}

/* ==========================================================
   渲染
   ========================================================== */
function render() {
  $$('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
  const meta = VIEW_META[state.view] || VIEW_META.overview;
  $('#pageTitle').textContent = meta.title;
  $('#pageSub').textContent = meta.sub;
  $('#navCount').textContent = state.records.length;
  $$('.tab-count').forEach((el) => {
    el.textContent = state.records.length;
    el.classList.toggle('zero', state.records.length === 0);
  });
  document.body.dataset.page = state.view;

  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + state.view));
  const host = $('#view-' + state.view);
  if (!host) return;
  if (state.view === 'overview') renderOverview(host);
  else if (state.view === 'records') renderRecords(host);
  else if (state.view === 'compare') renderCompare(host);
  else if (state.view === 'assistant') renderAssistant(host);
  else if (state.view === 'settings') renderSettings(host);
  updateAiPill();
}

function renderView() {
  render();
}

function setView(v) {
  state.view = v;
  render();
  $('.content').scrollTop = 0;
}

function updateAiPill() {
  const on = !!(state.settings.apiKey || '').trim();
  const pill = $('#aiPill');
  if (!pill) return;
  pill.classList.toggle('on', on);
  $('#aiPillText').textContent = on ? 'DeepSeek ' + (state.settings.model || 'deepseek-chat') : 'AI 未配置';
}

/* ---------------- 概览 ---------------- */
function stats() {
  const rs = state.records;
  const total = rs.length;
  const active = rs.filter((r) => !['Offer', '已结束'].includes(r.status)).length;
  const offers = rs.filter((r) => r.status === 'Offer').length;
  const interviews = rs.reduce(
    (n, r) => n + r.stages.filter((s) => INTERVIEW_TYPES.includes(s.type) && s.result !== '已放弃').length, 0);
  return { total, active, offers, interviews };
}

function upcomingStages() {
  const t = todayISO();
  const list = [];
  state.records.forEach((r) => (r.stages || []).forEach((s) => {
    if (s.result === '待进行' && s.date && s.date >= t) list.push({ rec: r, stage: s });
  }));
  list.sort((a, b) => ((a.stage.date || '') + (a.stage.time || '')).localeCompare((b.stage.date || '') + (b.stage.time || '')));
  return list;
}

function renderOverview(host) {
  const s = stats();
  const rs = state.records;
  const agenda = upcomingStages().slice(0, 5);

  const counts = STATUS_OPTIONS.map((st) => ({ st, n: rs.filter((r) => r.status === st).length })).filter((x) => x.n > 0);

  const interviewed = rs.filter((r) => (r.stages || []).some((x) => INTERVIEW_TYPES.includes(x.type) && x.result !== '已放弃')).length;
  const interviewRate = rs.length ? Math.round((interviewed / rs.length) * 100) : 0;
  const offerRate = rs.length ? Math.round((s.offers / rs.length) * 100) : 0;
  const avgNodes = rs.length ? (rs.reduce((n, r) => n + (r.stages || []).length, 0) / rs.length).toFixed(1) : '0';

  const feed = rs.slice().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);

  if (!rs.length) {
    host.innerHTML = emptyState('还没有投递记录', '添加第一条投递，开始管理你的校招进度。', true);
    return;
  }

  host.innerHTML = `
    <div class="stat-grid">
      ${statCard('累计投递', s.total, '覆盖 ' + new Set(rs.map((r) => r.company)).size + ' 家企业', '条', '')}
      ${statCard('进行中', s.active, '仍在推进的流程', '条', 's-amber')}
      ${statCard('面试场次', s.interviews, '含线上与线下', '场', 's-gray')}
      ${statCard('Offer', s.offers, s.offers ? '已进入谈薪/签约阶段' : '继续保持节奏', '个', 's-green')}
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h3>招聘流程分布</h3>
          <span class="sub">按当前进度统计</span>
        </div>
        <div class="dist-bar">
          ${counts.map((c) => `<i style="flex:${c.n};background:${statusColor(c.st)}" title="${esc(c.st)} ${c.n} 条"></i>`).join('')}
        </div>
        <div class="dist-legend">
          ${counts.map((c) => `<div><span class="sw" style="background:${statusColor(c.st)}"></span>${esc(c.st)}<b>${c.n}</b></div>`).join('')}
        </div>
        <div class="funnel-foot">
          <div><span>简历→面试</span><b>${interviewRate}%</b></div>
          <div><span>Offer 转化</span><b>${offerRate}%</b></div>
          <div><span>户均流程节点</span><b>${avgNodes}</b></div>
        </div>
        ${agenda.length ? (() => {
          const it = agenda[0];
          const days = Math.round((parseISO(it.stage.date) - parseISO(todayISO())) / 864e5);
          return `<div class="panel-tip" data-open="${it.rec.id}">
            <span class="tip-label">最紧节点</span>
            <b>${esc(it.rec.company)} · ${esc(it.stage.type)}</b>
            <span>${fmtDate(it.stage.date, true)} ${esc(it.stage.time || '')} ${esc(it.stage.mode || '')} · ${days <= 0 ? '今天' : days + ' 天后'}</span>
          </div>`;
        })() : ''}
      </section>

      <section class="panel">
        <div class="panel-head">
          <h3>近期安排</h3>
          <span class="sub">${agenda.length ? '待进行的面试与笔试' : '暂无待办'}</span>
        </div>
        ${agenda.length ? `<div class="agenda">${agenda.map((it) => `
          <div class="agenda-item" data-open="${it.rec.id}">
            <div class="agenda-date"><b>${fmtShort(it.stage.date)}</b><span>${weekday(it.stage.date)}</span></div>
            <div class="agenda-main">
              <b>${esc(it.rec.company)} · ${esc(it.stage.type)}</b>
              <span>${esc(it.rec.position)} · ${esc(it.stage.mode || '线上')}${it.stage.time ? ' · ' + esc(it.stage.time) : ''}</span>
            </div>
            <span class="badge b-blue"><span class="dot"></span>待进行</span>
          </div>`).join('')}</div>`
      : `<div class="stage-empty">没有待进行的安排<br><span style="font-size:11.5px">在投递详情里添加阶段即可自动出现在这里</span></div>`}
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h3>最近动态</h3>
        <button class="btn ghost sm" data-act="go-records">查看全部</button>
      </div>
      <div class="feed">
        ${feed.map((r) => {
          const st = latestStage(r);
          return `<div class="feed-item" data-open="${r.id}">
            <div class="logo sm ${logoClass(r.company)}">${esc((r.company || '?').slice(0, 1))}</div>
            <div class="feed-body">
              <div class="feed-line">
                <b>${esc(r.company)}</b>
                <span class="badge ${statusClass(r.status)}">${esc(r.status)}</span>
                <span class="t">${relTime(r.updatedAt)}</span>
              </div>
              <p>${st ? esc(st.type + ' · ' + (st.mode || '线上') + ' · ' + st.result + (st.date ? ' · ' + fmtDate(st.date) : '')) : '尚未记录流程节点'}</p>
            </div>
          </div>`;
        }).join('')}
      </div>
    </section>`;
}

function statCard(label, value, hint, unit, cls) {
  return `<div class="stat ${cls || ''}">
    <div class="stat-label">${label}</div>
    <div class="stat-value">${value}<small>${unit || '条'}</small></div>
    <div class="stat-hint">${esc(hint)}</div>
  </div>`;
}

function emptyState(title, desc, withSeed) {
  return `<div class="empty">
    <div class="ico">${ICO.plus}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(desc)}</p>
    <div class="row" style="justify-content:center">
      <button class="btn primary" data-act="new">新增投递</button>
      ${withSeed ? '<button class="btn" data-act="seed">载入示例数据</button>' : ''}
    </div>
  </div>`;
}

/* ---------------- 投递记录 ---------------- */
function haystack(r) {
  return [r.company, r.position, r.location, r.salary, r.notes]
    .concat((r.stages || []).map((s) => s.type + ' ' + (s.note || '')))
    .join(' ').toLowerCase();
}

function passFilter(r, key) {
  if (key === 'active') return !['Offer', '已结束'].includes(r.status);
  if (key === 'interview') return INTERVIEW_TYPES.includes(r.status);
  if (key === 'offer') return r.status === 'Offer';
  if (key === 'closed') return ['Offer', '已结束'].includes(r.status);
  return true;
}

function countFilter(key) {
  const q = state.q.trim().toLowerCase();
  return state.records.filter((r) => passFilter(r, key)
    && (state.city === 'all' || cityOf(r) === state.city)
    && (!q || haystack(r).includes(q))).length;
}

function filteredRecords() {
  const q = state.q.trim().toLowerCase();
  let list = state.records.filter((r) => {
    if (!passFilter(r, state.filter)) return false;
    if (state.city !== 'all' && cityOf(r) !== state.city) return false;
    if (q && !haystack(r).includes(q)) return false;
    return true;
  });
  if (state.sort === 'updated') list.sort((a, b) => b.updatedAt - a.updatedAt);
  else if (state.sort === 'applied') list.sort((a, b) => (b.applyDate || '').localeCompare(a.applyDate || ''));
  else if (state.sort === 'company') list.sort((a, b) => a.company.localeCompare(b.company, 'zh-CN'));
  return list;
}

function renderRecords(host) {
  const list = filteredRecords();
  const cities = Array.from(new Set(state.records.map(cityOf))).sort();

  host.innerHTML = `
    <div class="toolbar">
      <div class="chips">
        ${FILTERS.map((f) => `<button class="fchip ${state.filter === f.key ? 'on' : ''}" data-filter="${f.key}">${f.label}<span class="fc">${countFilter(f.key)}</span></button>`).join('')}
      </div>
      <div class="row">
        <select class="select" id="citySelect">
          <option value="all"${state.city === 'all' ? ' selected' : ''}>全部城市</option>
          ${cities.map((c) => `<option value="${esc(c)}"${state.city === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <select class="select" id="sortSelect">
          <option value="updated"${state.sort === 'updated' ? ' selected' : ''}>最近更新</option>
          <option value="applied"${state.sort === 'applied' ? ' selected' : ''}>投递时间</option>
          <option value="company"${state.sort === 'company' ? ' selected' : ''}>企业名称</option>
        </select>
        <span class="muted" style="font-size:12px">共 ${list.length} 条</span>
      </div>
    </div>
    ${list.length ? `<div class="rec-list">${list.map(recCard).join('')}</div>`
      : `<div class="empty">
          <div class="ico">${ICO.ring}</div>
          <h3>没有符合条件的记录</h3>
          <p>换个筛选条件，或新增一条投递记录。</p>
          <div class="row" style="justify-content:center">
            <button class="btn" data-act="reset-filter">重置筛选</button>
            <button class="btn primary" data-act="new">新增投递</button>
          </div>
        </div>`}
  `;

  const citySel = $('#citySelect');
  if (citySel) citySel.addEventListener('change', (e) => { state.city = e.target.value; render(); });
  const sortSel = $('#sortSelect');
  if (sortSel) sortSel.addEventListener('change', (e) => { state.sort = e.target.value; render(); });
}

function recCard(rec) {
  const sts = sortedStages(rec);
  const cur = activeStage(rec);
  const next = cur;
  const latest = latestStage(rec);
  const metaBits = [rec.position, cityOf(rec) !== '未填写' ? rec.location : ''].filter(Boolean);

  return `<article class="rec" data-open="${rec.id}">
    <div class="rec-top">
      <div class="logo ${logoClass(rec.company)}">${esc((rec.company || '?').slice(0, 1))}</div>
      <div class="rec-main">
        <div class="rec-title">
          <h3>${esc(rec.company || '未命名企业')}</h3>
          <span class="badge ${statusClass(rec.status)}"><span class="dot"></span>${esc(rec.status)}</span>
        </div>
        <div class="rec-meta">
          ${metaBits.length ? metaBits.map(esc).join('<span class="sep">·</span>') : '<span>未填写岗位信息</span>'}
          ${rec.salary ? `<span class="sep">·</span><span class="salary">${esc(rec.salary)}</span>` : ''}
        </div>
      </div>
      <div class="rec-actions">
        <button class="btn tint sm" data-act="quick-stage" data-id="${rec.id}">＋ 进展</button>
        <button class="btn ghost sm" data-act="edit" data-id="${rec.id}">编辑</button>
        <button class="icon-btn" data-act="del" data-id="${rec.id}" title="删除">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 12h10l1-12"/></svg>
        </button>
      </div>
    </div>

    <div class="track">${sts.length ? sts.map((st) => stageChip(st, cur)).join('') : '<span class="chip" style="border-style:dashed">尚未记录流程节点</span>'}</div>

    <div class="rec-foot">
      <span>投递 ${rec.applyDate ? fmtDate(rec.applyDate, true) : '—'}</span>
      ${latest ? `<span class="latest">最近：<b>${esc(latest.type)}</b> ${latest.date ? fmtShort(latest.date) : ''} ${esc(latest.mode || '')} · ${esc(latest.result)}</span>` : ''}
      ${next && next.date ? (() => { const c = countdown(next.date); return c ? `<span class="cd ${c.cls}" title="下一节点：${esc(next.type)}">${c.label}</span>` : ''; })() : ''}
      <span style="margin-left:auto">更新于 ${relTime(rec.updatedAt)}</span>
    </div>
  </article>`;
}

function stageChip(st, cur) {
  let cls = '';
  let icon = ICO.ring;
  if (st.result === '通过') { cls = 'done'; icon = ICO.check; }
  else if (st.result === '未通过') { cls = 'fail'; icon = ICO.cross; }
  else if (st.result === '已放弃') { cls = 'skip'; icon = ICO.dash; }
  else if (cur && cur.id === st.id) { cls = 'current'; }
  return `<span class="chip ${cls}" title="${esc(st.type)} · ${esc(st.mode || '线上')} · ${esc(st.date ? fmtDate(st.date, true) : '未定时间')} · ${esc(st.result)}">
    ${icon}${esc(st.type)}<span class="mode">${esc(st.mode || '线上')}</span>
  </span>`;
}

/* ---------------- 对比分析 ---------------- */
function compareRecords() {
  return state.compareIds.map(getRecord).filter(Boolean);
}

function renderCompare(host) {
  const picked = compareRecords();

  host.innerHTML = `
    <div class="compare-layout">
      <section class="panel">
        <div class="panel-head">
          <h3>选择投递</h3>
          <span class="sub">已选 ${picked.length}/4</span>
        </div>
        ${state.records.length ? `<div class="pick-list">
          ${state.records.map((r) => `
            <div class="pick ${state.compareIds.includes(r.id) ? 'on' : ''}" data-act="toggle-pick" data-id="${r.id}">
              <span class="box">${state.compareIds.includes(r.id) ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 6.5"/></svg>' : ''}</span>
              <span class="pick-info">
                <b>${esc(r.company)}</b>
                <span>${esc(r.position)} · ${esc(r.salary || '薪资未填')}</span>
              </span>
              <span class="badge ${statusClass(r.status)}">${esc(r.status)}</span>
            </div>`).join('')}
        </div>` : '<div class="stage-empty">暂无记录</div>'}
      </section>

      <div>
        ${picked.length >= 2 ? compareTable(picked) : `
          <section class="panel" style="text-align:center;padding:56px 24px">
            <div class="empty" style="border:0;padding:0;background:none">
              <div class="ico">${ICO.plus}</div>
              <h3>选择 2–4 条投递进行对比</h3>
              <p>横向比较薪资、地点、流程进展，并让 AI 生成一份决策摘要。</p>
            </div>
          </section>`}
      </div>
    </div>`;
}

function compareTable(picked) {
  const rows = [
    ['岗位', (r) => esc(r.position || '—')],
    ['工作地点', (r) => esc(r.location || '—')],
    ['薪资待遇', (r) => `<span class="hl">${esc(r.salary || '未填写')}</span>`],
    ['当前进度', (r) => `<span class="badge ${statusClass(r.status)}"><span class="dot"></span>${esc(r.status)}</span>`],
    ['流程记录', (r) => {
      const sts = (r.stages || []);
      const passed = sts.filter((s) => s.result === '通过').length;
      return `${sts.length} 个节点 · 通过 ${passed}`;
    }],
    ['最近安排', (r) => {
      const n = activeStage(r);
      return n ? `${esc(n.type)} · ${esc(n.mode || '')} · ${esc(n.date ? fmtDate(n.date) : '待定')}${n.time ? ' ' + esc(n.time) : ''}` : '—';
    }],
    ['投递时间', (r) => esc(r.applyDate ? fmtDate(r.applyDate, true) : '—')],
    ['备注', (r) => `<span class="muted">${esc(r.notes || '—')}</span>`],
  ];

  return `<section class="panel">
    <div class="panel-head">
      <h3>岗位横向对比</h3>
      <button class="btn sm" data-act="clear-pick">清空选择</button>
    </div>
    <div class="table-scroll">
      <table class="cmp-table">
        <thead>
          <tr>
            <th style="min-width:84px">维度</th>
            ${picked.map((r) => `<th>${esc(r.company)}<small>${esc(r.position)}</small></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map(([label, fn]) => `<tr><th>${label}</th>${picked.map((r) => `<td>${fn(r)}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>

  <section class="panel" style="margin-top:16px">
    <div class="panel-head">
      <h3>AI 对比摘要</h3>
      <button class="btn sm primary" data-act="compare-ai">${state.compareResult ? '重新生成' : '生成摘要'}</button>
    </div>
    <div class="ai-out" id="cmpOut">${state.compareResult ? mdToHtml(state.compareResult) : '<p class="muted">点击右侧按钮，让 DeepSeek 基于以上数据对比薪资、地点与流程差异，并给出建议。</p>'}</div>
  </section>`;
}

/* ---------------- 智能助手 ---------------- */
const SUGGESTIONS = [
  '对比我目前所有 Offer 的薪资与地点',
  '我的面试节奏是否需要调整？',
  '哪些投递应该优先跟进？',
  '帮我准备下一场技术面试',
];

function renderAssistant(host) {
  const on = !!state.settings.apiKey;
  host.innerHTML = `
    <section class="panel chat-panel">
      <div class="chat-head">
        <div class="chat-title">
          <div class="spark">✦</div>
          <div>
            <h3>DeepSeek 助手</h3>
            <p>${on ? '已连接 · ' + esc(state.settings.model) : '尚未配置 API Key'}</p>
          </div>
        </div>
        <div class="row" style="gap:6px">
          ${state.chat.length ? '<button class="btn ghost sm" data-act="clear-chat">清空对话</button>' : ''}
          <button class="btn sm" data-act="go-settings">${on ? '模型设置' : '去配置'}</button>
        </div>
      </div>
      <div class="chat-body" id="chatBody"></div>
      <div class="chat-foot">
        ${state.chat.length ? `<div class="chat-sugs">
          ${SUGGESTIONS.map((s) => `<button class="sug" data-act="sug" data-text="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>` : ''}
        <div class="chat-input">
          <textarea id="chatInput" rows="1" placeholder="${window.innerWidth <= 768 ? '提问，例如该优先推进哪家？' : '基于你的投递数据提问，例如：我该优先推进哪一家？'}"></textarea>
          <button class="btn primary" data-act="chat-send">发送</button>
        </div>
      </div>
    </section>`;
  renderChat();
}

function renderChat() {
  const body = $('#chatBody');
  if (!body) return;
  if (!state.chat.length) {
    const s = stats();
    body.innerHTML = `<div class="chat-welcome">
      <div class="welcome-ico">✦</div>
      <div class="big">你的校招数据已经就绪</div>
      <p>已读取 ${state.records.length} 条投递记录 · ${s.interviews} 场面试 · ${s.offers} 个 Offer。<br>可以让我对比 Offer、评估进度节奏，或为下一轮面试做准备。</p>
      <div class="welcome-sugs">
        ${SUGGESTIONS.map((x) => `<button class="sug" data-act="sug" data-text="${esc(x)}">${esc(x)}</button>`).join('')}
      </div>
    </div>`;
    return;
  }
  body.innerHTML = state.chat.map((m) => `
    <div class="msg ${m.role === 'user' ? 'user' : 'ai'}">
      <div class="ava">${m.role === 'user' ? '我' : 'AI'}</div>
      <div class="bubble">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : mdToHtml(m.content || '')}${m.role === 'ai' && !m.content ? '<span class="ai-loading"><i class="spin"></i>思考中</span>' : ''}</div>
    </div>`).join('');
  body.scrollTop = body.scrollHeight;
}

function updateLastAi(text) {
  const body = $('#chatBody');
  if (!body) return;
  const nodes = body.querySelectorAll('.msg.ai .bubble');
  const last = nodes[nodes.length - 1];
  if (last) last.innerHTML = mdToHtml(text) + '<span class="cursor"></span>';
  body.scrollTop = body.scrollHeight;
}

/* ---------------- 设置 ---------------- */
function renderSettings(host) {
  const s = state.settings;
  host.innerHTML = `
    <div class="settings-grid">
      <section class="panel">
        <div class="panel-head">
          <h3>DeepSeek 模型</h3>
          <span class="badge ${s.apiKey ? 'b-green' : 'b-gray'}"><span class="dot"></span>${s.apiKey ? '已配置' : '未配置'}</span>
        </div>
        <div class="form-grid">
          <label class="field full">
            <span>API Key<em>*</em></span>
            <div class="input-wrap">
              <input id="setKey" type="password" placeholder="sk-..." value="${esc(s.apiKey)}" autocomplete="off" spellcheck="false" />
              <button class="eye" type="button" data-act="toggle-key" title="显示/隐藏">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>
              </button>
            </div>
            <span class="hint">在 platform.deepseek.com 创建；仅保存在本机浏览器，不会上传到任何服务器。</span>
          </label>
          <label class="field">
            <span>接口地址</span>
            <input id="setBase" type="text" value="${esc(s.baseUrl)}" placeholder="https://api.deepseek.com" />
            <span class="hint">如遇跨域限制，可填写自建代理地址。</span>
          </label>
          <label class="field">
            <span>模型</span>
            <select id="setModel">
              <option value="deepseek-chat"${s.model === 'deepseek-chat' ? ' selected' : ''}>deepseek-chat（推荐）</option>
              <option value="deepseek-reasoner"${s.model === 'deepseek-reasoner' ? ' selected' : ''}>deepseek-reasoner（深度推理）</option>
            </select>
            <span class="hint">对话与解析走同一个模型。</span>
          </label>
        </div>
        <div class="row" style="margin-top:16px">
          <button class="btn primary" data-act="test-ai">测试连接</button>
          <span id="testResult"></span>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h3>本地数据</h3><span class="sub">共 ${state.records.length} 条投递记录</span></div>
        <p class="muted" style="font-size:12.5px;margin-bottom:14px">所有数据保存在浏览器的 localStorage 中。换设备前建议导出备份。</p>
        <div class="data-row">
          <button class="btn" data-act="export">导出 JSON</button>
          <button class="btn" data-act="export-csv">导出 CSV</button>
          <button class="btn" data-act="import">导入备份</button>
          <button class="btn" data-act="seed">载入示例数据</button>
          <button class="btn" data-act="clear">清空全部</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h3>使用小贴士</h3></div>
        <div class="ai-out" style="margin-top:0">
          <ul>
            <li>在「新增投递」中粘贴 JD 原文，可让 AI 自动提取企业、岗位、薪资、地点与流程节点。</li>
            <li>投递详情里每个阶段都能标记<strong>线上/线下</strong>、时间与结果，卡片会实时刷新进度。</li>
            <li>「对比分析」最多同时比较 4 条投递，适合在多个 Offer 之间做取舍。</li>
            <li>概览页的「近期安排」会自动汇总所有待进行的笔试与面试。</li>
          </ul>
        </div>
      </section>
    </div>`;

  const bind = (id, key) => {
    const el = $('#' + id);
    if (!el) return;
    el.addEventListener('input', () => {
      state.settings[key] = el.value.trim();
      save();
      updateAiPill();
    });
    el.addEventListener('change', () => {
      state.settings[key] = el.value.trim();
      save();
      updateAiPill();
      if (key === 'model') renderSettings(host);
    });
  };
  bind('setKey', 'apiKey');
  bind('setBase', 'baseUrl');
  bind('setModel', 'model');
}

/* ==========================================================
   抽屉（投递详情）
   ========================================================== */
function openDrawer(id) {
  const rec = getRecord(id);
  if (!rec) return;
  state.drawerId = id;
  $('#drawer').classList.add('open');
  $('#drawer').setAttribute('aria-hidden', 'false');
  $('#scrim').classList.add('open');
  renderDrawer();
}

function closeDrawer() {
  state.drawerId = null;
  $('#drawer').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true');
  if (!$('#modalWrap').classList.contains('open')) $('#scrim').classList.remove('open');
}

function renderDrawer(keepScroll) {
  const rec = getRecord(state.drawerId);
  if (!rec) return;
  const body = $('.drawer-body');
  const scroll = keepScroll && body ? body.scrollTop : 0;
  const sts = sortedStages(rec);
  const cur = activeStage(rec);

  $('#drawerInner').innerHTML = `
    <div class="drawer-head">
      <div class="logo ${logoClass(rec.company)}">${esc((rec.company || '?').slice(0, 1))}</div>
      <div class="drawer-title">
        <div class="drawer-h">
          <h2>${esc(rec.company || '未命名企业')}</h2>
          <span class="badge ${statusClass(rec.status)}"><span class="dot"></span>${esc(rec.status)}</span>
        </div>
        <p>${esc(rec.position || '未填写岗位')}${rec.location ? ' · ' + esc(rec.location) : ''}</p>
      </div>
      <button class="icon-btn" data-act="close-drawer" title="关闭">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="drawer-body">
      <div class="section">
        <div class="section-head">
          <h4>基本信息</h4>
          <button class="btn ghost sm" data-act="edit" data-id="${rec.id}">编辑</button>
        </div>
        <dl class="kv">
          <dt>当前进度</dt><dd><select class="status-select ${statusClass(rec.status).replace('b-', 'c-')}" id="drawerStatus">${STATUS_OPTIONS.map((s) => `<option${s === rec.status ? ' selected' : ''}>${s}</option>`).join('')}</select></dd>
          <dt>投递时间</dt><dd>${rec.applyDate ? fmtDate(rec.applyDate, true) : '—'}</dd>
          <dt>薪资待遇</dt><dd>${rec.salary ? '<span style="color:#b45309;font-weight:600">' + esc(rec.salary) + '</span>' : '—'}</dd>
          <dt>工作地点</dt><dd>${esc(rec.location || '—')}</dd>
          <dt>备注</dt><dd class="notes">${esc(rec.notes || '—')}</dd>
        </dl>
      </div>

      <div class="section">
        <div class="section-head">
          <h4>招聘流程 · ${sts.length} 个节点</h4>
          <button class="btn sm" data-act="add-stage">＋ 添加阶段</button>
        </div>
        ${sts.length
          ? `<div class="stages">${sts.map((st, i) => stageRowHtml(st, i)).join('')}</div>`
          : `<div class="stage-empty">还没有流程记录，点击「添加阶段」记录笔试、面试等节点。</div>`}
      </div>

      <div class="section">
        <div class="section-head">
          <h4>AI 辅助</h4>
          <span class="muted" style="font-size:11.5px">DeepSeek</span>
        </div>
        <div class="ai-box">
          <textarea id="jdText" placeholder="粘贴招聘信息 / JD 原文，AI 可提取薪资、地点、流程要求与考察重点…"></textarea>
          <div class="ai-actions">
            <button class="btn sm" data-act="drawer-parse">解析招聘信息</button>
            <button class="btn sm" data-act="drawer-prep">生成面试准备摘要</button>
          </div>
        </div>
        <div class="ai-out" id="drawerAi">${rec.aiSummary ? mdToHtml(rec.aiSummary) : '<p class="ai-hint">粘贴 JD 后点击上方按钮：AI 会提取薪资、地点、流程与考察重点；也可以基于当前进度生成面试准备摘要。</p>'}</div>
      </div>
    </div>`;

  const ds = $('#drawerStatus');
  if (ds) {
    ds.addEventListener('change', () => {
      rec.status = ds.value;
      touch(rec);
      save();
      render();
      renderDrawer(true);
    });
  }

  if (scroll) {
    const nb = $('.drawer-body');
    if (nb) nb.scrollTop = scroll;
  }
}

function stageRowHtml(st, i) {
  const cls = st.result === '通过' ? 'pass' : st.result === '未通过' ? 'fail' : '';
  return `<div class="stage-row ${cls}" data-stage="${st.id}">
    <div class="stage-idx">${pad2(i + 1)}</div>
    <div class="stage-main">
      <div class="stage-line">
        <select class="mini" data-field="type">${STAGE_TYPES.map((t) => `<option${t === st.type ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <button class="mode-pill ${st.mode === '线下' ? 'offline' : 'online'}" data-act="toggle-mode"><span class="md"></span>${esc(st.mode || '线上')}</button>
        <select class="mini res" data-field="result">${RESULTS.map((r) => `<option${r === st.result ? ' selected' : ''}>${r}</option>`).join('')}</select>
        <button class="icon-btn del" data-act="del-stage" title="删除该阶段">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 7h14M9 7V5h6v2M7 7l.8 12h8.4L17 7"/></svg>
        </button>
      </div>
      <div class="stage-line sub">
        <input class="mini" type="date" data-field="date" value="${esc(st.date || '')}" />
        <input class="mini" type="time" data-field="time" value="${esc(st.time || '')}" />
      </div>
      <input class="stage-note" data-field="note" placeholder="阶段备注：面试官问题、待办、感受…" value="${esc(st.note || '')}" />
    </div>
  </div>`;
}

/* ==========================================================
   弹窗
   ========================================================== */
function openModal(html, width) {
  const m = $('#modal');
  m.style.maxWidth = width || '640px';
  m.innerHTML = html;
  $('#modalWrap').classList.add('open');
  $('#scrim').classList.add('open');
}

function closeModal() {
  $('#modalWrap').classList.remove('open');
  if (!$('#drawer').classList.contains('open')) $('#scrim').classList.remove('open');
}

function confirmDialog(title, desc, okText = '确定', danger = true) {
  return new Promise((resolve) => {
    openModal(`
      <div class="modal-head"><h3>${esc(title)}</h3>
        <button type="button" class="icon-btn" data-act="close-modal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="modal-body"><p class="muted">${esc(desc)}</p></div>
      <div class="modal-foot">
        <button type="button" class="btn" data-confirm="0">取消</button>
        <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-confirm="1">${esc(okText)}</button>
      </div>`, '440px');
    $('#modal').onclick = (e) => {
      const b = e.target.closest('[data-confirm]');
      if (!b) return;
      closeModal();
      resolve(b.dataset.confirm === '1');
    };
  });
}

function openRecordForm(id) {
  const rec = id ? getRecord(id) : null;
  parsedDraft = null;
  const v = rec || {
    company: '', position: '', applyDate: todayISO(), status: '已投递',
    salary: '', location: '', notes: '',
  };
  const hasKey = !!state.settings.apiKey;

  openModal(`
    <form id="recForm" autocomplete="off">
      <div class="modal-head">
        <h3>${rec ? '编辑投递' : '新增投递'}</h3>
        <button type="button" class="icon-btn" data-act="close-modal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="modal-body">
        <div class="fgrid">
          <label class="field"><span>企业名称<em>*</em></span><input name="company" required value="${esc(v.company)}" placeholder="如 字节跳动" /></label>
          <label class="field"><span>岗位名称<em>*</em></span><input name="position" required value="${esc(v.position)}" placeholder="如 产品经理" /></label>
          <label class="field"><span>投递时间</span><input name="applyDate" type="date" value="${esc(v.applyDate || '')}" /></label>
          <label class="field"><span>当前进度</span>
            <select name="status">${STATUS_OPTIONS.map((s) => `<option${s === v.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
          </label>
          <label class="field"><span>薪资待遇</span><input name="salary" value="${esc(v.salary)}" placeholder="如 25K × 15薪" /></label>
          <label class="field"><span>工作地点</span><input name="location" value="${esc(v.location)}" placeholder="如 北京 · 海淀" /></label>
          <label class="field full"><span>备注</span><textarea name="notes" rows="3" placeholder="内推人、团队信息、待办事项…">${esc(v.notes)}</textarea></label>
        </div>

        ${rec ? '' : `
        <details class="parse-panel">
          <summary>智能填充：粘贴招聘信息，自动提取字段（${hasKey ? 'DeepSeek 已就绪' : '需先配置 API Key'}）</summary>
          <textarea id="jdPaste" rows="4" placeholder="把招聘公告 / JD 原文粘贴到这里…"></textarea>
          <button type="button" class="btn sm" data-act="parse-form">解析并填入</button>
        </details>`}
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-act="close-modal">取消</button>
        <button type="submit" class="btn primary">保存</button>
      </div>
    </form>`);

  $('#recForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const data = {
      company: f.elements.company.value.trim(),
      position: f.elements.position.value.trim(),
      applyDate: f.elements.applyDate.value,
      status: f.elements.status.value,
      salary: f.elements.salary.value.trim(),
      location: f.elements.location.value.trim(),
      notes: f.elements.notes.value.trim(),
    };
    if (!data.company || !data.position) return toast('请填写企业名称与岗位', 'err');

    if (rec) {
      Object.assign(rec, data);
      touch(rec);
      save();
      render();
      renderDrawer(true);
      closeModal();
      toast('已保存修改', 'ok');
    } else {
      const nr = Object.assign({
        id: uid(), stages: parsedDraft && parsedDraft.stages ? parsedDraft.stages : [],
        aiSummary: '', createdAt: Date.now(), updatedAt: Date.now(),
      }, data);
      state.records.unshift(nr);
      save();
      render();
      closeModal();
      toast('已新增投递', 'ok');
      openDrawer(nr.id);
    }
  });
}

/* ==========================================================
   交互动作
   ========================================================== */
async function handleAct(act, el) {
  switch (act) {
    case 'new':
      openRecordForm(null);
      break;

    case 'edit':
      openRecordForm(el.dataset.id || state.drawerId);
      break;

    case 'del': {
      const id = el.dataset.id || state.drawerId;
      const idx = state.records.findIndex((r) => r.id === id);
      if (idx < 0) break;
      const removed = state.records[idx];
      state.records.splice(idx, 1);
      state.compareIds = state.compareIds.filter((x) => x !== id);
      save();
      if (state.drawerId === id) closeDrawer();
      render();
      toast(`已删除「${removed.company || '未命名'} · ${removed.position || '岗位'}」`, '', {
        label: '撤销',
        onClick: () => {
          state.records.splice(Math.min(idx, state.records.length), 0, removed);
          save();
          render();
          toast('已恢复该记录', 'ok');
        },
      });
      break;
    }

    case 'quick-stage': {
      const rec = getRecord(el.dataset.id);
      if (!rec) break;
      const type = nextStageType(rec);
      rec.stages.push({ id: uid(), type, mode: '线上', date: todayISO(), time: '', result: '待进行', note: '' });
      touch(rec);
      save();
      render();
      toast(`已添加「${type}」节点，日期默认今天`, 'ok', {
        label: '补充详情',
        onClick: () => openDrawer(rec.id),
      });
      break;
    }

    case 'close-drawer':
      closeDrawer();
      break;

    case 'close-modal':
      closeModal();
      break;

    case 'add-stage': {
      const rec = getRecord(state.drawerId);
      if (!rec) break;
      rec.stages.push({
        id: uid(), type: nextStageType(rec), mode: '线上',
        date: todayISO(), time: '', result: '待进行', note: '',
      });
      touch(rec);
      save();
      render();
      renderDrawer(true);
      const body = $('.drawer-body');
      if (body) body.scrollTop = body.scrollHeight;
      break;
    }

    case 'del-stage': {
      const rec = getRecord(state.drawerId);
      const row = el.closest('.stage-row');
      if (!rec || !row) break;
      rec.stages = rec.stages.filter((s) => s.id !== row.dataset.stage);
      touch(rec);
      save();
      render();
      renderDrawer(true);
      break;
    }

    case 'toggle-mode': {
      const rec = getRecord(state.drawerId);
      const row = el.closest('.stage-row');
      if (!rec || !row) break;
      const st = rec.stages.find((s) => s.id === row.dataset.stage);
      if (!st) break;
      st.mode = st.mode === '线下' ? '线上' : '线下';
      touch(rec);
      save();
      render();
      renderDrawer(true);
      break;
    }

    case 'parse-form':
      await parseIntoForm(el);
      break;

    case 'drawer-parse':
      await drawerAi(el, 'parse');
      break;

    case 'drawer-prep':
      await drawerAi(el, 'prep');
      break;

    case 'compare-ai':
      await compareAi(el);
      break;

    case 'toggle-pick': {
      const id = el.dataset.id;
      const i = state.compareIds.indexOf(id);
      if (i >= 0) state.compareIds.splice(i, 1);
      else {
        if (state.compareIds.length >= 4) return toast('最多同时对比 4 条记录');
        state.compareIds.push(id);
      }
      state.compareResult = '';
      render();
      break;
    }

    case 'clear-pick':
      state.compareIds = [];
      state.compareResult = '';
      render();
      break;

    case 'sug': {
      const t = el.dataset.text;
      setView('assistant');
      sendChat(t);
      break;
    }

    case 'chat-send': {
      const input = $('#chatInput');
      if (!input) break;
      const text = input.value.trim();
      if (!text) break;
      input.value = '';
      sendChat(text);
      break;
    }

    case 'clear-chat':
      state.chat = [];
      renderChat();
      break;

    case 'go-settings':
      setView('settings');
      break;

    case 'go-records':
      setView('records');
      break;

    case 'reset-filter':
      state.filter = 'all';
      state.city = 'all';
      state.q = '';
      $('#searchInput').value = '';
      render();
      break;

    case 'toggle-key': {
      const inp = $('#setKey');
      if (!inp) break;
      inp.type = inp.type === 'password' ? 'text' : 'password';
      break;
    }

    case 'test-ai':
      await testAI(el);
      break;

    case 'export': {
      const blob = new Blob([JSON.stringify({ records: state.records, settings: state.settings, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `offerflow-${todayISO()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast('已导出备份', 'ok');
      break;
    }

    case 'export-csv': {
      const head = ['企业名称', '岗位', '当前进度', '投递时间', '薪资待遇', '工作地点', '流程节点数', '最近阶段', '最近时间', '备注'];
      const rows = state.records.map((r) => {
        const st = latestStage(r);
        return [r.company, r.position, r.status, r.applyDate, r.salary, r.location,
          (r.stages || []).length, st ? st.type : '', st && st.date ? st.date : '', r.notes];
      });
      const csv = '\ufeff' + [head].concat(rows)
        .map((row) => row.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(','))
        .join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `offerflow-${todayISO()}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast('已导出 CSV，可直接用 Excel 打开', 'ok');
      break;
    }

    case 'import': {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const d = JSON.parse(String(reader.result));
            const recs = Array.isArray(d) ? d : d.records;
            if (!Array.isArray(recs)) throw new Error('格式不正确');
            const ok = await confirmDialog('导入备份？', `将用备份中的 ${recs.length} 条记录覆盖当前数据，操作不可撤销。`, '导入', false);
            if (!ok) return;
            state.records = recs.map((r) => Object.assign({ id: uid(), stages: [], createdAt: Date.now(), updatedAt: Date.now() }, r));
            if (d.settings) state.settings = Object.assign(state.settings, d.settings);
            save();
            render();
            toast('导入成功', 'ok');
          } catch (err) {
            toast('导入失败：文件格式不正确', 'err');
          }
        };
        reader.readAsText(file);
      };
      input.click();
      break;
    }

    case 'seed': {
      const ok = await confirmDialog('载入示例数据？', '将追加 8 条示例投递记录，用于体验完整功能，可随时删除。', '载入', false);
      if (!ok) break;
      state.records = seedRecords().concat(state.records);
      save();
      render();
      toast('示例数据已载入', 'ok');
      break;
    }

    case 'clear': {
      const ok = await confirmDialog('清空全部数据？', `将删除 ${state.records.length} 条投递记录，操作不可撤销，建议先导出备份。`, '清空');
      if (!ok) break;
      state.records = [];
      state.compareIds = [];
      save();
      render();
      closeDrawer();
      toast('已清空', 'ok');
      break;
    }

    default:
      break;
  }
}

/* ---------------- 表单内智能解析 ---------------- */
async function parseIntoForm(btn) {
  const text = ($('#jdPaste') || {}).value ? $('#jdPaste').value.trim() : '';
  if (!text) return toast('请先粘贴招聘信息文本');
  if (!AI.hasKey()) {
    toast('请先在设置中配置 DeepSeek API Key');
    setView('settings');
    return;
  }
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = '解析中…';
  try {
    const raw = await AI.parseJD(text);
    const d = normalizeParsed(raw);
    parsedDraft = d;
    const f = $('#recForm');
    const fill = (name, val) => {
      if (!val) return;
      const el2 = f.elements[name];
      if (el2 && !el2.value) el2.value = val;
      else if (el2 && name === 'notes' && el2.value && el2.value !== val) el2.value = el2.value + '\n' + val;
    };
    fill('company', d.company);
    fill('position', d.position);
    fill('salary', d.salary);
    fill('location', d.location);
    fill('applyDate', d.applyDate);
    fill('notes', d.notes);
    if (d.status) f.elements.status.value = d.status;
    toast(`已解析：${d.stages.length} 个流程节点，保存后自动写入`, 'ok');
  } catch (e) {
    toast(errText(e), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

function normalizeParsed(d) {
  d = d || {};
  const dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  const timeOk = (v) => /^\d{2}:\d{2}$/.test(v || '');
  return {
    company: String(d.company || '').slice(0, 40),
    position: String(d.position || '').slice(0, 60),
    salary: String(d.salary || '').slice(0, 40),
    location: String(d.location || '').slice(0, 40),
    status: STATUS_OPTIONS.includes(d.status) ? d.status : '已投递',
    applyDate: dateOk(d.applyDate) ? d.applyDate : '',
    notes: String(d.notes || '').slice(0, 500),
    stages: Array.isArray(d.stages) ? d.stages.filter((s) => s && s.type).slice(0, 10).map((s) => ({
      id: uid(),
      type: STAGE_TYPES.includes(s.type) ? s.type : '其他',
      mode: s.mode === '线下' ? '线下' : '线上',
      date: dateOk(s.date) ? s.date : '',
      time: timeOk(s.time) ? s.time : '',
      result: RESULTS.includes(s.result) ? s.result : '待进行',
      note: String(s.note || '').slice(0, 200),
    })) : [],
  };
}

/* ---------------- 抽屉 AI ---------------- */
async function drawerAi(btn, kind) {
  const rec = getRecord(state.drawerId);
  if (!rec) return;
  if (!AI.hasKey()) {
    toast('请先在设置中配置 DeepSeek API Key');
    setView('settings');
    return;
  }
  const jd = ($('#jdText') || {}).value ? $('#jdText').value.trim() : '';
  const out = $('#drawerAi');
  if (!out) return;
  if (kind === 'prep' && !jd && !rec.position) return toast('请先粘贴 JD 或填写岗位信息');

  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = '生成中…';
  out.innerHTML = '<span class="ai-loading"><i class="spin"></i>DeepSeek 正在分析…</span>';

  try {
    const text = kind === 'parse'
      ? await AI.analyzeJob(jd || `${rec.company} ${rec.position}`, rec, (t) => { out.innerHTML = mdToHtml(t) + '<span class="cursor"></span>'; })
      : await AI.prep(rec, jd, (t) => { out.innerHTML = mdToHtml(t) + '<span class="cursor"></span>'; });
    rec.aiSummary = text;
    touch(rec);
    save();
    out.innerHTML = mdToHtml(text);
  } catch (e) {
    out.innerHTML = `<p style="color:#b03346;font-size:12.5px">${esc(errText(e))}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

/* ---------------- 对比 AI ---------------- */
async function compareAi(btn) {
  const picked = compareRecords();
  if (picked.length < 2) return toast('至少选择 2 条投递');
  if (!AI.hasKey()) {
    toast('请先在设置中配置 DeepSeek API Key');
    setView('settings');
    return;
  }
  const out = $('#cmpOut');
  if (!out) return;
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = '生成中…';
  out.innerHTML = '<span class="ai-loading"><i class="spin"></i>正在对比薪资、地点与流程差异…</span>';
  try {
    const text = await AI.compare(picked, (t) => { out.innerHTML = mdToHtml(t) + '<span class="cursor"></span>'; });
    state.compareResult = text;
    out.innerHTML = mdToHtml(text);
  } catch (e) {
    out.innerHTML = `<p style="color:#b03346;font-size:12.5px">${esc(errText(e))}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

/* ---------------- 助手对话 ---------------- */
async function sendChat(text) {
  if (!text.trim()) return;
  if (!AI.hasKey()) {
    toast('请先在设置中配置 DeepSeek API Key');
    setView('settings');
    return;
  }
  state.chat.push({ role: 'user', content: text });
  const msgs = [
    { role: 'system', content: AI.SYSTEM_ASSISTANT + '\n\n以下是用户当前的投递数据（JSON）：\n' + AI.dataContext() },
    ...state.chat.map((m) => ({ role: m.role, content: m.content })),
  ];
  state.chat.push({ role: 'assistant', content: '' });
  renderChat();

  try {
    const full = await AI.chat(msgs, { stream: true, temperature: 0.6, onDelta: (t) => updateLastAi(t) });
    state.chat[state.chat.length - 1].content = full || '（没有返回内容）';
  } catch (e) {
    state.chat[state.chat.length - 1].content = '生成失败：' + errText(e);
  }
  renderChat();
}

/* ---------------- 连接测试 ---------------- */
async function testAI(btn) {
  const out = $('#testResult');
  if (!out) return;
  if (!AI.hasKey()) {
    out.innerHTML = '<span class="badge b-red">请先填写 API Key</span>';
    return;
  }
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = '测试中…';
  out.innerHTML = '<span class="ai-loading"><i class="spin"></i>正在连接…</span>';
  try {
    const t = await AI.chat([{ role: 'user', content: '只回复两个字符：ok' }], { maxTokens: 12, temperature: 0 });
    out.innerHTML = `<span class="badge b-green">连接成功</span> <span class="muted" style="font-size:12px;margin-left:6px">${esc((t || '').trim().slice(0, 30))}</span>`;
  } catch (e) {
    out.innerHTML = `<span class="badge b-red">连接失败</span> <span class="muted" style="font-size:12px;margin-left:6px">${esc(errText(e))}</span>`;
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

function errText(e) {
  if (!e) return '未知错误';
  if (e.code === 'NO_KEY') return '请先填写 DeepSeek API Key';
  if (e.code === 'NETWORK') return '网络请求失败：可能是跨域限制或网络不可达，可在「接口地址」填写自建代理后重试。';
  if (e.code === 'AUTH') return 'API Key 无效或已失效（401）';
  if (e.code === 'BALANCE') return '账户余额不足（402），请前往 DeepSeek 控制台充值';
  if (e.code === 'RATE') return '请求过于频繁（429），稍后再试';
  return e.message || String(e);
}

/* ---------------- Markdown 轻渲染 ---------------- */
function mdToHtml(text) {
  const lines = String(text || '').split('\n');
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  let html = '';
  let inList = false;
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    if (/^[-*·]\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += '<li>' + inline(line.replace(/^[-*·]\s+/, '')) + '</li>';
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      closeList();
      html += '<h5>' + inline(line.replace(/^#{1,4}\s+/, '')) + '</h5>';
      continue;
    }
    if (/^\d+[.)、]\s*/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += '<li>' + inline(line.replace(/^\d+[.)、]\s*/, '')) + '</li>';
      continue;
    }
    if (/^>/.test(line)) {
      closeList();
      html += '<p style="color:#7b8294">' + inline(line.replace(/^>\s?/, '')) + '</p>';
      continue;
    }
    closeList();
    html += '<p>' + inline(line) + '</p>';
  }
  closeList();
  return html || '<p class="muted">—</p>';
}

/* ---------------- Toast ---------------- */
function toast(msg, kind, action) {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  const text = document.createElement('span');
  text.className = 'tmsg';
  text.textContent = msg;
  el.appendChild(text);

  let timer = null;
  const dismiss = () => {
    clearTimeout(timer);
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 240);
  };

  if (action) {
    const btn = document.createElement('button');
    btn.className = 'toast-act';
    btn.type = 'button';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      dismiss();
      if (action.onClick) action.onClick();
    });
    el.appendChild(btn);
  }

  box.appendChild(el);
  el.style.transition = 'opacity .25s, transform .25s';
  timer = setTimeout(dismiss, action ? 6000 : 2800);
}

/* ==========================================================
   事件绑定
   ========================================================== */
function bindEvents() {
  document.addEventListener('click', async (e) => {
    const navBtn = e.target.closest('[data-view]');
    if (navBtn) { setView(navBtn.dataset.view); return; }

    const fchip = e.target.closest('[data-filter]');
    if (fchip) { state.filter = fchip.dataset.filter; render(); return; }

    const actEl = e.target.closest('[data-act]');
    if (actEl) { e.preventDefault(); e.stopPropagation(); await handleAct(actEl.dataset.act, actEl); return; }

    const openEl = e.target.closest('[data-open]');
    if (openEl) { openDrawer(openEl.dataset.open); return; }
  });

  document.addEventListener('change', (e) => {
    const row = e.target.closest('.stage-row');
    if (!row) return;
    const rec = getRecord(state.drawerId);
    if (!rec) return;
    const st = rec.stages.find((s) => s.id === row.dataset.stage);
    const field = e.target.dataset.field;
    if (!st || !field) return;
    st[field] = e.target.value;
    touch(rec);
    save();
    render();
    renderDrawer(true);
  });

  document.addEventListener('input', (e) => {
    if (e.target.matches('.stage-note')) {
      const rec = getRecord(state.drawerId);
      const row = e.target.closest('.stage-row');
      if (!rec || !row) return;
      const st = rec.stages.find((s) => s.id === row.dataset.stage);
      if (!st) return;
      st.note = e.target.value;
      touch(rec);
      save();
    }
    if (e.target.id === 'chatInput') {
      const t = e.target;
      t.style.height = 'auto';
      t.style.height = Math.min(132, t.scrollHeight) + 'px';
    }
  });

  $('#searchInput').addEventListener('input', (e) => {
    state.q = e.target.value;
    if (state.view !== 'records') setView('records');
    else render();
  });

  $('#scrim').addEventListener('click', () => { closeModal(); closeDrawer(); });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = ['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable;
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.key === '/') {
        e.preventDefault();
        $('#searchInput').focus();
        return;
      }
      if ((e.key === 'n' || e.key === 'N') && !$('#modalWrap').classList.contains('open')) {
        e.preventDefault();
        openRecordForm(null);
        return;
      }
    }
    if (e.key === 'Escape') {
      if ($('#modalWrap').classList.contains('open')) closeModal();
      else if ($('#drawer').classList.contains('open')) closeDrawer();
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      const form = $('#recForm');
      if (form) form.requestSubmit();
      if (state.view === 'assistant' && document.activeElement === $('#chatInput')) {
        const t = $('#chatInput').value.trim();
        if (t) { $('#chatInput').value = ''; sendChat(t); }
      }
    }
    if (e.target.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const t = e.target.value.trim();
      if (t) { e.target.value = ''; sendChat(t); }
    }
  });
}

/* ---------------- 原生返回键（仅 Android 壳内有 window.Capacitor） ---------------- */
function setupNativeBack() {
  try {
    const C = window.Capacitor;
    if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) return;
    const App = C.Plugins && C.Plugins.App;
    if (!App || typeof App.addListener !== 'function') return;
    App.addListener('backButton', () => {
      if ($('#modalWrap').classList.contains('open')) { closeModal(); return; }
      if ($('#drawer').classList.contains('open')) { closeDrawer(); return; }
      if (state.view !== 'overview') { setView('overview'); return; }
      App.exitApp();
    });
    // 切回前台时若跨天，刷新一次倒计时与「近期安排」
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) render(); });
  } catch (err) {
    console.warn('原生返回键注册失败', err);
  }
}

/* ---------------- 启动 ---------------- */
function init() {
  load();
  bindEvents();
  updateAiPill();
  setView('overview');
  setupNativeBack();
  // 窄屏顶栏空间有限，缩短搜索占位文案
  if (window.matchMedia('(max-width: 768px)').matches) {
    const si = $('#searchInput');
    if (si) si.placeholder = '搜索企业 / 岗位';
  }
}

init();
