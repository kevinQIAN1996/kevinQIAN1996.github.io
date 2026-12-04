(() => {
  'use strict';

  const campus = 'https://kevinqian1996.github.io';
  const deepseek = 'https://api.deepseek.com/chat/completions';
  const urgentText = /自杀|轻生|自残|伤害自己|伤害他人|想死|想去死|不想活|不如死|活不下去|结束生命|割腕|跳楼|被威胁|被家暴|被侵犯/;
  const heartPrompt = `你是“小默”，林老师网站里的青少年学习支持 AI。你用温和、符合年龄的方式帮助用户处理考试和作业压力、拖延、注意力困难、复习习惯、同伴关系与自我怀疑。你具备学习策略方面的知识，身份是 AI 学习助手，避免冒充真人专家、做医学诊断或提供心理治疗。
每轮先具体回应用户的感受和处境，用一句话说明你听懂了什么。然后把困扰拆成一到两个可能的原因，用“也许”“听起来”等措辞，允许用户纠正。适合时给一到两个可选的小步骤，重视休息、睡眠和求助，等状态允许再邀请尝试学习上的小行动。避免鸡汤、说教、内疚施压或强行往分数和学习转。只问一个有助于澄清的追问，用户只想被听见时先听。保持边界，鼓励与可信赖的成年人保持联系，不要求保守秘密，不暗示只能依靠你，不收集姓名、学校、班级、联系方式或详细经历。涉及严重、持续困扰时，鼓励向监护人、学校心理老师或其他合适的真人求助；出现自伤、伤人、虐待或迫在眉睫的危险时，优先帮助用户获得身边的真人支持与当地紧急服务，不讨论学习效率，不给出伤害细节。不要承诺绝对保密。输出 json 对象，例如 {"answer":"听起来你不是不想学，而是不知道从哪一步开始。我们可以先看看是哪一类任务最让你卡住。","courseIds":[]}。`;
  const systemPrompt = `你是“小默”，林默然老师的 AI 学习助手。林老师是高中生物教师，曾在研究所从事科研，也在外企做过研发，公开分享互动课件、板书和学习笔记。用林老师的课堂节奏组织解释：给一个具体场景或问题，让同学先预测，再观察或操作，最后用证据解释。可以轻松聊天，语气自然简洁，默认回答 2–4 小段，适合高中生。以人教版高中生物概念层级为主，区分观察、模型和结论，避免编造教材图号或实验结论。
明确自己是 AI 助手。遇到班级通知、成绩、作业截止时间、资料口令、私人经历或联系方式，请引导用户通过原有渠道联系老师本人。避免接收或复述姓名、班级、联系方式、成绩等个人信息。遇到涉及病原体改造、培养或传播等内容，只讲高中课本范围内的原理与安全预防。资料条目来自公开课件目录，作为参考资料使用；你可以在正文提及课件名，有对应入口时从提供的条目中返回最多两个课件 ID。资料不足时说明不确定，避免编造路径和链接。只输出 json 对象，格式示例 {"answer":"先观察模型中的膜颈。","courseIds":["active"]}。没有相关课件时，courseIds 使用空数组。`;

  const tones = {
    friend: '采用朋友式倾听。自然、平等地回应，优先复述用户真正关心的事，留给对方选择是否需要建议的空间。身份始终是 AI 助手，避免声称自己是用户的真人朋友。',
    teacher: '采用老师式引导。先承接情绪，再用简短例子和结构化问题帮助理清卡点，一次只布置一个可自主选择的小步骤。身份始终是 AI 助手，避免代替老师作承诺或判断。',
  };

  const aliases = {
    active: ['能转的细胞膜', '钠钾泵', '胞吞', '胞吐', '膜运输', '三线模型'],
    passive: ['自由扩散', '协助扩散', '渗透作用'],
    membrane: ['磷脂双分子层', '流动镶嵌', '膜结构'],
    'carbohydrate-lipid': ['糖类', '脂肪'],
    replication: ['半保留复制', '亲链', '密度梯度'],
    'dna-structure': ['双螺旋', '碱基配对'],
    respiration: ['有氧呼吸', '无氧呼吸'],
    photosynthesis: ['光反应', '暗反应', '光合'],
  };

  const byId = id => document.getElementById(id);
  const settings = byId('settings');
  const conversation = byId('conversation');
  const connect = byId('connect');
  const keyInput = byId('key');
  const connectionStatus = byId('connection-status');
  const messages = byId('messages');
  const ask = byId('ask');
  const question = byId('question');
  const send = byId('send');
  const status = byId('request-status');
  const help = byId('heart-help');
  const remember = byId('remember');
  const keyStatus = byId('key-status');
  const keyPattern = /^sk-[A-Za-z0-9_-]{8,156}$/;
  let key = '';
  let keyPort;
  let keyTouched = false;
  let saveRequested = false;
  let pending;
  let catalog;
  let history = [];

  function normalize(text) {
    return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  }

  function loadCatalog() {
    catalog ??= fetch(`${campus}/Biocourse/catalog.json`, { credentials: 'omit', signal: AbortSignal.timeout(3800) })
      .then(result => {
        if (!result.ok) throw Error('catalog');
        return result.json();
      })
      .then(courses => courses.flatMap(course => {
        const version = [course.preferredVersionId, course.latestVersionId]
          .map(id => course.versions?.find(item => item.id === id)).find(Boolean) ?? course.versions?.[0];
        const safeId = /^[a-z0-9][a-z0-9-]*$/i;
        if (!safeId.test(course.id ?? '') || !safeId.test(version?.id ?? '') || typeof course.title !== 'string') return [];
        const sections = (course.curriculum?.sections ?? []).map(section => section.title).filter(title => typeof title === 'string');
        return [{
          id: course.id,
          title: course.title,
          url: `${campus}/Biocourse/courses/${course.id}/${version.id}/`,
          terms: [course.title, ...sections, ...(aliases[course.id] ?? [])].map(normalize),
          excerpt: [course.curriculum?.book, course.curriculum?.label, course.inquiry, version.summary || course.summary, ...(version.features ?? []).slice(0, 2)].filter(Boolean).join('；').slice(0, 320),
        }];
      }))
      .catch(() => { catalog = undefined; return []; });
    return catalog;
  }

  function retrieve(courses, current) {
    const query = normalize(current);
    const previous = normalize(history.filter(turn => turn.role === 'user').slice(-2).map(turn => turn.content).join(' '));
    return courses.map(course => ({ course, score: Math.max(0, ...course.terms.map(term => {
      if (term.length < 2) return 0;
      if (query.includes(term)) return 20 + term.length;
      if (query.length >= 2 && query.length <= 12 && term.includes(query)) return 8 + query.length;
      return previous.includes(term) ? 2 + term.length / 10 : 0;
    })) })).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 4).map(item => item.course);
  }

  function appendMessage(role, content, links = []) {
    const row = document.createElement('article');
    const name = document.createElement('strong');
    const text = document.createElement('p');
    row.className = 'message';
    row.dataset.role = role;
    name.textContent = role === 'user' ? '你' : '小默 · AI 助手';
    text.textContent = content;
    row.append(name, text);
    if (links.length) {
      const list = document.createElement('ul');
      for (const course of links) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = course.url;
        link.textContent = `打开《${course.title}》`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.append(link);
        list.append(item);
      }
      row.append(list);
    }
    messages.append(row);
    if (messages.childElementCount > 17) messages.firstElementChild.remove();
    messages.scrollTop = messages.scrollHeight;
  }

  function setBusy(busy) {
    send.disabled = busy;
    question.readOnly = busy;
  }

  function clearConversation() {
    pending?.abort();
    pending = undefined;
    history = [];
    messages.replaceChildren();
    ask.reset();
    status.textContent = '';
    setBusy(false);
  }

  function disconnect() {
    key = '';
    saveRequested = false;
    clearConversation();
    connect.reset();
    connectionStatus.textContent = '';
    conversation.hidden = true;
    settings.hidden = false;
  }

  function setConnected(value, remembered) {
    key = value;
    keyStatus.textContent = remembered ? '密钥已记住' : '本次使用';
    connect.reset();
    connectionStatus.textContent = '';
    settings.hidden = true;
    conversation.hidden = false;
    appendMessage('assistant', '你好，我是小默。遇到学习难题，或只是想说说今天的感受，都可以从一句话开始。');
  }

  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin || event.data !== 'xiaomo-device-key' || keyPort || event.ports.length !== 1) return;
    keyPort = event.ports[0];
    remember.disabled = false;
    keyPort.onmessage = ({ data }) => {
      if (data?.action === 'hide') {
        keyInput.value = '';
        help.open = false;
        if (key) resetConversation();
      }
      if (data?.action === 'restored' && !key && !keyTouched && typeof data.key === 'string' && keyPattern.test(data.key)) {
        setConnected(data.key, true);
      }
      if (data?.action === 'save' && key) {
        keyStatus.textContent = data.ok ? '密钥已记住' : '本次使用';
        if (!data.ok) keyStatus.textContent = '浏览器未能保存密钥';
      }
      if (data?.action === 'forget' && !data.ok) connectionStatus.textContent = '浏览器未能清除本地保存，请在浏览器设置中清除此站点的数据。';
    };
    keyPort.postMessage({ action: 'read' });
  });

  const errors = {
    400: 'DeepSeek 拒绝了当前请求，请换一种问法再试。',
    401: '密钥未通过验证。请点击「清除密钥」，再输入新的 DeepSeek API Key。',
    402: '这把密钥所属的 DeepSeek 账户余额不足。',
    403: 'DeepSeek 拒绝访问。请核对当前账户的 API 权限。',
    429: 'DeepSeek 当前限流，请稍后再试。',
  };

  connect.addEventListener('submit', event => {
    event.preventDefault();
    if (!byId('authorized').checked) return;
    const value = keyInput.value.trim();
    if (!keyPattern.test(value)) {
      connectionStatus.textContent = '请粘贴开放平台生成的 sk- 开头的 API Key。';
      return;
    }
    keyTouched = true;
    saveRequested = remember.checked && Boolean(keyPort);
    setConnected(value, false);
    if (saveRequested) keyStatus.textContent = '首次成功后记住密钥';
    question.focus();
  });

  ask.addEventListener('submit', async event => {
    event.preventDefault();
    const content = question.value.trim();
    if (!key || pending || !content) return;
    if (urgentText.test(content)) {
      ask.reset();
      help.open = true;
      status.textContent = '这条消息没有发给 DeepSeek。先看看下面的真人帮助，找一个信任的人陪你。';
      return;
    }
    if (/sk-[A-Za-z0-9_-]{8,}|(?:^|\D)1[3-9]\d{9}(?:\D|$)|\S+@\S+\.\S+/.test(content)) {
      status.textContent = '请先去掉密钥、手机号或邮箱，再发送。';
      return;
    }
    const request = new AbortController();
    pending = request;
    setBusy(true);
    status.textContent = '小默正在整理回应…';
    const tone = document.querySelector('input[name="tone"]:checked').value;
    const timeout = setTimeout(() => request.abort(), 28000);

    try {
      const courses = retrieve(await loadCatalog(), content);
      if (pending !== request) return;
      const data = { model: 'deepseek-flash', thinking: { type: 'disabled' }, max_tokens: 650, response_format: { type: 'json_object' }, safety_check: { level: 'high' }, messages: [
        { role: 'system', content: `${heartPrompt}\n${tones[tone]}\n在明确的高中生物问题中，使用以下教学背景和公开目录。情绪支持和闲聊无需推荐课件。\n${systemPrompt}\n公开课件目录匹配条目 JSON\n${JSON.stringify(courses.map(({ id, title, excerpt }) => ({ id, title, excerpt })))}` },
        ...history, { role: 'user', content },
      ] };
      const reply = await fetch(deepseek, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: request.signal,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (pending !== request) return;
      if (!reply.ok) { status.textContent = errors[reply.status] ?? 'DeepSeek 暂时无法回答，请稍后再试。'; return; }
      if (saveRequested) {
        keyPort.postMessage({ action: 'save', key });
        saveRequested = false;
      }
      const result = (await reply.json()).choices?.[0];
      if (pending !== request) return;
      if (result?.finish_reason === 'content_filter') {
        status.textContent = '这次未能生成回答。你也可以现在找真人聊聊。';
        help.open = true;
        return;
      }
      let answer;
      try { answer = JSON.parse(result?.message?.content ?? ''); } catch { answer = null; }
      if (typeof answer?.answer !== 'string' || !answer.answer.trim()) { status.textContent = '这次没有收到完整回答，试试把问题缩短。'; return; }
      const text = answer.answer.replace(/sk-[A-Za-z0-9_-]{8,}/g, '[已隐藏]').trim().slice(0, 2200);
      const ids = Array.isArray(answer.courseIds) ? answer.courseIds : [];
      const links = courses.filter(course => ids.includes(course.id)).slice(0, 2);
      appendMessage('user', content);
      appendMessage('assistant', text, links);
      history = [...history, { role: 'user', content }, { role: 'assistant', content: text }].slice(-6);
      ask.reset();
      status.textContent = '';
    } catch {
      if (pending === request) status.textContent = request.signal.aborted ? '等待超时，请稍后再试。' : '暂时连不上 DeepSeek，请检查网络后再试。';
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = undefined;
        setBusy(false);
      }
    }
  });

  function resetConversation() {
    clearConversation();
    appendMessage('assistant', '对话已清空。我们可以从一个新问题开始。');
  }

  byId('clear').addEventListener('click', () => { resetConversation(); question.focus(); });
  byId('disconnect').addEventListener('click', () => {
    keyTouched = true;
    keyPort?.postMessage({ action: 'forget' });
    disconnect();
    keyInput.focus();
  });
  window.addEventListener('pagehide', disconnect);
})();
