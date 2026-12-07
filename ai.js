/* ==========================================================
   OfferFlow · DeepSeek 接入层
   所有请求直接在浏览器发起，Key 仅存于本机 localStorage
   ========================================================== */

const AI = (function () {
  const DEFAULT_BASE = 'https://api.deepseek.com';

  const SYSTEM_ASSISTANT = [
    '你是「OfferFlow」的校招投递管理助手，服务对象是正在参加 2027 届秋招/春招的应届生。',
    '你会收到用户全部投递记录的 JSON 数据（包含企业、岗位、当前进度、薪资、地点、各阶段时间/形式/结果、备注）。',
    '回答要求：',
    '1. 必须基于给定数据，不要编造不存在的企业或薪资；数据缺失时直接说明。',
    '2. 结论先行，再给依据；用短段落或短横线列表，避免长篇大论。',
    '3. 涉及取舍时，给出明确建议与理由（薪资、地点、流程进度、公司平台四个维度）。',
    '4. 全中文，控制在 320 字以内，除非用户明确要求展开。',
  ].join('\n');

  function key() { return (state.settings.apiKey || '').trim(); }
  function hasKey() { return !!key(); }
  function base() { return (state.settings.baseUrl || DEFAULT_BASE).trim().replace(/\/+$/, ''); }
  function model() { return state.settings.model || 'deepseek-chat'; }

  /* ---------- 底层请求 ---------- */
  async function chat(messages, opts) {
    opts = opts || {};
    if (!key()) {
      const e = new Error('NO_KEY'); e.code = 'NO_KEY'; throw e;
    }

    const body = {
      model: model(),
      messages,
      temperature: opts.temperature === undefined ? 0.5 : opts.temperature,
      stream: !!opts.stream,
    };
    if (opts.json) body.response_format = { type: 'json_object' };
    if (opts.maxTokens) body.max_tokens = opts.maxTokens;

    let res;
    try {
      res = await fetch(base() + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + key(),
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      const e = new Error('NETWORK'); e.code = 'NETWORK'; throw e;
    }

    if (!res.ok) {
      let detail = '';
      try { detail = (await res.text()).slice(0, 240); } catch (_) { /* ignore */ }
      const e = new Error('HTTP ' + res.status + (detail ? '：' + detail : ''));
      if (res.status === 401) e.code = 'AUTH';
      else if (res.status === 402) e.code = 'BALANCE';
      else if (res.status === 429) e.code = 'RATE';
      else e.code = 'HTTP';
      throw e;
    }

    if (!opts.stream) {
      const data = await res.json();
      return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let out = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('data:')) continue;
        const payload = t.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          const delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (delta) {
            out += delta;
            if (opts.onDelta) opts.onDelta(out);
          }
        } catch (_) { /* 忽略不完整分片 */ }
      }
    }
    return out;
  }

  /* ---------- 数据上下文 ---------- */
  function dataContext() {
    const list = state.records.map((r) => ({
      company: r.company,
      position: r.position,
      status: r.status,
      salary: r.salary || '未填写',
      location: r.location || '未填写',
      applyDate: r.applyDate || '未填写',
      notes: r.notes || '',
      stages: (r.stages || []).map((s) => `${s.type}/${s.mode || '线上'}/${s.date || '待定'}${s.time ? ' ' + s.time : ''}/${s.result}${s.note ? '（' + s.note + '）' : ''}`),
    }));
    return JSON.stringify({ 今日: new Date().toISOString().slice(0, 10), 投递记录: list });
  }

  /* ---------- JSON 解析兜底 ---------- */
  function safeJson(raw) {
    let s = String(raw || '').trim();
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch (e) {
      const err = new Error('AI 返回内容不是合法 JSON，请重试');
      err.code = 'PARSE';
      throw err;
    }
  }

  /* ---------- 1. 解析招聘信息为结构化字段 ---------- */
  async function parseJD(text) {
    const sys = [
      '你是校园招聘信息解析助手。请从用户提供的招聘文本中提取结构化信息，并严格以 JSON 对象输出，不要输出任何解释或 markdown。',
      'JSON 字段定义：',
      '{',
      '  "company": "企业名称，字符串",',
      '  "position": "岗位名称，字符串",',
      '  "salary": "薪资待遇原文（如 25K×15薪），没有则空字符串",',
      '  "location": "工作地点，格式如 北京 · 海淀，没有则空字符串",',
      '  "status": "当前进度，必须是以下之一：' + STATUS_OPTIONS.join('、') + '",',
      '  "applyDate": "投递日期 YYYY-MM-DD，没有则空字符串",',
      '  "notes": "值得记录的备注（内推、团队、截止时间等），不超过 60 字",',
      '  "stages": [{"type":"阶段类型","mode":"线上或线下","date":"YYYY-MM-DD 或 空","time":"HH:MM 或 空","result":"待进行/通过/未通过/已放弃","note":"阶段备注"}]',
      '}',
      '规则：阶段类型必须是以下之一：' + STAGE_TYPES.join('、') + '。',
      '只提取原文明确提到的流程环节；未提及时间的阶段 date 留空、result 填「待进行」。',
      '无法判断的字符串字段一律填空字符串，不要编造。',
    ].join('\n');

    const raw = await chat([
      { role: 'system', content: sys },
      { role: 'user', content: '以下是招聘信息原文：\n\n' + text.slice(0, 6000) },
    ], { json: true, temperature: 0.1 });

    return safeJson(raw);
  }

  /* ---------- 2. 解析 JD 要点（抽屉内，流式） ---------- */
  async function analyzeJob(text, rec, onDelta) {
    const sys = [
      '你是招聘信息分析助手。请阅读用户提供的招聘信息，结合已有投递记录，输出一份结构化速览。',
      '格式要求（严格遵守）：',
      '### 岗位与团队',
      '- 一句话概括这个岗位在做什么、属于什么团队',
      '### 硬性要求',
      '- 逐条列出学历/技能/经验门槛（最多 4 条）',
      '### 薪资与地点',
      '- 原文提到的薪资、地点、编制信息；原文没有就写「原文未提及」',
      '### 招聘流程',
      '- 原文提到的环节，按顺序列出（如 网申→笔试→2 轮技术面→HR 面）',
      '### 匹配提示',
      '- 结合候选人记录指出 1-2 个优势与 1 个需要补强的点',
      '只依据原文与已有信息，不得编造。总长度 320 字以内。',
    ].join('\n');

    const user = [
      '投递记录：' + JSON.stringify({
        company: rec.company, position: rec.position, status: rec.status,
        salary: rec.salary, location: rec.location, notes: rec.notes,
        stages: (rec.stages || []).map((s) => `${s.type}/${s.mode}/${s.date || '待定'}/${s.result}`),
      }),
      '',
      '招聘信息原文：',
      text.slice(0, 6000),
    ].join('\n');

    return chat([
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ], { stream: true, temperature: 0.4, onDelta });
  }

  /* ---------- 3. 面试准备摘要（流式） ---------- */
  async function prep(rec, jd, onDelta) {
    const sys = [
      '你是校招面试教练，服务对象是应届生。请基于投递记录与（可能缺失的）招聘信息，输出面试准备摘要。',
      '格式要求（严格遵守）：',
      '### 一句话判断',
      '- 这个岗位当前最该准备什么',
      '### 最可能被问的 4 个问题',
      '- 结合岗位职责与该轮面试形式，写出具体问题，不要写「介绍一下自己」这类套话',
      '### 建议准备的 3 个素材',
      '- 具体到项目/数据/案例',
      '### 反问面试官的 2 个问题',
      '- 体现业务思考的问题',
      '总长度 350 字以内，全部基于给定信息，不得编造公司内部信息。',
    ].join('\n');

    const user = [
      '投递记录：' + JSON.stringify({
        company: rec.company, position: rec.position, status: rec.status,
        salary: rec.salary, location: rec.location, notes: rec.notes,
        stages: (rec.stages || []).map((s) => ({ type: s.type, mode: s.mode, date: s.date, time: s.time, result: s.result, note: s.note })),
      }),
      jd ? '\n招聘信息原文：\n' + jd.slice(0, 5000) : '\n（没有提供招聘原文，请基于岗位名称与流程推断）',
    ].join('\n');

    return chat([
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ], { stream: true, temperature: 0.55, onDelta });
  }

  /* ---------- 4. 多岗位对比摘要（流式） ---------- */
  async function compare(records, onDelta) {
    const sys = [
      '你是校招决策顾问。用户会给你若干条投递记录（JSON），请输出一份简明对比摘要。',
      '格式要求（严格遵守）：',
      '开头用一句话给出总体结论（该优先推进/接受哪一个，为什么）。',
      '### 薪资待遇',
      '- 用短横线对比各家薪资结构，指出差异与关键点（如 base 高但年终不确定、期权占比等）',
      '### 工作地点',
      '- 对比城市、通勤与生活成本差异，结合岗位性质给出建议',
      '### 流程与进度',
      '- 对比各家流程推进程度与时间窗口，指出风险（如某家推进快但需尽快答复）',
      '### 建议',
      '- 给出 2-3 条可执行的下一步动作，每条一句话',
      '要求：只使用给定数据，缺失就说明；总长度 340 字以内；不要输出表格。',
    ].join('\n');

    const payload = records.map((r) => ({
      company: r.company, position: r.position, status: r.status,
      salary: r.salary || '未填写', location: r.location || '未填写',
      applyDate: r.applyDate || '未填写', notes: r.notes || '',
      stages: (r.stages || []).map((s) => `${s.type}/${s.mode}/${s.date || '待定'}/${s.result}`),
    }));

    return chat([
      { role: 'system', content: sys },
      { role: 'user', content: '需要对比的投递记录：\n' + JSON.stringify(payload) },
    ], { stream: true, temperature: 0.45, onDelta });
  }

  return { chat, parseJD, analyzeJob, prep, compare, dataContext, hasKey, SYSTEM_ASSISTANT };
})();
