(() => {
  'use strict';

  const portalLinks = [
    { title: 'BioCourse 互动课件库', meta: '教学资源', url: '/Biocourse/#choose-courses', aliases: ['课件库', '看课件', '选课', '课程目录', '所有课件', '课件', '找课件'] },
    { title: '专注时钟', meta: '小工具', url: '/tools/focus-clock/', aliases: ['时钟', '番茄钟', '番茄计时器', '倒计时', '正计时', '计时器', '闹钟', '白噪音', '雨声'] },
    { title: '学生资料', meta: '复习与练习', url: '/student-resources/', aliases: ['周测', '学生资料', '复习笔记', '资料', '试卷'] },
    { title: '练字工具', meta: '小工具', url: '/tools/handwriting/', aliases: ['练字', '字帖', '书法'] },
    { title: '课堂小游戏', meta: '课堂活动', url: '/games/', aliases: ['小游戏', '对战', '游戏', '答题'] },
    { title: '生物统计与 R 语言', meta: '教研博客', url: '/biostatistics/', aliases: ['博客', '统计博客', '生物统计', 'r语言'] },
    { title: '课件讨论与反馈', meta: '交流入口', url: '/forum/', aliases: ['讨论', '反馈', '纠错', '论坛'] },
    { title: '林老师的教学主页', meta: '网站首页', url: '/', aliases: ['首页', '主页', '主站', '林老师的网站'] },
  ];

  const courseAliases = {
    active: ['能转的细胞膜', '细胞膜3d', '3d细胞膜', '膜运输', '主动运输', '胞吞', '胞吐', '胞吞3d', '钠钾泵', '三线模型', '电镜三线'],
    membrane: ['流动镶嵌模型', '磷脂双分子层', '细胞膜结构'],
    passive: ['自由扩散', '协助扩散', '渗透作用'],
    'carbohydrate-lipid': ['糖类', '脂肪', '脂质'],
    photosynthesis: ['光合', '光反应', '暗反应'],
    respiration: ['有氧呼吸', '无氧呼吸'],
    'dna-structure': ['双螺旋', 'dna结构'],
    replication: ['半保留复制', 'dna复制'],
  };

  const modes = {
    search: {
      intro: '告诉我课件名，或者说说你记得的画面。我帮你找入口。',
      placeholder: '例如：那个能转的细胞膜',
      prompts: ['能转的细胞膜', '专注时钟', '学生资料'],
    },
    biology: {
      intro: '这里有几道课本里的小问题。选一道，我带你从课件里看现象。',
      prompts: ['钠钾泵为什么需要 ATP？', '胞吞时细胞膜发生了什么？', 'DNA 为什么能半保留复制？'],
    },
    chat: {
      intro: '先来点轻松的。点一个话题试试，或者到「AI 对话」使用自己的 DeepSeek 密钥。',
      prompts: ['我有点学不进去', '怎么开始复习？', '来个生物梗'],
    },
  };

  const biologyReplies = [
    ['active', '钠钾泵水解 ATP，借此改变构象。每个循环通常把 3 个 Na⁺ 运出细胞、把 2 个 K⁺ 运进细胞。打开实验室，试着切断 ATP 供应，观察循环还能不能继续。'],
    ['active', '细胞膜向内凹陷，包裹要摄入的物质，最后形成囊泡并与细胞膜分离。打开实验室，选「胞吞」，拖动进度条找一找膜颈消失的那个时刻。'],
    ['replication', 'DNA 的两条亲链分开，各自作为模板，按碱基互补配对原则合成新链。每个子代 DNA 分子都含一条亲链和一条新链。打开课件，沿着一条亲链追踪它最后去了哪里。'],
  ];

  const chatReplies = [
    '先把任务缩小到五分钟。挑一个动画，只观察一个变化，再用一句话写下你看到了什么。',
    '试试先合上笔记，问自己「这个过程从哪一步开始？」把卡住的那一处记下来，再打开对应课件。',
    '同学问：「钠钾泵今天加班吗？」泵说：「先看 ATP 到没到。」',
  ];

  const widget = document.createElement('aside');
  widget.className = 'xiaomo';
  widget.setAttribute('aria-label', '小默学习助手');
  widget.innerHTML = `
    <button class="xiaomo-launch" type="button" aria-expanded="false" aria-controls="xiaomo-panel">
      <span class="xiaomo-launch-label">找小默</span>
      <span class="xiaomo-launch-art"><img src="/portal-assets/xiaomo-portrait.jpg" alt="" width="336" height="336"></span>
    </button>
    <section class="xiaomo-panel" id="xiaomo-panel" aria-labelledby="xiaomo-name" hidden>
      <header class="xiaomo-header">
        <div class="xiaomo-avatar"><img src="/portal-assets/xiaomo-portrait.jpg" alt="" width="336" height="336"></div>
        <div><h2 id="xiaomo-name">小默</h2><p>林老师的学习助手</p></div>
        <button class="xiaomo-icon" type="button" aria-label="收起小默">×</button>
      </header>
      <div class="xiaomo-body">
        <div class="xiaomo-modes" role="group" aria-label="选择助手功能">
          <button type="button" data-mode="search" aria-pressed="true">找课件</button>
          <button type="button" data-mode="biology" aria-pressed="false">问生物</button>
          <button type="button" data-mode="chat" aria-pressed="false">聊两句</button>
          <button type="button" data-mode="heart" aria-pressed="false">心语间</button>
          <button type="button" data-mode="ai" aria-pressed="false">AI 对话</button>
        </div>
        <div class="xiaomo-ai-slot" hidden></div>
        <section class="xiaomo-heart" aria-labelledby="xiaomo-heart-title" hidden>
          <h3 id="xiaomo-heart-title">今天有什么想说的？</h3>
          <p class="xiaomo-intro">林老师只设计了这个工具的框架。你在这里写的字只在当前页面处理，网页不会把它发给老师或 DeepSeek。离开心语间就会清空。</p>
          <p>小默会用预设提示陪你整理想法。需要更多支持时，可以找学校心理老师或你信任的人。等你准备好了，再回到学习。</p>
          <div class="xiaomo-prompts" role="group" aria-label="选择一个心情主题">
            <button type="button" data-topic="exam">考试压力</button>
            <button type="button" data-topic="peer">同伴关系</button>
            <button type="button" data-topic="study">学不进去</button>
          </div>
          <form class="xiaomo-form xiaomo-heart-form" autocomplete="off">
            <textarea aria-label="写几句心里话" placeholder="写几句心里话，可省略真实姓名" rows="2" maxlength="300" required></textarea>
            <button type="submit">整理一下</button>
          </form>
          <p class="xiaomo-response xiaomo-heart-reply" role="status" hidden></p>
          <div class="xiaomo-heart-actions">
            <button type="button" class="xiaomo-heart-help">我需要真人帮助</button>
            <button type="button" class="xiaomo-heart-clear">清空</button>
          </div>
        </section>
        <p class="xiaomo-intro"></p>
        <div class="xiaomo-prompts" role="group" aria-label="可以试一试"></div>
        <form class="xiaomo-form">
          <input type="search" maxlength="80" name="query" aria-label="搜索课件或站内资源" autocomplete="off" enterkeyhint="search" required>
          <button type="submit">搜索</button>
        </form>
        <p class="xiaomo-response" role="status" aria-live="polite" hidden></p>
        <ul class="xiaomo-results" aria-label="相关站内资源" hidden></ul>
      </div>
    </section>`;
  document.body.append(widget);

  const launcher = widget.querySelector('.xiaomo-launch');
  const panel = widget.querySelector('.xiaomo-panel');
  const closeButton = widget.querySelector('.xiaomo-icon');
  const modeButtons = [...widget.querySelectorAll('[data-mode]')];
  const intro = widget.querySelector('.xiaomo-body > .xiaomo-intro');
  const prompts = widget.querySelector('.xiaomo-body > .xiaomo-prompts');
  const form = widget.querySelector('.xiaomo-body > .xiaomo-form');
  const input = form.elements.query;
  const response = widget.querySelector('.xiaomo-body > .xiaomo-response');
  const results = widget.querySelector('.xiaomo-results');
  const aiSlot = widget.querySelector('.xiaomo-ai-slot');
  const heart = widget.querySelector('.xiaomo-heart');
  const heartForm = heart.querySelector('form');
  const heartInput = heartForm.querySelector('textarea');
  const heartReply = heart.querySelector('.xiaomo-heart-reply');
  const heartTopics = {
    exam: '想到考试时，最让你有压力的是什么？可以先把它写成一句话。等缓过来，如果愿意，只选一道熟悉的题做第一步。',
    peer: '同伴之间的事可能让人反复琢磨。试着分开写「实际发生了什么」和「我当时有什么感受」。如果有人持续欺负或威胁你，可以今天就找一位可信赖的成年人帮忙。',
    study: '学不进去的时候，可以先看看自己是不是累了、饿了，或有件事一直挂在心上。等状态好一点，再挑一个五分钟能做完的小任务，做一道题的第一步也可以。',
    general: '可以试着把刚才的话分成两句。「发生了什么？」和「我现在最需要什么？」如果脑子很乱，先缓一会儿。你也可以把第二句说给一位你信任的人听。',
  };
  const helpMessage = '你可以现在去找一位信任的成年人，比如家长、学校心理老师或其他你觉得安全的人。可以直接说：「我遇到了一件事，需要你陪我聊聊。」如果你现在不安全，或担心自己可能伤害自己或他人，请到有可信赖的人在的地方，立即请他们帮你联系当地紧急服务。';
  function showHeartReply(message) {
    heartReply.hidden = !message;
    heartReply.textContent = message;
  }
  function clearHeart() {
    heartForm.reset();
    showHeartReply('');
  }
  heart.querySelectorAll('[data-topic]').forEach(button => button.addEventListener('click', () => showHeartReply(heartTopics[button.dataset.topic])));
  heart.querySelector('.xiaomo-heart-help').addEventListener('click', () => showHeartReply(helpMessage));
  heart.querySelector('.xiaomo-heart-clear').addEventListener('click', () => { clearHeart(); heartInput.focus(); });
  heartForm.addEventListener('submit', event => {
    event.preventDefault();
    const value = heartInput.value.trim();
    if (!value) return;
    const feedback = /自杀|轻生|自残|伤害自己|伤害他人|想死|不想活|不如死|活不下去|想消失|结束生命|割腕|跳楼|被威胁|被家暴|被侵犯|不安全/.test(value) ? helpMessage
      : /被欺负|霸凌|排挤|同学|朋友/.test(value) ? heartTopics.peer
        : /考试|月考|高考|分数|成绩/.test(value) ? heartTopics.exam
          : /学不进去|学不动|作业|复习|拖延|没动力/.test(value) ? heartTopics.study : heartTopics.general;
    showHeartReply(feedback);
  });
  window.addEventListener('pagehide', clearHeart);
  let mode = 'search';
  let courseRequest;
  let requestNumber = 0;

  function normalize(value) {
    return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  }

  function publicCourse(course) {
    const version = [course.preferredVersionId, course.latestVersionId]
      .map(id => course.versions?.find(item => item.id === id))
      .find(Boolean) ?? course.versions?.[0];
    const safeId = /^[a-z0-9][a-z0-9-]*$/i;
    if (!safeId.test(course.id ?? '') || !safeId.test(version?.id ?? '') || typeof course.title !== 'string') return null;
    return {
      id: course.id,
      title: course.title,
      meta: [course.curriculum?.book?.split(' · ')[0], course.curriculum?.label, version.edition && `${version.edition} v${version.label}`].filter(Boolean).join(' · '),
      url: `/Biocourse/courses/${course.id}/${version.id}/`,
      aliases: [...(courseAliases[course.id] ?? []), ...(course.curriculum?.sections ?? []).map(section => section.title).filter(title => typeof title === 'string')],
    };
  }

  function loadCourses() {
    courseRequest ??= fetch('/Biocourse/catalog.json', { signal: AbortSignal.timeout(5000) })
      .then(http => {
        if (!http.ok) throw new Error(`Catalog HTTP ${http.status}`);
        return http.json();
      })
      .then(courses => courses.map(publicCourse).filter(Boolean))
      .catch(() => { courseRequest = undefined; return null; });
    return courseRequest;
  }

  function relevance(entry, query) {
    const terms = [entry.title, ...entry.aliases].map(normalize);
    return Math.max(0, ...terms.map(term => {
      if (!term) return 0;
      if (query === term) return 100 + term.length;
      if (term.length >= 2 && query.includes(term)) {
        return term.length + (term.length / query.length >= 0.7 ? 83 : 49);
      }
      if (query.length >= 2 && term.includes(query)) return 25 + query.length;
      return 0;
    }));
  }

  function show(message, links = []) {
    response.hidden = !message;
    response.textContent = message;
    results.replaceChildren();
    results.hidden = links.length === 0;

    for (const entry of links) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      const title = document.createElement('strong');
      const details = document.createElement('span');
      const arrow = document.createElement('span');
      link.href = entry.url;
      title.textContent = entry.title;
      details.textContent = entry.meta;
      arrow.className = 'xiaomo-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      link.append(title, details, arrow);
      row.append(link);
      results.append(row);
    }
  }

  async function search(value) {
    const current = ++requestNumber;
    const query = normalize(value);
    if (!query) { show('试着输入课件名、知识点或工具名。'); return; }
    const isPortalLink = portalLinks.some(entry => [entry.title, ...entry.aliases].some(term => normalize(term) === query));
    if (!isPortalLink) show('正在找站内资源…');
    const courses = isPortalLink ? [] : await loadCourses();
    if (current !== requestNumber) return;
    const matches = [...(courses ?? []), ...portalLinks]
      .map(entry => ({ entry, score: relevance(entry, query) }))
      .filter(match => match.score > 0)
      .sort((a, b) => b.score - a.score);
    const minimumScore = (matches[0]?.score ?? 0) - 28;
    const links = matches.filter(match => match.score >= minimumScore).slice(0, 3).map(match => match.entry);
    const message = links.length === 1 ? '找到了，点下面的卡片打开。'
      : links.length ? '找到几个相关入口，你看看是哪一个。'
        : courses ? '暂时没找到。换个知识点试试，或者直接打开课件库。'
          : '暂时连不上课件目录，可以直接打开课件库。';
    show(message, links.length ? links : [portalLinks[0]]);
  }

  async function pickPrompt(index) {
    if (mode === 'search') {
      input.value = modes.search.prompts[index];
      return search(input.value);
    }
    if (mode === 'chat') { show(chatReplies[index]); return; }
    const current = ++requestNumber;
    const [courseId, message] = biologyReplies[index];
    show(message);
    const courses = await loadCourses();
    if (current !== requestNumber) return;
    const entry = courses?.find(course => course.id === courseId);
    show(message, [entry ?? portalLinks[0]]);
  }

  function selectMode(next) {
    requestNumber++;
    if (mode === 'heart' && next !== 'heart') clearHeart();
    mode = next;
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    const isAI = mode === 'ai';
    const isHeart = mode === 'heart';
    aiSlot.hidden = !isAI;
    heart.hidden = !isHeart;
    intro.hidden = isAI || isHeart;
    prompts.hidden = isAI || isHeart;
    form.hidden = mode !== 'search';
    show('');
    if (isAI) {
      if (!aiSlot.firstChild) {
        const frame = document.createElement('iframe');
        frame.title = '小默 AI 对话与 DeepSeek 密钥设置';
        frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox');
        frame.referrerPolicy = 'no-referrer';
        frame.src = '/portal-assets/xiaomo-ai.html?v=1';
        aiSlot.append(frame);
      }
      return;
    }
    if (isHeart) return;
    intro.textContent = modes[mode].intro;
    input.placeholder = modes.search.placeholder;
    prompts.replaceChildren(...modes[mode].prompts.map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => pickPrompt(index));
      return button;
    }));
  }

  function setOpen(open) {
    if (!open && mode === 'heart') clearHeart();
    launcher.setAttribute('aria-expanded', String(open));
    launcher.hidden = open;
    panel.hidden = !open;
    (open ? closeButton : launcher).focus({ preventScroll: true });
  }

  launcher.addEventListener('click', () => setOpen(true));
  closeButton.addEventListener('click', () => setOpen(false));
  widget.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) { event.stopPropagation(); setOpen(false); }
  });
  modeButtons.forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
  form.addEventListener('submit', event => { event.preventDefault(); search(input.value); });
  selectMode('search');
})();
