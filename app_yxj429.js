"use strict";

/*
 * C 语言期末练习室 —— 原创、本地优先、无需后端的静态学习应用。
 * 程序代码采用 MIT License；学习记录只保存在当前浏览器 localStorage。
 */

const RAW_QUESTIONS = [...QUESTIONS_A, ...QUESTIONS_B];

/*
 * 题库源文件按“题干、选项、正确项”维护知识点。展示前按考点把选项循环右移，
 * 让正确项自然分布在不同位置，避免学生只记“选 A”。
 */
const QUESTIONS = RAW_QUESTIONS.map(question => {
  if (question.type !== "choice") return question;
  const count = question.options.length;
  const shift = Number(question.topic.slice(1)) % count;
  if (!shift) return question;
  return {
    ...question,
    options: [
      ...question.options.slice(count - shift),
      ...question.options.slice(0, count - shift)
    ],
    answer: (question.answer + shift) % count
  };
});
const STORE_KEY = "cfree-study-v1";
const CQUPT = typeof CFINAL_CQUPT_DATA !== "undefined"
  ? CFINAL_CQUPT_DATA
  : { meta: { papersTotal: 0, questionCount: 0 }, papers: [], questions: [] };
const pastPaperMap = new Map(CQUPT.papers.map(paper => [paper.id, paper]));
const pastQuestionMap = new Map(CQUPT.questions.map(question => [question.id, question]));
const pastQuestionsByPaper = new Map(CQUPT.papers.map(paper => [
  paper.id,
  CQUPT.questions.filter(question => question.paperId === paper.id)
]));

function defaultState() {
  return {
    attempts: {},
    wrong: {},
    examHistory: [],
    selectedTopic: "t01",
    sprintFilter: "all",
    drafts: {},
    pastDrafts: {},
    pastSeen: {},
    pastMastered: {},
    pastWrong: {}
  };
}

function loadState() {
  const base = defaultState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (!saved || typeof saved !== "object") return base;
    return {
      attempts: saved.attempts && typeof saved.attempts === "object" ? saved.attempts : {},
      wrong: saved.wrong && typeof saved.wrong === "object" ? saved.wrong : {},
      examHistory: Array.isArray(saved.examHistory) ? saved.examHistory.slice(0, 10) : [],
      selectedTopic: TOPICS.some(t => t.id === saved.selectedTopic) ? saved.selectedTopic : base.selectedTopic,
      sprintFilter: saved.sprintFilter === "all" || TOPICS.some(t => t.id === saved.sprintFilter) ? saved.sprintFilter : "all",
      drafts: saved.drafts && typeof saved.drafts === "object" ? saved.drafts : {},
      pastDrafts: saved.pastDrafts && typeof saved.pastDrafts === "object" ? saved.pastDrafts : {},
      pastSeen: saved.pastSeen && typeof saved.pastSeen === "object" ? saved.pastSeen : {},
      pastMastered: saved.pastMastered && typeof saved.pastMastered === "object" ? saved.pastMastered : {},
      pastWrong: saved.pastWrong && typeof saved.pastWrong === "object" ? saved.pastWrong : {}
    };
  } catch (error) {
    console.warn("读取本地学习记录失败，将使用新记录。", error);
    return base;
  }
}

let state = loadState();
let currentView = "past";
const feedback = {};
const ui = {
  sprintCurrent: null,
  sprintPastSection: "all",
  exam: null,
  pastPaperId: null,
  pastQuestionId: null,
  pastRevealed: new Set(),
  pastGrades: {},
  baseGrades: {},
  pastTrackFilter: "all",
  pastYearFilter: "all",
  pastExamFilter: "all",
  pastSearch: ""
};
let toastTimer = null;
let examTimerId = null;

const topicMap = new Map(TOPICS.map(topic => [topic.id, topic]));
const questionMap = new Map(QUESTIONS.map(question => [question.id, question]));
const topicQuestions = new Map(TOPICS.map(topic => [
  topic.id,
  QUESTIONS.filter(question => question.topic === topic.id)
]));

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function richText(value) {
  return escapeHTML(value).replace(/\[\[([^\]]+)\]\]/g, "<code>$1</code>");
}

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("保存本地学习记录失败。", error);
    showToast("浏览器无法保存本次记录，请检查隐私模式或存储空间。");
  }
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeAnswer(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[“”"'‘’]/g, "")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/，/g, ",")
    .replace(/；/g, ";")
    .replace(/：/g, ":")
    .replace(/\s+/g, "");
}

function isFillCorrect(question, value) {
  const normalized = normalizeAnswer(value);
  return normalized !== "" && (question.accept || []).some(item => normalizeAnswer(item) === normalized);
}

function typeLabel(type) {
  return { choice: "选择题", fill: "填空题", code: "编程题" }[type] || type;
}

function typeTone(type) {
  return { choice: "violet", fill: "teal", code: "amber" }[type] || "";
}

function topicProgress(topicId) {
  const items = topicQuestions.get(topicId) || [];
  const mastered = items.filter(question => (state.attempts[question.id]?.correct || 0) > 0).length;
  return { mastered, total: items.length, done: items.length > 0 && mastered === items.length };
}

function getStats() {
  const validIds = Object.keys(state.attempts).filter(id => questionMap.has(id));
  const attemptList = validIds.map(id => state.attempts[id]);
  const totalTries = attemptList.reduce((sum, item) => sum + (Number(item.attempts) || 0), 0);
  const totalCorrect = attemptList.reduce((sum, item) => sum + (Number(item.correct) || 0), 0);
  const masteredTopics = TOPICS.filter(topic => topicProgress(topic.id).done).length;
  const wrongCount = Object.keys(state.wrong).filter(id => questionMap.has(id)).length
    + Object.keys(state.pastWrong || {}).filter(id => pastQuestionMap.has(id)).length;
  return {
    practiced: validIds.length,
    totalTries,
    accuracy: totalTries ? Math.round((totalCorrect / totalTries) * 100) : null,
    masteredTopics,
    wrongCount
  };
}

function updateStats() {
  const stats = getStats();
  const set = (selector, value) => {
    const node = $(selector);
    if (node) node.textContent = String(value);
  };
  set("#statPracticed", stats.practiced);
  set("#statAccuracy", stats.accuracy === null ? "—" : `${stats.accuracy}%`);
  set("#attemptsNote", stats.totalTries ? `${stats.totalTries} 次作答` : "还没有作答");
  set("#statTopics", stats.masteredTopics);
  set("#statWrong", stats.wrongCount);
  set("#wrongNavCount", `${stats.wrongCount} 题待复习`);
  set("#pastStatMastered", Object.keys(state.pastMastered || {}).filter(id => pastQuestionMap.has(id)).length);
  const wrongDot = $("#wrongDot");
  if (wrongDot) wrongDot.hidden = stats.wrongCount === 0;
}

function recordAttempt(question, correct, answer) {
  const id = question.id;
  const previous = state.attempts[id] || { attempts: 0, correct: 0 };
  state.attempts[id] = {
    attempts: (Number(previous.attempts) || 0) + 1,
    correct: (Number(previous.correct) || 0) + (correct ? 1 : 0),
    lastAnswer: answer,
    lastCorrect: Boolean(correct),
    updatedAt: Date.now()
  };

  if (correct) {
    delete state.wrong[id];
  } else {
    const oldWrong = state.wrong[id] || { count: 0 };
    state.wrong[id] = {
      count: (Number(oldWrong.count) || 0) + 1,
      lastAnswer: answer,
      addedAt: oldWrong.addedAt || Date.now(),
      updatedAt: Date.now()
    };
  }
  saveState();
  updateStats();
}

function answerDisplay(question, answer) {
  if (answer === null || answer === undefined || answer === "") return "未作答";
  if (question.type === "choice") {
    const index = Number(answer);
    if (!Number.isInteger(index) || !question.options[index]) return "未作答";
    return `${String.fromCharCode(65 + index)}. ${question.options[index]}`;
  }
  return String(answer);
}

function questionHeader(question, extraHTML = "") {
  return `
    <div class="question-top">
      <span class="tag ${typeTone(question.type)}">${typeLabel(question.type)}</span>
      <span class="tag ${question.difficulty === "易错" ? "red" : question.difficulty === "进阶" ? "amber" : "green"}">${escapeHTML(question.difficulty)}</span>
      ${extraHTML}
      <span class="question-id">${question.id.toUpperCase()}</span>
    </div>`;
}

function choiceButtons(question, context, selected = null, disable = false) {
  return question.options.map((option, index) => {
    const selectedClass = selected === index ? " is-selected" : "";
    return `
      <button class="option-btn${selectedClass}" type="button"
        data-action="${context}-choice" data-q="${question.id}" data-choice="${index}"
        ${disable ? "disabled" : ""}>
        <span class="option-key">${String.fromCharCode(65 + index)}</span>
        <span>${richText(option)}</span>
        <span class="option-mark"></span>
      </button>`;
  }).join("");
}

function feedbackHTML(question, result) {
  if (!result) return "";
  const correctText = question.type === "choice"
    ? `${String.fromCharCode(65 + question.answer)}. ${escapeHTML(question.options[question.answer])}`
    : question.type === "fill"
      ? escapeHTML(question.display || question.accept[0])
      : "参考实现";
  return `
    <div class="feedback ${result.correct ? "" : "bad"}">
      <b>${result.correct ? "✓ 回答正确" : "再想一步"}</b>
      <span>${result.correct ? "" : `正确答案：<code>${correctText}</code>。`}${escapeHTML(question.explanation)}</span>
    </div>`;
}

function renderQuestion(question, context, options = {}) {
  const result = feedback[`${context}:${question.id}`] || null;
  const wrapperClass = context === "learn" ? "practice-block" : context === "wrong" ? "wrong-card" : "practice-block";
  let body = "";

  if (question.type === "choice") {
    const selected = result ? Number(result.answer) : null;
    const buttons = question.options.map((option, index) => {
      let cls = "";
      let mark = "";
      if (result) {
        if (index === question.answer) {
          cls = " is-correct";
          mark = "✓";
        } else if (index === selected && !result.correct) {
          cls = " is-wrong";
          mark = "×";
        }
      }
      return `
        <button class="option-btn${cls}" type="button"
          data-action="${context}-choice" data-q="${question.id}" data-choice="${index}"
          ${result ? "disabled" : ""}>
          <span class="option-key">${String.fromCharCode(65 + index)}</span>
          <span>${richText(option)}</span>
          <span class="option-mark">${mark}</span>
        </button>`;
    }).join("");
    body = `<div class="option-list">${buttons}</div>`;
  } else if (question.type === "fill") {
    const previousAnswer = result && !result.correct ? result.answer : "";
    body = `
      <div class="fill-row">
        <input type="text" value="${escapeHTML(previousAnswer)}" data-fill-input="${question.id}"
          aria-label="填写答案" placeholder="在这里输入答案" autocomplete="off"
          ${result ? "disabled" : ""}>
        ${result ? "" : `<button class="btn-check" type="button" data-action="${context}-fill" data-q="${question.id}">检查答案</button>`}
      </div>`;
  } else {
    const draft = state.drafts[question.id] || question.starter || "";
    body = `
      <div class="code-area">
        <textarea class="code-input" data-draft-id="${question.id}" spellcheck="false"
          aria-label="编程题作答区" placeholder="在这里写代码或先梳理思路">${escapeHTML(draft)}</textarea>
        <div class="code-actions">
          <button class="mini-btn good" type="button" data-action="${context}-code" data-q="${question.id}" data-result="good">写好了，记作掌握</button>
          <button class="mini-btn bad" type="button" data-action="${context}-code" data-q="${question.id}" data-result="review">还需复习</button>
        </div>
        <details class="solution-box" ${result ? "open" : ""}>
          <summary>查看参考代码与得分要点</summary>
          <div class="solution-body">
            <pre><code>${escapeHTML(question.solution)}</code></pre>
            <ul>${question.rubric.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
          </div>
        </details>
      </div>`;
  }

  const reason = options.reason
    ? `<div class="wrong-reason"><span>已收录 <b>${options.reason.count || 1}</b> 次</span><span>上次作答：<b>${escapeHTML(answerDisplay(question, options.reason.lastAnswer))}</b></span></div>`
    : "";
  return `
    <div class="${wrapperClass}" data-question-wrap="${question.id}">
      ${reason}
      ${questionHeader(question)}
      <p class="question-copy">${richText(question.prompt)}</p>
      ${body}
      ${feedbackHTML(question, result)}
    </div>`;
}

function submitAnswer(question, correct, answer, context, rerender) {
  recordAttempt(question, correct, answer);
  feedback[`${context}:${question.id}`] = { correct, answer };
  rerender();
  if (correct && Object.keys(state.wrong).length === 0 && context === "wrong") {
    showToast("答对了，这道题已移出错题本。");
  } else if (correct) {
    showToast("回答正确，继续保持。");
  }
}

/* ---------- 系统复习 ---------- */
function renderTopicRail() {
  const rail = $("#topicRail");
  if (!rail) return;
  rail.innerHTML = TOPICS.map((topic, index) => {
    const progress = topicProgress(topic.id);
    const active = state.selectedTopic === topic.id ? " is-active" : "";
    const done = progress.done ? " done" : "";
    return `
      <button class="topic-btn${active}${done}" type="button" data-action="select-topic" data-topic="${topic.id}">
        <span class="topic-num"><span>${String(index + 1).padStart(2, "0")}</span></span>
        <span class="topic-name">${escapeHTML(topic.title)}</span>
        <span class="topic-state" aria-label="${done ? "已掌握" : "待学习"}"></span>
      </button>`;
  }).join("");
}

const TOPIC_PAST_KEYWORDS = {
  t01: "main", t02: "sizeof", t03: "运算符", t04: "scanf", t05: "switch",
  t06: "for", t07: "循环", t08: "数组", t09: "二维数组", t10: "字符串",
  t11: "函数", t12: "递归", t13: "静态", t14: "指针", t15: "指针",
  t16: "函数指针", t17: "结构体", t18: "链表", t19: "malloc", t20: "宏",
  t21: "位", t22: "文件"
};

function renderTopicDetail() {
  const detail = $("#topicDetail");
  if (!detail) return;
  const topic = topicMap.get(state.selectedTopic) || TOPICS[0];
  const index = TOPICS.findIndex(item => item.id === topic.id);
  const progress = topicProgress(topic.id);
  const questions = topicQuestions.get(topic.id) || [];
  const practice = questions.map(question => renderQuestion(question, "learn")).join("");
  detail.innerHTML = `
    <section class="topic-hero" data-no="${String(index + 1).padStart(2, "0")}">
      <div class="topic-meta">
        <span class="tag ${topic.tone}">考点 ${String(index + 1).padStart(2, "0")} / 22</span>
        <span class="tag ${topic.level === "进阶" ? "amber" : topic.level === "高频" ? "coral" : "green"}">${escapeHTML(topic.level)}</span>
        <span class="tag ${progress.done ? "green" : ""}">${progress.done ? "已掌握 ✓" : `练习进度 ${progress.mastered}/${progress.total}`}</span>
      </div>
      <h3>${escapeHTML(topic.title)}</h3>
      <p>${escapeHTML(topic.desc)}</p>
      <button class="topic-past-link" type="button" data-action="topic-past-search" data-keyword="${escapeHTML(TOPIC_PAST_KEYWORDS[topic.id] || topic.title)}">在重邮历年真题中检索「${escapeHTML(TOPIC_PAST_KEYWORDS[topic.id] || topic.title)}」 <span aria-hidden="true">→</span></button>
    </section>

    <div class="topic-facts">
      <section class="fact-card">
        <h4><i>01</i> 必须记住</h4>
        <ul>${topic.points.map(point => `<li>${escapeHTML(point)}</li>`).join("")}</ul>
      </section>
      <section class="fact-card traps">
        <h4><i>!</i> 常见易错点</h4>
        <ul>${topic.traps.map(trap => `<li>${escapeHTML(trap)}</li>`).join("")}</ul>
      </section>
    </div>

    <section class="example-card">
      <h4><i>&lt;/&gt;</i> 看懂一个例子</h4>
      <pre><code>${escapeHTML(topic.example)}</code></pre>
      <p class="example-note">${escapeHTML(topic.exampleNote)}</p>
    </section>

    <div class="practice-title">
      <h4><i>✎</i> 随堂练习</h4>
      <span>共 ${questions.length} 题 · 答错会自动加入错题本</span>
    </div>
    <div class="practice-list">${practice}</div>`;
}

function renderLearn() {
  renderTopicRail();
  renderTopicDetail();
  updateStats();
}

function recommendTopic() {
  const candidates = TOPICS.filter(topic => !topicProgress(topic.id).done);
  if (!candidates.length) {
    showToast("22 个考点都已掌握，去做一次模拟小测吧。");
    return;
  }
  const scored = candidates.map(topic => {
    const items = topicQuestions.get(topic.id) || [];
    const tried = items.reduce((sum, q) => sum + (state.attempts[q.id]?.attempts || 0), 0);
    const correct = items.reduce((sum, q) => sum + (state.attempts[q.id]?.correct || 0), 0);
    const rate = tried ? correct / tried : -1;
    return { topic, tried, rate };
  });
  scored.sort((a, b) => {
    const aRate = a.tried ? a.rate : -1;
    const bRate = b.tried ? b.rate : -1;
    return aRate - bRate || a.tried - b.tried || TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic);
  });
  state.selectedTopic = scored[0].topic.id;
  saveState();
  renderLearn();
  const selected = $(`[data-topic="${state.selectedTopic}"]`);
  if (selected) selected.scrollIntoView({ behavior: "smooth", block: "center" });
  showToast(`建议先复习：${scored[0].topic.title}`);
}

/* ---------- 考前速刷 ---------- */
function populateSprintFilter() {
  const select = $("#sprintTopic");
  if (!select) return;
  const sections = [
    ["all", "全部重邮历年期末题"],
    ["choice", "一、单项选择题"],
    ["reading", "二、程序阅读题"],
    ["program", "三、程序设计题"],
    ["comprehensive", "四、综合题"]
  ];
  select.innerHTML = sections.map(([value, label]) => {
    const count = value === "all"
      ? CQUPT.questions.length
      : CQUPT.questions.filter(question => question.section === value).length;
    return `<option value="${value}">${escapeHTML(label)} · ${count} 题</option>`;
  }).join("");
  select.value = ui.sprintPastSection;
}

function sprintCandidates() {
  const valid = CQUPT.questions.filter(question => pastPaperMap.get(question.paperId)?.status === "ok");
  return ui.sprintPastSection === "all"
    ? valid
    : valid.filter(question => question.section === ui.sprintPastSection);
}

function pickSprintQuestion() {
  const candidates = sprintCandidates();
  if (!candidates.length) return null;
  const sorted = [...candidates].sort((a, b) => {
    const aMastered = state.pastMastered[a.id] ? 1 : 0;
    const bMastered = state.pastMastered[b.id] ? 1 : 0;
    if (aMastered !== bMastered) return aMastered - bMastered;
    const aSeen = state.pastSeen[a.id] ? 1 : 0;
    const bSeen = state.pastSeen[b.id] ? 1 : 0;
    if (aSeen !== bSeen) return aSeen - bSeen;
    const aWrong = state.pastWrong[a.id] ? 0 : 1;
    const bWrong = state.pastWrong[b.id] ? 0 : 1;
    if (aWrong !== bWrong) return aWrong - bWrong;
    return CQUPT.questions.indexOf(a) - CQUPT.questions.indexOf(b);
  });
  const pool = sorted.filter(question => question.id !== ui.sprintCurrent);
  const candidatesWithoutPriority = pool.filter(question => !state.pastMastered[question.id]);
  const chosen = candidatesWithoutPriority[0] || pool[0] || sorted[0];
  ui.sprintCurrent = chosen.id;
  ui.pastRevealed.delete(chosen.id);
  return chosen;
}

function renderSprintCard() {
  const stage = $("#sprintCard");
  if (!stage) return;
  if (!ui.sprintCurrent || !pastQuestionMap.has(ui.sprintCurrent)) pickSprintQuestion();
  const question = pastQuestionMap.get(ui.sprintCurrent);
  if (!question) {
    stage.innerHTML = `<div class="empty-card"><h3>这个范围暂时没有题目</h3></div>`;
    return;
  }
  const revealed = ui.pastRevealed.has(question.id);
  const mastered = Boolean(state.pastMastered[question.id]);
  const wrong = Boolean(state.pastWrong[question.id]);
  const contextHTML = question.context
    ? `<div class="past-context-title">⌘ 本题所属程序</div><pre class="past-code-context">${escapeHTML(question.context)}</pre>`
    : "";
  stage.innerHTML = `
    <article class="quiz-card past-sprint-card">
      <div class="past-source-label">${escapeHTML(pastSourceLabel(question))}</div>
      <div class="question-top">
        <span class="tag ${typeTonePast(question.section)}">${escapeHTML(question.kind)}</span>
        <span class="tag ${question.paperId.includes("general") ? "violet" : "teal"}">${escapeHTML(pastPaperMap.get(question.paperId).track)}</span>
        <span class="question-id">原题号 ${question.number}</span>
      </div>
      <p class="past-question-text">${escapeHTML(question.text)}</p>
      ${contextHTML}
      <div class="past-reveal-row">
        <button class="btn past-reveal-btn" type="button" data-action="past-reveal" data-qid="${question.id}">${revealed ? "收起标准答案" : "查看标准答案"}</button>
        <button class="btn past-mark-btn ${mastered ? "is-active" : ""}" type="button" data-action="past-mastered" data-qid="${question.id}">✓ ${mastered ? "已掌握" : "标记已掌握"}</button>
        <button class="btn past-wrong-btn ${wrong ? "is-active" : ""}" type="button" data-action="past-mark-wrong" data-qid="${question.id}">${wrong ? "已在错题本" : "加入错题本"}</button>
      </div>
      ${revealed ? pastAnswerHTML(question) : ""}
      <div class="quiz-foot">
        <p>${revealed ? "已显示原资料标准答案，可标记掌握或加入错题本。" : "先独立作答，再展开标准答案核对。"}</p>
        <button class="btn next-btn" type="button" data-action="sprint-next">下一道重邮真题 <span aria-hidden="true">→</span></button>
      </div>
    </article>`;
}

function renderQuestionBody(question, context, result) {
  if (question.type === "choice") {
    const selected = result ? Number(result.answer) : null;
    const buttons = question.options.map((option, index) => {
      let cls = "";
      let mark = "";
      if (result) {
        if (index === question.answer) {
          cls = " is-correct";
          mark = "✓";
        } else if (index === selected && !result.correct) {
          cls = " is-wrong";
          mark = "×";
        }
      }
      return `
        <button class="option-btn${cls}" type="button" data-action="${context}-choice"
          data-q="${question.id}" data-choice="${index}" ${result ? "disabled" : ""}>
          <span class="option-key">${String.fromCharCode(65 + index)}</span>
          <span>${richText(option)}</span>
          <span class="option-mark">${mark}</span>
        </button>`;
    }).join("");
    return `<div class="option-list">${buttons}</div>${feedbackHTML(question, result)}`;
  }
  if (question.type === "fill") {
    return `
      <div class="fill-row">
        <input type="text" value="${escapeHTML(result && !result.correct ? result.answer : "")}"
          data-fill-input="${question.id}" aria-label="填写答案" placeholder="在这里输入答案"
          autocomplete="off" ${result ? "disabled" : ""}>
        ${result ? "" : `<button class="btn-check" type="button" data-action="${context}-fill" data-q="${question.id}">检查答案</button>`}
      </div>
      ${feedbackHTML(question, result)}`;
  }
  const draft = state.drafts[question.id] || question.starter || "";
  return `
    <div class="code-area">
      <textarea class="code-input" data-draft-id="${question.id}" spellcheck="false"
        aria-label="编程题作答区" placeholder="在这里写代码或先梳理思路">${escapeHTML(draft)}</textarea>
      <div class="code-actions">
        <button class="mini-btn good" type="button" data-action="${context}-code" data-q="${question.id}" data-result="good">写好了，记作掌握</button>
        <button class="mini-btn bad" type="button" data-action="${context}-code" data-q="${question.id}" data-result="review">还需复习</button>
      </div>
      <details class="solution-box" ${result ? "open" : ""}>
        <summary>查看参考代码与得分要点</summary>
        <div class="solution-body">
          <pre><code>${escapeHTML(question.solution)}</code></pre>
          <ul>${question.rubric.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
        </div>
      </details>
      ${feedbackHTML(question, result)}
    </div>`;
}

function renderSprint() {
  updateStats();
  const validIds = new Set(CQUPT.questions.map(question => question.id));
  const seen = Object.keys(state.pastSeen || {}).filter(id => validIds.has(id)).length;
  const done = $("#sprintDone");
  const total = $("#sprintTotal");
  const bar = $("#sprintBar");
  if (done) done.textContent = seen;
  if (total) total.textContent = CQUPT.questions.length;
  if (bar) bar.style.width = `${CQUPT.questions.length ? (seen / CQUPT.questions.length) * 100 : 0}%`;
  renderSprintCard();
}

/* ---------- 错题本 ---------- */
function renderWrong() {
  const list = $("#wrongList");
  if (!list) return;
  const records = Object.entries(state.wrong)
    .filter(([id]) => questionMap.has(id))
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  const pastRecords = Object.entries(state.pastWrong || {})
    .filter(([id]) => pastQuestionMap.has(id))
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  if (!records.length && !pastRecords.length) {
    list.innerHTML = `
      <div class="empty-card">
        <div class="empty-illustration">✓</div>
        <h3>错题本现在很干净</h3>
        <p>系统练习做错会自动收录；重邮历年真题可手动加入错题。标记掌握后会从这里移出。</p>
        <button class="btn btn-primary" type="button" data-goto="past">去做重邮历年真题</button>
      </div>`;
    return;
  }
  const baseCards = records.map(([id, reason]) => {
    const question = questionMap.get(id);
    const context = "wrong";
    return `
      <article class="wrong-card" data-question-wrap="${id}">
        <div class="wrong-reason">
          <span>已收录 <b>${Number(reason.count) || 1}</b> 次</span>
          <span>上次作答：<b>${escapeHTML(answerDisplay(question, reason.lastAnswer))}</b></span>
          <span>答对后自动移出</span>
        </div>
        ${questionHeader(question, `<span class="tag ${topicMap.get(question.topic).tone}">${escapeHTML(topicMap.get(question.topic).title)}</span>`)}
        <p class="question-copy">${richText(question.prompt)}</p>
        ${renderQuestionBody(question, context, feedback[`${context}:${id}`] || null)}
      </article>`;
  }).join("");
  const baseHTML = records.length
    ? `<div class="past-wrong-group-title base-wrong-group">基础考点练习错题</div>${baseCards}`
    : "";
  const pastHTML = pastRecords.length ? `
    <div class="past-wrong-group-title">重邮历年期末错题</div>
    ${pastRecords.map(([id, reason]) => {
      const question = pastQuestionMap.get(id);
      const revealed = ui.pastRevealed.has(id);
      const context = question.context ? `
        <details class="solution-box past-wrong-context">
          <summary>查看本题所属程序</summary>
          <div class="solution-body"><pre><code>${escapeHTML(question.context)}</code></pre></div>
        </details>` : "";
      return `
        <article class="wrong-card past-wrong-card" data-past-wrong="${id}">
          <div class="wrong-reason">
            <span>收录时间：${escapeHTML(historyTime(reason.updatedAt || Date.now()))}</span>
            <span>标记“已掌握”后自动移出</span>
          </div>
          <div class="past-source-label">${escapeHTML(pastSourceLabel(question))}</div>
          <p class="past-question-text">${escapeHTML(question.text)}</p>
          ${context}
          <div class="past-reveal-row">
            <button class="btn past-reveal-btn" type="button" data-action="past-wrong-reveal" data-qid="${id}">${revealed ? "收起标准答案" : "查看标准答案"}</button>
            <button class="btn past-mark-btn" type="button" data-action="past-mastered" data-qid="${id}">✓ 已掌握，移出错题本</button>
          </div>
          ${revealed ? pastAnswerHTML(question, true) : ""}
        </article>`;
    }).join("")}` : "";
  list.innerHTML = pastHTML + baseHTML;
}

/* ---------- 重庆邮电大学历年期末 ---------- */
const PAST_SECTION_NAMES = {
  choice: "一、单项选择题",
  reading: "二、程序阅读题",
  program: "三、程序设计题",
  comprehensive: "四、综合题"
};

const PAST_SECTION_ORDER = ["choice", "reading", "program", "comprehensive"];

function typeTonePast(section) {
  return { choice: "violet", reading: "teal", program: "amber", comprehensive: "coral" }[section] || "";
}

const C_GRADER_APIS = [
  "printf", "scanf", "puts", "gets", "putchar", "getchar", "fgets", "fputs",
  "fgetc", "fputc", "fprintf", "fscanf", "fopen", "fclose", "malloc", "calloc",
  "realloc", "free", "strlen", "strcpy", "strncpy", "strcmp", "strcat", "sprintf",
  "sqrt", "fabs", "pow", "abs", "toupper", "tolower", "perror", "exit"
];

function stripCNoise(code) {
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
}

function cBalanceReport(cleanCode) {
  const pairs = { "}": "{", ")": "(", "]": "[" };
  const stack = [];
  let mismatched = false;
  for (const character of cleanCode) {
    if ("{([".includes(character)) stack.push(character);
    else if ("})]".includes(character)) {
      if (stack.pop() !== pairs[character]) {
        mismatched = true;
        break;
      }
    }
  }
  return {
    braces: (cleanCode.match(/\{/g) || []).length === (cleanCode.match(/\}/g) || []).length,
    parens: (cleanCode.match(/\(/g) || []).length === (cleanCode.match(/\)/g) || []).length,
    brackets: (cleanCode.match(/\[/g) || []).length === (cleanCode.match(/\]/g) || []).length,
    properlyNested: !mismatched && stack.length === 0
  };
}

function extractCFunctions(cleanCode) {
  const functions = new Set();
  const pattern = /(?:^|[;\n{}])\s*(?:static\s+)?(?:const\s+)?(?:unsigned\s+|signed\s+)?(?:struct\s+\w+|[A-Za-z_]\w*)\s*\**\s*([A-Za-z_]\w*)\s*\([^;{}]*\)\s*\{/g;
  let match;
  while ((match = pattern.exec(cleanCode))) {
    if (!["if", "for", "while", "switch", "else", "do"].includes(match[1])) functions.add(match[1]);
  }
  return functions;
}

function gradeCSubmission(code, reference) {
  const source = String(code || "");
  const cleanCode = stripCNoise(source);
  const ref = String(reference || "");
  if (!ref.trim()) {
    return {
      available: false,
      score: null,
      label: "暂无参考答案",
      items: [{ status: "warn", title: "本题无法进行参考式预批改", detail: "原始资料没有提供可提取的参考代码，已保存你的代码草稿。" }]
    };
  }
  if (!source.trim()) {
    return {
      available: true,
      score: 0,
      label: "等待输入代码",
      items: [{ status: "fail", title: "尚未填写代码", detail: "先在代码编辑区完成程序，再点击智能批改。" }]
    };
  }

  const refClean = stripCNoise(ref);
  const items = [];
  let score = 0;
  const addItem = (status, title, detail, points = 0) => {
    items.push({ status, title, detail });
    score += points;
  };

  const substantial = cleanCode.length >= 30 && /[;{}]/.test(cleanCode);
  addItem(
    substantial ? "pass" : "fail",
    substantial ? "已检测到完整代码片段" : "代码内容过短",
    substantial ? "代码长度和基础语句结构达到检查要求。" : "当前内容不足以形成可批改的 C 程序。",
    substantial ? 10 : 0
  );

  const balance = cBalanceReport(cleanCode);
  const balanceScore = (balance.braces && balance.properlyNested ? 10 : 0)
    + (balance.parens && balance.properlyNested ? 6 : 0)
    + (balance.brackets && balance.properlyNested ? 4 : 0);
  const balanceOk = balance.braces && balance.parens && balance.brackets && balance.properlyNested;
  addItem(
    balanceOk ? "pass" : "fail",
    balanceOk ? "括号与花括号配对正确" : "括号或花括号存在不配对",
    balanceOk ? "大括号、圆括号和方括号数量及嵌套层级正常。" : `大括号${balance.braces ? "正常" : "不配对"}，圆括号${balance.parens ? "正常" : "不配对"}，方括号${balance.brackets ? "正常" : "不配对"}。`,
    balanceScore
  );

  const getHeaders = value => new Set([...value.matchAll(/#\s*include\s*[<"]([^>"]+)[>"]/g)].map(match => match[1].trim()));
  const expectedHeaders = getHeaders(refClean);
  const userHeaders = getHeaders(cleanCode);
  const missingHeaders = [...expectedHeaders].filter(header => !userHeaders.has(header));
  addItem(
    missingHeaders.length ? "fail" : "pass",
    missingHeaders.length ? "头文件检查有遗漏" : "头文件检查通过",
    expectedHeaders.size
      ? (missingHeaders.length ? `参考实现使用 ${[...expectedHeaders].join("、")}；建议补充 ${missingHeaders.map(item => `#include <${item}>`).join("、")}。` : `已包含参考实现需要的头文件：${[...expectedHeaders].join("、")}。`)
      : "参考实现没有额外头文件要求。",
    missingHeaders.length ? 0 : 10
  );

  const refFunctions = extractCFunctions(refClean);
  const userFunctions = extractCFunctions(cleanCode);
  const expectsMain = refFunctions.has("main");
  const userHasMain = /\bmain\s*\(/.test(cleanCode);
  if (expectsMain) {
    addItem(
      userHasMain ? "pass" : "fail",
      userHasMain ? "已定义主函数" : "缺少 main 函数",
      userHasMain ? "检测到程序入口 main。" : "参考实现从 main 开始组织程序，建议补全主函数。",
      userHasMain ? 10 : 0
    );
  }

  const expectedFunctions = [...refFunctions].filter(name => name !== "main");
  const missingFunctions = expectedFunctions.filter(name => !userFunctions.has(name) && !new RegExp(`\\b${name}\\s*\\(`).test(cleanCode));
  addItem(
    missingFunctions.length ? "fail" : "pass",
    missingFunctions.length ? "自定义函数检查未全部通过" : "自定义函数结构检查通过",
    expectedFunctions.length
      ? (missingFunctions.length ? `参考实现包含函数 ${expectedFunctions.join("、")}，当前未检测到：${missingFunctions.join("、")}。` : `检测到参考实现要求的函数：${expectedFunctions.join("、")}。`)
      : "参考实现没有要求额外的自定义函数。",
    expectedFunctions.length ? Math.round(((expectedFunctions.length - missingFunctions.length) / expectedFunctions.length) * 20) : 20
  );

  const features = [];
  if (/\b(if|switch)\b|\?/.test(refClean)) {
    features.push({ title: "条件判断结构", ok: /\bif\b|\bswitch\b|\?/.test(cleanCode), weight: 5, detail: "使用 if、switch 或条件运算符完成分支。" });
  }
  if (/\b(for|while|do)\b/.test(refClean)) {
    const recursive = expectedFunctions.some(name => (cleanCode.match(new RegExp(`\\b${name}\\s*\\(`, "g")) || []).length >= 2);
    features.push({ title: "循环或等价迭代结构", ok: /\b(for|while|do)\b/.test(cleanCode) || recursive, weight: 5, detail: "检测到循环语句或递归迭代。" });
  } else if (expectedFunctions.some(name => (refClean.match(new RegExp(`\\b${name}\\s*\\(`, "g")) || []).length >= 2)) {
    const recursive = expectedFunctions.some(name => (cleanCode.match(new RegExp(`\\b${name}\\s*\\(`, "g")) || []).length >= 2);
    features.push({ title: "递归结构", ok: recursive, weight: 5, detail: "参考实现采用递归，当前代码需检测到函数自调用。" });
  }
  if (/\[[^\]]+\]/.test(refClean)) {
    features.push({ title: "数组结构", ok: /\[[^\]]+\]/.test(cleanCode), weight: 5, detail: "使用数组声明或下标访问。" });
  }
  if (/\b(struct|typedef)\b/.test(refClean)) {
    features.push({ title: "结构体或类型别名", ok: /\b(struct|typedef)\b/.test(cleanCode), weight: 5, detail: "使用 struct 或 typedef 组织数据。" });
  }
  if (/->/.test(refClean) || /\b(?:int|char|float|double|void|long|short)\s*\*/.test(refClean)) {
    features.push({ title: "指针或链表操作", ok: /->/.test(cleanCode) || /\b(?:int|char|float|double|void|long|short)\s*\*/.test(cleanCode), weight: 5, detail: "检测到指针声明、解引用或结构体成员访问。" });
  }
  if (features.length) {
    const passedFeatures = features.filter(item => item.ok);
    addItem(
      passedFeatures.length === features.length ? "pass" : "warn",
      `关键算法结构 ${passedFeatures.length}/${features.length}`,
      features.map(item => `${item.ok ? "✓" : "○"} ${item.title}`).join("；"),
      Math.round((passedFeatures.length / features.length) * 20)
    );
  } else {
    addItem("pass", "关键算法结构", "参考实现没有额外的固定控制结构要求。", 20);
  }

  const expectedApis = new Set(C_GRADER_APIS.filter(api => new RegExp(`\\b${api}\\s*\\(`).test(refClean)));
  const missingApis = [...expectedApis].filter(api => !new RegExp(`\\b${api}\\s*\\(`).test(cleanCode));
  addItem(
    missingApis.length ? "warn" : "pass",
    missingApis.length ? "常用库函数可继续核对" : "常用库函数使用合理",
    expectedApis.size
      ? (missingApis.length ? `参考实现使用了 ${expectedApis.size} 个标准库函数，当前未检测到：${missingApis.join("、")}。若你采用了等价写法可忽略此项。` : `检测到参考实现所需的库函数调用：${[...expectedApis].join("、")}。`)
      : "参考实现没有固定标准库调用要求。",
    expectedApis.size ? Math.round(((expectedApis.size - missingApis.length) / expectedApis.size) * 10) : 10
  );

  if (!balanceOk) score = Math.min(score, 60);
  if (!substantial) score = Math.min(score, 30);
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 85 ? "结构与参考实现高度吻合" : score >= 70 ? "主体结构较完整" : score >= 50 ? "已具备基本骨架" : "仍需补充关键结构";
  items.push({
    status: "warn",
    title: "批改边界说明",
    detail: "本结果是离线结构预批改，不是编译器或运行结果；允许等价算法和不同变量名，最终请以真实编译、测试用例和任课教师标准为准。"
  });
  return { available: true, score, label, items };
}

function renderGradePanel(grade) {
  if (!grade) return "";
  const statusIcon = status => status === "pass" ? "✓" : status === "warn" ? "!" : "×";
  return `
    <section class="static-grade-panel ${grade.available ? "" : "is-unavailable"}" aria-live="polite">
      <div class="static-grade-summary">
        <div class="static-grade-score"><strong>${grade.available ? grade.score : "—"}</strong><small>${grade.available ? "/ 100" : "参考缺失"}</small></div>
        <div><span>离线代码预批改</span><h4>${escapeHTML(grade.label)}</h4></div>
      </div>
      <div class="static-grade-list">
        ${grade.items.map(item => `
          <div class="static-grade-item ${item.status}">
            <i>${statusIcon(item.status)}</i>
            <div><b>${escapeHTML(item.title)}</b><p>${escapeHTML(item.detail)}</p></div>
          </div>`).join("")}
      </div>
    </section>`;
}

function pastSourceLabel(question) {
  const paper = pastPaperMap.get(question.paperId);
  if (!paper) return "重庆邮电大学 · 历年期末真题";
  const exam = paper.exam.replace("（原卷加密）", "");
  const section = question.section === "comprehensive" && paper.course.includes("（上）")
    ? "四、综合应用题"
    : PAST_SECTION_NAMES[question.section] || question.kind;
  return `重庆邮电大学 · ${paper.yearLabel} · ${exam} · ${section}第${question.number}题`;
}

function pastAnswerHTML(question, compact = false) {
  const paper = pastPaperMap.get(question.paperId);
  let answerText = String(question.answer || "").trim();
  let note = "";
  if (question.section === "choice" && answerText) {
    answerText = `标准答案：${answerText}`;
  } else if (question.section === "reading" && !answerText) {
    answerText = paper?.answerKeys?.reading || "";
    note = "资料中未能把本题答案单独拆分，以下展示该卷程序阅读题的标准答案页。";
  } else if (["program", "comprehensive"].includes(question.section)) {
    const specificAnswer = answerText;
    answerText = specificAnswer || paper?.answerKeys?.programming || "";
    note = specificAnswer
      ? "以下为原资料中本题对应的参考答案与评分标准。"
      : "本题未能从原答案页中可靠拆分，以下展示该卷编程题与综合题的完整参考答案。";
  }
  if (!answerText) {
    return `
      <div class="past-answer-panel">
        <div class="past-answer-head"><span>!</span><b>原资料未提供可提取的标准答案</b></div>
        <p class="past-answer-note">${question.section === "comprehensive" ? "该套补考资料只包含题目与程序判分结果，没有附带参考代码。" : "题目正文已完整保留，可以对照课程知识自行作答。"}</p>
      </div>`;
  }
  const multiline = answerText.includes("\n") || answerText.length > 180;
  const content = multiline
    ? `<pre class="past-answer-code past-answer-scroll">${escapeHTML(answerText)}</pre>`
    : `<div class="past-answer-content">${escapeHTML(answerText)}</div>`;
  return `
    <div class="past-answer-panel" data-past-answer="${question.id}">
      <div class="past-answer-head"><span>✓</span><b>${question.section === "choice" ? "标准答案" : "参考答案与评分标准"}</b></div>
      ${content}
      ${note ? `<p class="past-answer-note">${escapeHTML(note)}</p>` : ""}
    </div>`;
}

function pastPaperCounts(paper) {
  const items = pastQuestionsByPaper.get(paper.id) || [];
  return {
    total: items.length,
    choice: items.filter(item => item.section === "choice").length,
    reading: items.filter(item => item.section === "reading").length,
    program: items.filter(item => item.section === "program").length,
    comprehensive: items.filter(item => item.section === "comprehensive").length
  };
}

function renderPastPaperCards() {
  const stage = $("#pastStage");
  if (!stage) return;
  const papers = CQUPT.papers.filter(paper => {
    if (ui.pastTrackFilter !== "all" && paper.track !== ui.pastTrackFilter) return false;
    if (ui.pastYearFilter !== "all" && paper.academicYear !== ui.pastYearFilter) return false;
    if (ui.pastExamFilter !== "all" && !paper.exam.includes(ui.pastExamFilter)) return false;
    return true;
  });
  if (!papers.length) {
    stage.innerHTML = `<div class="past-empty">当前筛选条件下没有试卷，换一个学年或课程分类试试。</div>`;
    return;
  }
  stage.innerHTML = `
    <div class="past-section-head">
      <div><h2>重邮历年期末卷</h2><p>点击试卷进入逐题练习，题号与答案均按上传资料整理。</p></div>
      <span>共 ${papers.length} 套</span>
    </div>
    <div class="past-paper-grid">
      ${papers.map(paper => {
        const counts = pastPaperCounts(paper);
        const items = pastQuestionsByPaper.get(paper.id) || [];
        const seen = items.filter(item => state.pastSeen[item.id]).length;
        const mastered = items.filter(item => state.pastMastered[item.id]).length;
        const progress = counts.total ? Math.round((mastered / counts.total) * 100) : 0;
        const isGeneral = paper.track === "非计算机类";
        const unreadable = paper.status === "unreadable";
        return `
          <article class="past-paper-card ${isGeneral ? "general" : "computer"} ${unreadable ? "is-unreadable" : ""}">
            <div class="past-paper-top">
              <span class="past-paper-track">${escapeHTML(paper.track)}</span>
              <span class="past-paper-code">${escapeHTML(paper.courseCode || "CQUPT FINAL")}</span>
            </div>
            <h3>${escapeHTML(paper.exam)}</h3>
            <p class="past-paper-term">${escapeHTML(paper.yearLabel)}</p>
            <p class="past-paper-course">${escapeHTML(paper.course)}</p>
            ${unreadable ? `
              <p class="past-paper-counts"><span>${escapeHTML(paper.note || "原卷暂不可读")}</span></p>
            ` : `
              <div class="past-paper-counts">
                <span>共 ${counts.total} 题</span>
                ${counts.choice ? `<span>选择 ${counts.choice}</span>` : ""}
                ${counts.reading ? `<span>阅读 ${counts.reading}</span>` : ""}
                ${counts.program ? `<span>编程 ${counts.program}</span>` : ""}
                ${counts.comprehensive ? `<span>综合 ${counts.comprehensive}</span>` : ""}
              </div>
              <div class="past-paper-progress" style="--paper-progress:${progress}%">
                <div><span>已看 ${seen} 题</span><span>已掌握 ${mastered} / ${counts.total}</span></div>
                <i></i>
              </div>
              <button class="past-paper-open" type="button" data-action="past-open-paper" data-paper="${paper.id}">
                <span>进入逐题练习</span><span aria-hidden="true">→</span>
              </button>`}
          </article>`;
      }).join("")}
    </div>`;
}

function renderPastSearchResults() {
  const stage = $("#pastStage");
  if (!stage) return;
  const query = ui.pastSearch.trim().toLowerCase();
  const results = CQUPT.questions.filter(question => {
    const paper = pastPaperMap.get(question.paperId);
    if (!paper || paper.status !== "ok") return false;
    const haystack = `${question.text} ${question.context} ${pastSourceLabel(question)} ${paper.course}`.toLowerCase();
    return haystack.includes(query);
  }).slice(0, 80);
  stage.innerHTML = `
    <div class="past-section-head">
      <div><h2>真题搜索</h2><p>关键词“${escapeHTML(ui.pastSearch.trim())}”·最多显示前 80 条结果</p></div>
      <span>找到 ${results.length}${results.length === 80 ? "+" : ""} 题</span>
    </div>
    ${results.length ? `<div class="past-search-results">${results.map(question => `
      <article class="past-search-item">
        <div>
          <small>${escapeHTML(pastSourceLabel(question))}</small>
          <b>${escapeHTML(question.text.replace(/\s+/g, " ").slice(0, 150))}</b>
        </div>
        <button type="button" data-action="past-open-question" data-paper="${question.paperId}" data-qid="${question.id}">打开第 ${question.number} 题</button>
      </article>`).join("")}</div>` : `<div class="past-empty">没有找到包含“${escapeHTML(ui.pastSearch.trim())}”的题目，可以换一个更短的关键词。</div>`}`;
}

function renderPastWorkspace() {
  const stage = $("#pastStage");
  const paper = pastPaperMap.get(ui.pastPaperId);
  const questions = pastQuestionsByPaper.get(ui.pastPaperId) || [];
  if (!stage || !paper || paper.status !== "ok" || !questions.length) {
    ui.pastPaperId = null;
    ui.pastQuestionId = null;
    renderPastHome();
    return;
  }
  if (!questions.some(question => question.id === ui.pastQuestionId)) {
    ui.pastQuestionId = questions[0].id;
  }
  const current = pastQuestionMap.get(ui.pastQuestionId);
  const index = questions.findIndex(question => question.id === current.id);
  const revealed = ui.pastRevealed.has(current.id);
  const mastered = Boolean(state.pastMastered[current.id]);
  const wrong = Boolean(state.pastWrong[current.id]);
  const palette = PAST_SECTION_ORDER.map(section => {
    const items = questions.filter(question => question.section === section);
    if (!items.length) return "";
    return `
      <section class="past-palette-group">
        <h3>${PAST_SECTION_NAMES[section]} · ${items.length} 题</h3>
        <div class="past-palette-buttons">
          ${items.map(question => `
            <button class="past-palette-btn ${question.id === current.id ? "is-current" : ""} ${state.pastSeen[question.id] ? "is-seen" : ""} ${state.pastWrong[question.id] ? "is-wrong" : ""}"
              type="button" data-action="past-select-question" data-qid="${question.id}"
              title="${escapeHTML(pastSourceLabel(question))}">${question.number}</button>`).join("")}
        </div>
      </section>`;
  }).join("");
  const contextHTML = current.context
    ? `<div class="past-context-title">⌘ 本题所属程序</div><pre class="past-code-context">${escapeHTML(current.context)}</pre>`
    : "";
  stage.innerHTML = `
    <div class="past-workspace">
      <div class="past-workspace-head">
        <button class="past-back-btn" type="button" data-action="past-back">← 返回试卷列表</button>
        <div class="past-workspace-title">
          <small>${escapeHTML(paper.track)} · ${escapeHTML(paper.course)} · ${escapeHTML(paper.courseCode || "")}</small>
          <h2>${escapeHTML(paper.yearLabel)} · ${escapeHTML(paper.exam)}</h2>
        </div>
      </div>
      <div class="past-workspace-grid">
        <aside class="past-palette" aria-label="本卷题号">${palette}</aside>
        <article class="past-question-card">
          <div class="past-source-label" data-source-label>${escapeHTML(pastSourceLabel(current))}</div>
          <p class="past-question-text">${escapeHTML(current.text)}</p>
          ${contextHTML}
          <div class="past-reveal-row">
            <button class="btn past-reveal-btn" type="button" data-action="past-reveal" data-qid="${current.id}">${revealed ? "收起标准答案" : "查看标准答案"}</button>
            <button class="btn past-mark-btn ${mastered ? "is-active" : ""}" type="button" data-action="past-mastered" data-qid="${current.id}">✓ ${mastered ? "已掌握" : "标记已掌握"}</button>
            <button class="btn past-wrong-btn ${wrong ? "is-active" : ""}" type="button" data-action="past-mark-wrong" data-qid="${current.id}">${wrong ? "已在错题本" : "加入错题本"}</button>
          </div>
          ${revealed ? pastAnswerHTML(current) : ""}
          <div class="past-nav-row">
            <button class="btn btn-ghost" type="button" data-action="past-prev" ${index === 0 ? "disabled" : ""}>← 上一题</button>
            <span>本卷第 ${index + 1} / ${questions.length} 题 · 原题号 ${current.number}</span>
            <button class="btn btn-primary" type="button" data-action="past-next" ${index === questions.length - 1 ? "disabled" : ""}>下一题 →</button>
          </div>
        </article>
      </div>
    </div>`;
}

function renderPastHome() {
  const filters = $("#pastFilters");
  if (filters) filters.hidden = false;
  if (ui.pastSearch.trim()) renderPastSearchResults();
  else renderPastPaperCards();
}

function renderPast() {
  const sets = $("#pastStatSets");
  const questions = $("#pastStatQuestions");
  if (sets) sets.textContent = CQUPT.meta.papersTotal;
  if (questions) questions.textContent = CQUPT.meta.questionCount;
  const filters = $("#pastFilters");
  const inWorkspace = Boolean(ui.pastPaperId && pastPaperMap.get(ui.pastPaperId)?.status === "ok");
  const hero = $("#pastHero");
  const stats = $("#pastStats");
  if (hero) hero.hidden = inWorkspace;
  if (stats) stats.hidden = inWorkspace;
  if (filters) filters.hidden = inWorkspace;
  if (inWorkspace) {
    renderPastWorkspace();
  } else {
    ui.pastPaperId = null;
    renderPastHome();
  }
  updateStats();
}

function openPastPaper(paperId) {
  const paper = pastPaperMap.get(paperId);
  const questions = pastQuestionsByPaper.get(paperId) || [];
  if (!paper || paper.status !== "ok" || !questions.length) return;
  ui.pastPaperId = paperId;
  ui.pastQuestionId = questions[0].id;
  renderPast();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openPastQuestion(paperId, questionId) {
  const paper = pastPaperMap.get(paperId);
  if (!paper || paper.status !== "ok") return;
  ui.pastPaperId = paperId;
  ui.pastQuestionId = questionId;
  ui.pastRevealed.delete(questionId);
  renderPast();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectPastQuestion(questionId) {
  if (!pastQuestionsByPaper.get(ui.pastPaperId)?.some(question => question.id === questionId)) return;
  ui.pastQuestionId = questionId;
  renderPastWorkspace();
  const card = $(".past-question-card");
  if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
}

function togglePastAnswer(questionId, wrongContext = false) {
  if (!pastQuestionMap.has(questionId)) return;
  if (ui.pastRevealed.has(questionId)) {
    ui.pastRevealed.delete(questionId);
  } else {
    ui.pastRevealed.add(questionId);
    if (!state.pastSeen[questionId]) {
      state.pastSeen[questionId] = { updatedAt: Date.now() };
      saveState();
      updateStats();
    }
  }
  if (wrongContext) renderWrong();
  else if (currentView === "sprint") renderSprint();
  else renderPastWorkspace();
}

function markPastMastered(questionId) {
  const question = pastQuestionMap.get(questionId);
  if (!question) return;
  if (state.pastMastered[questionId]) {
    delete state.pastMastered[questionId];
    showToast("已取消“掌握”标记。");
  } else {
    state.pastMastered[questionId] = { updatedAt: Date.now() };
    delete state.pastWrong[questionId];
    ui.pastRevealed.add(questionId);
    showToast("已标记掌握，并从重邮错题中移出。");
  }
  saveState();
  updateStats();
  if (currentView === "wrong") renderWrong();
  else if (currentView === "sprint") renderSprintCard();
  else renderPastWorkspace();
}

function markPastWrong(questionId) {
  const question = pastQuestionMap.get(questionId);
  if (!question) return;
  if (state.pastWrong[questionId]) {
    delete state.pastWrong[questionId];
    showToast("已从错题本移除。");
  } else {
    state.pastWrong[questionId] = { updatedAt: Date.now(), paperId: question.paperId };
    delete state.pastMastered[questionId];
    showToast("已加入错题本，可在“错题回顾”中统一复习。");
  }
  saveState();
  updateStats();
  if (currentView === "wrong") renderWrong();
  else if (currentView === "sprint") renderSprintCard();
  else renderPastWorkspace();
}

/* ---------- 模拟小测 ---------- */
const EXAM_SIZE = 10;
const EXAM_SECONDS = 10 * 60;

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function historyTime(timestamp) {
  try {
    return new Date(timestamp).toLocaleString("zh-CN", {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
    });
  } catch {
    return "";
  }
}

function renderExamIntro() {
  const stage = $("#examStage");
  if (!stage) return;
  const history = state.examHistory.slice(0, 5);
  stage.innerHTML = `
    <section class="exam-intro">
      <div>
        <span class="tag violet">10 道单选 · 每题 10 分</span>
        <h2>用 10 分钟，检验 22 个考点。</h2>
        <p>每次从完整选择题库中随机抽题。开始后计时不会停止，时间到会自动交卷。</p>
        <ul class="exam-rules">
          <li><span>1</span> 共 ${EXAM_SIZE} 题，满分 100 分</li>
          <li><span>2</span> 限时 ${EXAM_SECONDS / 60} 分钟，可以提前交卷</li>
          <li><span>3</span> 未作答按错误处理，并计入错题本</li>
          <li><span>4</span> 交卷后立即查看答案、解析和得分</li>
        </ul>
        <button class="btn btn-primary" type="button" data-action="start-exam">开始模拟小测 <span aria-hidden="true">→</span></button>
      </div>
      <aside class="history-box">
        <h3>最近成绩</h3>
        ${history.length ? history.map(item => `
          <div class="history-item">
            <span class="history-score">${Number(item.score) || 0}</span>
            <div><b>${Number(item.correct) || 0} / ${Number(item.total) || EXAM_SIZE} 题正确</b><small>用时 ${formatTime(item.used || 0)}</small></div>
            <time>${escapeHTML(historyTime(item.at))}</time>
          </div>`).join("") : `<div class="history-empty">还没有小测记录。准备好后，就从第一张卷开始吧。</div>`}
      </aside>
    </section>`;
}

function startExam() {
  clearInterval(examTimerId);
  const choicePool = QUESTIONS.filter(question => question.type === "choice");
  const selected = shuffle(choicePool).slice(0, EXAM_SIZE).sort((a, b) => QUESTIONS.indexOf(a) - QUESTIONS.indexOf(b));
  ui.exam = {
    questions: selected,
    answers: {},
    total: EXAM_SECONDS,
    remaining: EXAM_SECONDS,
    startedAt: Date.now(),
    submitted: false,
    result: null
  };
  renderExam();
  examTimerId = setInterval(updateExamTimer, 500);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateExamTimer() {
  const exam = ui.exam;
  if (!exam || exam.submitted) {
    clearInterval(examTimerId);
    return;
  }
  const elapsed = Math.floor((Date.now() - exam.startedAt) / 1000);
  exam.remaining = Math.max(0, exam.total - elapsed);
  const timer = $("#examTimer");
  if (timer) {
    timer.textContent = formatTime(exam.remaining);
    timer.classList.toggle("is-urgent", exam.remaining <= 60);
  }
  if (exam.remaining <= 0) {
    if (exam.mode === "cqupt") submitCquptExam(true);
    else submitExam(true);
  }
}

function renderExamPaper() {
  const stage = $("#examStage");
  const exam = ui.exam;
  if (!stage || !exam) return;
  const answered = Object.keys(exam.answers).length;
  stage.innerHTML = `
    <div class="exam-bar">
      <div class="exam-bar-title">
        <b>模拟小测进行中 · 已答 ${answered} / ${exam.questions.length}</b>
        <small>答案只保存在当前页面，刷新会结束本次作答</small>
      </div>
      <div class="exam-controls">
        <span class="exam-timer ${exam.remaining <= 60 ? "is-urgent" : ""}" aria-label="剩余时间">
          ◷ <span id="examTimer">${formatTime(exam.remaining)}</span>
        </span>
        <button class="exam-submit" type="button" data-action="submit-exam">交卷并判分</button>
      </div>
    </div>
    <div class="exam-questions">
      ${exam.questions.map((question, number) => {
        const selected = exam.answers[question.id];
        return `
          <article class="exam-question ${selected === undefined ? "is-unanswered" : ""}" id="exam-q-${number + 1}">
            ${questionHeader(question, `<span class="tag ${topicMap.get(question.topic).tone}">${escapeHTML(topicMap.get(question.topic).title)}</span>`)}
            <p class="question-copy">${number + 1}. ${richText(question.prompt)}</p>
            <div class="option-list">
              ${question.options.map((option, index) => `
                <button class="option-btn ${selected === index ? "is-selected" : ""}" type="button"
                  data-action="exam-choice" data-q="${question.id}" data-choice="${index}">
                  <span class="option-key">${String.fromCharCode(65 + index)}</span>
                  <span>${richText(option)}</span>
                  <span class="option-mark">${selected === index ? "●" : ""}</span>
                </button>`).join("")}
            </div>
          </article>`;
      }).join("")}
    </div>
    <div class="exam-paper-end">
      <span>已答 ${answered} / ${exam.questions.length}</span>
      <button class="btn btn-primary" type="button" data-action="submit-exam">交卷并查看成绩</button>
    </div>`;
}

function submitExam(automatic = false) {
  const exam = ui.exam;
  if (!exam || exam.submitted) return;
  if (!automatic) {
    const unanswered = exam.questions.length - Object.keys(exam.answers).length;
    const prompt = unanswered > 0
      ? `还有 ${unanswered} 题未作答，未作答会按错误处理。确定现在交卷吗？`
      : "确定交卷并查看成绩吗？";
    if (!window.confirm(prompt)) return;
  }
  updateExamTimer();
  clearInterval(examTimerId);
  examTimerId = null;
  const details = exam.questions.map(question => {
    const raw = exam.answers[question.id];
    const hasAnswer = raw !== undefined;
    const selected = hasAnswer ? Number(raw) : null;
    const correct = selected === question.answer;
    recordAttempt(question, correct, hasAnswer ? selected : null);
    return { question, answer: selected, correct };
  });
  const correctCount = details.filter(item => item.correct).length;
  const score = correctCount * 10;
  const used = exam.total - exam.remaining;
  exam.submitted = true;
  exam.result = { score, correct: correctCount, total: exam.questions.length, used, automatic, details };
  state.examHistory.unshift({
    score,
    correct: correctCount,
    total: exam.questions.length,
    used,
    at: Date.now()
  });
  state.examHistory = state.examHistory.slice(0, 10);
  saveState();
  updateStats();
  renderExam();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (automatic) showToast("时间到，已自动交卷。");
}

function renderExamResult() {
  const stage = $("#examStage");
  const exam = ui.exam;
  if (!stage || !exam?.result) return;
  const result = exam.result;
  const message = result.score >= 90 ? "状态很棒，可以回归错题巩固细节。"
    : result.score >= 75 ? "基础不错，再处理几道错题就更稳了。"
      : result.score >= 60 ? "已经及格，建议按考点把失分处重新过一遍。"
        : "别着急，这正是一张很有价值的复习地图。";
  const title = result.score >= 90 ? "发挥出色！" : result.score >= 60 ? "完成一次有效检验" : "先补漏洞，再出发";
  stage.innerHTML = `
    <section class="result-card">
      <div class="result-top">
        <div class="score-ring" style="--score-angle:${result.score * 3.6}deg">
          <strong>${result.score}</strong><small>分</small>
        </div>
        <div class="result-copy">
          <span class="eyebrow">${result.automatic ? "时间到 · 自动交卷" : "本次模拟结果"}</span>
          <h2>${title}</h2>
          <p>${message}</p>
          <div class="result-stats">
            <span><b>${result.correct} / ${result.total}</b>答对题数</span>
            <span><b>${formatTime(result.used)}</b>本次用时</span>
            <span><b>${result.total - result.correct}</b>已加入错题本</span>
          </div>
        </div>
      </div>
      <div class="result-detail">
        <div class="result-detail-head">
          <h3>逐题回顾</h3>
          <div class="result-actions">
            <button class="btn btn-soft" type="button" data-goto="wrong">复习错题本</button>
            <button class="btn btn-ghost" type="button" data-action="exam-again">再来一套</button>
          </div>
        </div>
        ${result.details.map((item, index) => `
          <div class="review-item">
            <div class="question-top">
              <span class="tag ${item.correct ? "green" : "red"}">${item.correct ? "回答正确" : "需要复习"}</span>
              <span class="tag ${topicMap.get(item.question.topic).tone}">${escapeHTML(topicMap.get(item.question.topic).title)}</span>
              <span class="question-id">第 ${index + 1} 题</span>
            </div>
            <p class="question-copy">${richText(item.question.prompt)}</p>
            <div class="review-answer">
              <span class="${item.correct ? "good" : "bad"}">你的答案：${escapeHTML(answerDisplay(item.question, item.answer))}</span>
              ${item.correct ? "" : `<span class="good">正确答案：${escapeHTML(answerDisplay(item.question, item.question.answer))}</span>`}
            </div>
            <p class="review-explain">${escapeHTML(item.question.explanation)}</p>
          </div>`).join("")}
      </div>
    </section>`;
}

function renderExam() {
  if (!ui.exam) {
    renderCquptExamIntro();
  } else if (ui.exam.submitted) {
    renderCquptExamResult();
  } else {
    renderCquptExamPaper();
  }
}

function cquptExamPool() {
  return CQUPT.questions.filter(question =>
    question.section === "choice" &&
    /^[A-D]$/.test(String(question.answer || "").trim()) &&
    pastPaperMap.get(question.paperId)?.status === "ok"
  );
}

function renderCquptExamIntro() {
  const stage = $("#examStage");
  if (!stage) return;
  const history = state.examHistory.slice(0, 5);
  const poolSize = cquptExamPool().length;
  stage.innerHTML = `
    <section class="exam-intro cqupt-exam-intro">
      <div>
        <span class="tag teal">CQUPT · 重邮历年期末选择题</span>
        <h2>用 10 分钟，做 10 道重邮真题。</h2>
        <p>每次从 ${poolSize} 道重邮历年期末选择题中随机抽取。题干保留原卷内容与选项，你只需选择 A、B、C 或 D。</p>
        <ul class="exam-rules">
          <li><span>1</span> 共 ${EXAM_SIZE} 题，每题 10 分，满分 100 分</li>
          <li><span>2</span> 限时 ${EXAM_SECONDS / 60} 分钟，可以提前交卷</li>
          <li><span>3</span> 答对自动标记掌握，答错或未答自动加入重邮错题本</li>
          <li><span>4</span> 交卷后保留每题的重邮学年、学期、卷别与原题号</li>
        </ul>
        <button class="btn past-primary" type="button" data-action="start-exam">开始重邮真题小测 <span aria-hidden="true">→</span></button>
      </div>
      <aside class="history-box">
        <h3>最近成绩</h3>
        ${history.length ? history.map(item => `
          <div class="history-item">
            <span class="history-score">${Number(item.score) || 0}</span>
            <div><b>${Number(item.correct) || 0} / ${Number(item.total) || EXAM_SIZE} 题正确</b><small>用时 ${formatTime(item.used || 0)}</small></div>
            <time>${escapeHTML(historyTime(item.at))}</time>
          </div>`).join("") : `<div class="history-empty">还没有重邮真题小测记录，准备好就开始第一套。</div>`}
      </aside>
    </section>`;
}

function startCquptExam() {
  clearInterval(examTimerId);
  const selected = shuffle(cquptExamPool()).slice(0, EXAM_SIZE);
  ui.exam = {
    mode: "cqupt",
    questions: selected,
    answers: {},
    total: EXAM_SECONDS,
    remaining: EXAM_SECONDS,
    startedAt: Date.now(),
    submitted: false,
    result: null
  };
  renderExam();
  examTimerId = setInterval(updateExamTimer, 500);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderCquptExamPaper() {
  const stage = $("#examStage");
  const exam = ui.exam;
  if (!stage || !exam) return;
  const answered = Object.keys(exam.answers).length;
  stage.innerHTML = `
    <div class="exam-bar">
      <div class="exam-bar-title">
        <b>重邮真题小测进行中 · 已答 ${answered} / ${exam.questions.length}</b>
        <small>每题均来自重邮历年期末卷；刷新页面会结束本次作答</small>
      </div>
      <div class="exam-controls">
        <span class="exam-timer ${exam.remaining <= 60 ? "is-urgent" : ""}" aria-label="剩余时间">
          ◷ <span id="examTimer">${formatTime(exam.remaining)}</span>
        </span>
        <button class="exam-submit" type="button" data-action="submit-exam">交卷并判分</button>
      </div>
    </div>
    <div class="exam-questions">
      ${exam.questions.map((question, number) => {
        const selected = exam.answers[question.id];
        return `
          <article class="exam-question cqupt-exam-question ${selected === undefined ? "is-unanswered" : ""}" id="exam-q-${number + 1}">
            <div class="question-top">
              <span class="tag violet">第 ${number + 1} 题 / 共 ${exam.questions.length} 题</span>
              <span class="tag ${question.paperId.includes("general") ? "violet" : "teal"}">${escapeHTML(pastPaperMap.get(question.paperId).track)}</span>
              <span class="question-id">原卷答案 ${escapeHTML(question.answer)}</span>
            </div>
            <div class="past-source-label">${escapeHTML(pastSourceLabel(question))}</div>
            <div class="past-question-text cqupt-exam-text">${escapeHTML(question.text)}</div>
            <div class="cqupt-letter-grid" role="group" aria-label="选择答案">
              ${["A", "B", "C", "D"].map(letter => `
                <button class="cqupt-letter-btn ${selected === letter ? "is-selected" : ""}" type="button"
                  data-action="exam-choice" data-q="${question.id}" data-choice="${letter}">
                  <b>${letter}</b><span>选择 ${letter}</span>
                </button>`).join("")}
            </div>
          </article>`;
      }).join("")}
    </div>
    <div class="exam-paper-end">
      <span>已答 ${answered} / ${exam.questions.length}</span>
      <button class="btn past-primary" type="button" data-action="submit-exam">交卷并查看重邮真题成绩</button>
    </div>`;
}

function submitCquptExam(automatic = false) {
  const exam = ui.exam;
  if (!exam || exam.submitted) return;
  if (!automatic) {
    const unanswered = exam.questions.length - Object.keys(exam.answers).length;
    const prompt = unanswered > 0
      ? `还有 ${unanswered} 题未作答，未作答会加入重邮错题本。确定现在交卷吗？`
      : "确定交卷并查看重邮真题小测成绩吗？";
    if (!window.confirm(prompt)) return;
  }
  updateExamTimer();
  clearInterval(examTimerId);
  examTimerId = null;
  const now = Date.now();
  const details = exam.questions.map(question => {
    const selected = exam.answers[question.id] || null;
    const correct = selected === String(question.answer).trim();
    if (correct) {
      state.pastMastered[question.id] = { updatedAt: now };
      delete state.pastWrong[question.id];
    } else {
      state.pastWrong[question.id] = { updatedAt: now, paperId: question.paperId };
      delete state.pastMastered[question.id];
    }
    return { question, answer: selected, correct };
  });
  const correctCount = details.filter(item => item.correct).length;
  const score = correctCount * 10;
  const used = exam.total - exam.remaining;
  exam.submitted = true;
  exam.result = { score, correct: correctCount, total: exam.questions.length, used, automatic, details };
  state.examHistory.unshift({
    score, correct: correctCount, total: exam.questions.length, used, at: now
  });
  state.examHistory = state.examHistory.slice(0, 10);
  saveState();
  updateStats();
  renderExam();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (automatic) showToast("时间到，已自动交卷。");
}

function renderCquptExamResult() {
  const stage = $("#examStage");
  const exam = ui.exam;
  if (!stage || !exam?.result) return;
  const result = exam.result;
  const message = result.score >= 90 ? "重邮历年选择题掌握得很稳，可以继续回归错题和整套真题。"
    : result.score >= 75 ? "基础不错，把失分选择题加入错题本后再刷一轮。"
      : result.score >= 60 ? "已经及格，建议按错题所属学年和卷别集中复习。"
        : "先别追求速度，把错题展开标准答案后逐题弄懂。";
  const title = result.score >= 90 ? "重邮真题发挥出色！" : result.score >= 60 ? "完成一次重邮真题检验" : "先补重邮真题漏洞";
  stage.innerHTML = `
    <section class="result-card">
      <div class="result-top">
        <div class="score-ring" style="--score-angle:${result.score * 3.6}deg">
          <strong>${result.score}</strong><small>分</small>
        </div>
        <div class="result-copy">
          <span class="eyebrow">${result.automatic ? "时间到 · 自动交卷" : "重邮历年选择题小测结果"}</span>
          <h2>${title}</h2>
          <p>${message}</p>
          <div class="result-stats">
            <span><b>${result.correct} / ${result.total}</b>答对题数</span>
            <span><b>${formatTime(result.used)}</b>本次用时</span>
            <span><b>${result.total - result.correct}</b>已加入重邮错题本</span>
          </div>
        </div>
      </div>
      <div class="result-detail">
        <div class="result-detail-head">
          <h3>重邮真题逐题回顾</h3>
          <div class="result-actions">
            <button class="btn btn-soft" type="button" data-goto="wrong">复习重邮错题本</button>
            <button class="btn btn-ghost" type="button" data-action="exam-again">再测一套重邮真题</button>
          </div>
        </div>
        ${result.details.map((item, index) => `
          <div class="review-item">
            <div class="question-top">
              <span class="tag ${item.correct ? "green" : "red"}">${item.correct ? "回答正确 · 已掌握" : "答错 · 已进错题本"}</span>
              <span class="tag ${item.question.paperId.includes("general") ? "violet" : "teal"}">${escapeHTML(pastPaperMap.get(item.question.paperId).track)}</span>
              <span class="question-id">小测第 ${index + 1} 题</span>
            </div>
            <div class="past-source-label">${escapeHTML(pastSourceLabel(item.question))}</div>
            <div class="past-question-text review-past-text">${escapeHTML(item.question.text)}</div>
            <div class="review-answer">
              <span class="${item.correct ? "good" : "bad"}">你的答案：${escapeHTML(item.answer || "未作答")}</span>
              <span class="good">标准答案：${escapeHTML(item.question.answer)}</span>
            </div>
            <p class="review-explain">来源：${escapeHTML(pastSourceLabel(item.question))}</p>
          </div>`).join("")}
      </div>
    </section>`;
}

/* ---------- 导航与事件 ---------- */
const viewRenderers = {
  past: renderPast,
  learn: renderLearn,
  sprint: renderSprint,
  wrong: renderWrong,
  exam: renderExam
};

function showView(view, scroll = true) {
  if (!viewRenderers[view]) view = "past";
  currentView = view;
  $$(".view").forEach(section => {
    const visible = section.dataset.view === view;
    section.hidden = !visible;
    section.classList.toggle("is-visible", visible);
  });
  $$("[data-nav]").forEach(button => {
    if (button.classList.contains("brand")) return;
    button.classList.toggle("is-active", button.dataset.nav === view);
  });
  viewRenderers[view]();
  try {
    history.replaceState(null, "", `#${view}`);
  } catch {
    /* 本地 file:// 环境即使不允许改地址栏，也不影响页面使用。 */
  }
  if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

function rerender(context) {
  if (context === "learn") {
    renderTopicRail();
    renderTopicDetail();
  } else if (context === "sprint") {
    renderSprintCard();
  } else if (context === "wrong") {
    renderWrong();
  }
}

function handleChoice(context, button) {
  const question = questionMap.get(button.dataset.q);
  if (!question || question.type !== "choice") return;
  const choice = Number(button.dataset.choice);
  if (feedback[`${context}:${question.id}`]) return;
  const correct = choice === question.answer;
  submitAnswer(question, correct, choice, context, () => {
    rerender(context);
    if (context === "wrong" && correct) {
      const remaining = Object.keys(state.wrong).filter(id => questionMap.has(id)).length;
      if (remaining === 0) showToast("答对了，错题本已经清空。");
    }
  });
}

function handleFill(context, button) {
  const question = questionMap.get(button.dataset.q);
  if (!question || question.type !== "fill") return;
  const input = $(`[data-fill-input="${question.id}"]`, button.closest("[data-question-wrap], .quiz-card"));
  const value = input ? input.value.trim() : "";
  if (!value) {
    showToast("先填写答案，再检查。");
    if (input) input.focus();
    return;
  }
  const correct = isFillCorrect(question, value);
  submitAnswer(question, correct, value, context, () => rerender(context));
}

function handleCode(context, button) {
  const question = questionMap.get(button.dataset.q);
  if (!question || question.type !== "code") return;
  const correct = button.dataset.result === "good";
  submitAnswer(question, correct, correct ? "自评：已掌握" : "自评：还需复习", context, () => rerender(context));
}

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-nav]");
  if (nav) {
    event.preventDefault();
    showView(nav.dataset.nav);
    return;
  }
  const goto = event.target.closest("[data-goto]");
  if (goto) {
    showView(goto.dataset.goto);
    return;
  }
  if (event.target.closest("#localPill")) {
    showToast("无需登录。答题、错题和成绩只保存在这台设备的浏览器里。");
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "select-topic") {
    state.selectedTopic = button.dataset.topic;
    saveState();
    renderLearn();
  } else if (action === "recommend-topic") {
    recommendTopic();
  } else if (action === "topic-past-search") {
    const keyword = button.dataset.keyword || "";
    ui.pastSearch = keyword;
    ui.pastPaperId = null;
    ui.pastQuestionId = null;
    const searchInput = $("#pastSearch");
    if (searchInput) searchInput.value = keyword;
    showView("past");
  } else if (action === "learn-choice") {
    handleChoice("learn", button);
  } else if (action === "sprint-choice") {
    handleChoice("sprint", button);
  } else if (action === "wrong-choice") {
    handleChoice("wrong", button);
  } else if (action === "learn-fill") {
    handleFill("learn", button);
  } else if (action === "sprint-fill") {
    handleFill("sprint", button);
  } else if (action === "wrong-fill") {
    handleFill("wrong", button);
  } else if (action === "learn-code") {
    handleCode("learn", button);
  } else if (action === "sprint-code") {
    handleCode("sprint", button);
  } else if (action === "wrong-code") {
    handleCode("wrong", button);
  } else if (action === "sprint-next") {
    pickSprintQuestion();
    renderSprintCard();
  } else if (action === "clear-wrong") {
    const count = Object.keys(state.wrong).filter(id => questionMap.has(id)).length
      + Object.keys(state.pastWrong || {}).filter(id => pastQuestionMap.has(id)).length;
    if (count && window.confirm(`确定清空 ${count} 道错题吗？历史正确率会保留。`)) {
      state.wrong = {};
      state.pastWrong = {};
      saveState();
      updateStats();
      renderWrong();
      showToast("错题本已清空。");
    }
  } else if (action === "past-start") {
    const first = CQUPT.papers.find(paper => paper.status === "ok" && (pastQuestionsByPaper.get(paper.id) || []).length);
    if (first) openPastPaper(first.id);
  } else if (action === "past-random-paper") {
    const available = CQUPT.papers.filter(paper => paper.status === "ok" && (pastQuestionsByPaper.get(paper.id) || []).length);
    if (available.length) {
      const paper = available[Math.floor(Math.random() * available.length)];
      const items = pastQuestionsByPaper.get(paper.id);
      const question = items[Math.floor(Math.random() * items.length)];
      openPastQuestion(paper.id, question.id);
      showToast(`已随机打开：${paper.yearLabel} ${paper.exam}`);
    }
  } else if (action === "past-open-paper") {
    openPastPaper(button.dataset.paper);
  } else if (action === "past-open-question") {
    openPastQuestion(button.dataset.paper, button.dataset.qid);
  } else if (action === "past-back") {
    ui.pastPaperId = null;
    ui.pastQuestionId = null;
    renderPast();
  } else if (action === "past-select-question") {
    selectPastQuestion(button.dataset.qid);
  } else if (action === "past-reveal") {
    togglePastAnswer(button.dataset.qid, false);
  } else if (action === "past-wrong-reveal") {
    togglePastAnswer(button.dataset.qid, true);
  } else if (action === "past-mastered") {
    markPastMastered(button.dataset.qid);
  } else if (action === "past-mark-wrong") {
    markPastWrong(button.dataset.qid);
  } else if (action === "past-prev" || action === "past-next") {
    const items = pastQuestionsByPaper.get(ui.pastPaperId) || [];
    const index = items.findIndex(question => question.id === ui.pastQuestionId);
    const nextIndex = index + (action === "past-next" ? 1 : -1);
    if (items[nextIndex]) selectPastQuestion(items[nextIndex].id);
  } else if (action === "start-exam") {
    startCquptExam();
  } else if (action === "exam-choice") {
    if (ui.exam && !ui.exam.submitted) {
      if (ui.exam.mode === "cqupt") {
        ui.exam.answers[button.dataset.q] = button.dataset.choice;
        renderCquptExamPaper();
      } else {
        ui.exam.answers[button.dataset.q] = Number(button.dataset.choice);
        renderExamPaper();
      }
    }
  } else if (action === "submit-exam") {
    if (ui.exam?.mode === "cqupt") submitCquptExam(false);
    else submitExam(false);
  } else if (action === "exam-again") {
    ui.exam = null;
    renderExam();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

document.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  const input = event.target.closest("[data-fill-input]");
  if (!input) return;
  const wrapper = input.closest("[data-question-wrap], .quiz-card");
  if (!wrapper) return;
  const button = $("[data-action$='-fill']", wrapper);
  if (button) {
    event.preventDefault();
    button.click();
  }
});

document.addEventListener("input", event => {
  const textarea = event.target.closest("[data-draft-id]");
  if (!textarea) return;
  state.drafts[textarea.dataset.draftId] = textarea.value;
  saveState();
});

const sprintSelect = $("#sprintTopic");
if (sprintSelect) {
  sprintSelect.addEventListener("change", () => {
    ui.sprintPastSection = sprintSelect.value;
    ui.sprintCurrent = null;
    pickSprintQuestion();
    renderSprint();
  });
}

function populatePastFilters() {
  const yearSelect = $("#pastYear");
  if (!yearSelect) return;
  const years = [...new Set(CQUPT.papers.map(paper => paper.academicYear))].sort().reverse();
  yearSelect.innerHTML = `<option value="all">全部学年</option>` +
    years.map(year => `<option value="${escapeHTML(year)}">${escapeHTML(year)} 学年</option>`).join("");

  const trackSelect = $("#pastTrack");
  if (trackSelect) {
    trackSelect.addEventListener("change", () => {
      ui.pastTrackFilter = trackSelect.value;
      if (currentView === "past" && !ui.pastPaperId) renderPastHome();
    });
  }
  yearSelect.addEventListener("change", () => {
    ui.pastYearFilter = yearSelect.value;
    if (currentView === "past" && !ui.pastPaperId) renderPastHome();
  });
  const examSelect = $("#pastExam");
  if (examSelect) {
    examSelect.addEventListener("change", () => {
      ui.pastExamFilter = examSelect.value;
      if (currentView === "past" && !ui.pastPaperId) renderPastHome();
    });
  }
  const search = $("#pastSearch");
  if (search) {
    search.addEventListener("input", () => {
      ui.pastSearch = search.value;
      if (currentView === "past" && !ui.pastPaperId) renderPastHome();
    });
  }
}

function init() {
  populateSprintFilter();
  populatePastFilters();
  updateStats();
  const requested = location.hash.replace(/^#/, "");
  showView(viewRenderers[requested] ? requested : "past", false);
}

init();
