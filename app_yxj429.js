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

function defaultState() {
  return {
    attempts: {},
    wrong: {},
    examHistory: [],
    selectedTopic: "t01",
    sprintFilter: "all",
    drafts: {}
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
      drafts: saved.drafts && typeof saved.drafts === "object" ? saved.drafts : {}
    };
  } catch (error) {
    console.warn("读取本地学习记录失败，将使用新记录。", error);
    return base;
  }
}

let state = loadState();
let currentView = "learn";
const feedback = {};
const ui = { sprintCurrent: null, exam: null };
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
  const wrongCount = Object.keys(state.wrong).filter(id => questionMap.has(id)).length;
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
  set("#sprintDone", stats.practiced);
  set("#sprintTotal", QUESTIONS.length);
  const wrongDot = $("#wrongDot");
  if (wrongDot) wrongDot.hidden = stats.wrongCount === 0;
  const bar = $("#sprintBar");
  if (bar) bar.style.width = `${Math.min(100, (stats.practiced / QUESTIONS.length) * 100)}%`;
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
  select.innerHTML = `<option value="all">全部 22 个考点</option>` + TOPICS.map((topic, index) =>
    `<option value="${topic.id}">${String(index + 1).padStart(2, "0")} · ${escapeHTML(topic.title)}</option>`
  ).join("");
  select.value = state.sprintFilter;
}

function sprintCandidates() {
  return state.sprintFilter === "all"
    ? [...QUESTIONS]
    : QUESTIONS.filter(question => question.topic === state.sprintFilter);
}

function pickSprintQuestion() {
  const candidates = sprintCandidates();
  if (!candidates.length) return null;
  const sorted = [...candidates].sort((a, b) => {
    const aa = state.attempts[a.id]?.attempts || 0;
    const bb = state.attempts[b.id]?.attempts || 0;
    if (aa !== bb) return aa - bb;
    const ac = state.attempts[a.id]?.correct || 0;
    const bc = state.attempts[b.id]?.correct || 0;
    if (ac !== bc) return ac - bc;
    return QUESTIONS.indexOf(a) - QUESTIONS.indexOf(b);
  });
  const pool = sorted.filter(question => question.id !== ui.sprintCurrent);
  const chosen = pool[0] || sorted[0];
  ui.sprintCurrent = chosen.id;
  delete feedback[`sprint:${chosen.id}`];
  return chosen;
}

function renderSprintCard() {
  const stage = $("#sprintCard");
  if (!stage) return;
  if (!ui.sprintCurrent || !questionMap.has(ui.sprintCurrent)) pickSprintQuestion();
  const question = questionMap.get(ui.sprintCurrent);
  if (!question) {
    stage.innerHTML = `<div class="empty-card"><h3>这个范围暂时没有题目</h3></div>`;
    return;
  }
  const topic = topicMap.get(question.topic);
  const result = feedback[`sprint:${question.id}`] || null;
  stage.innerHTML = `
    <article class="quiz-card">
      ${questionHeader(question, `<span class="tag ${topic.tone}">${escapeHTML(topic.title)}</span>`)}
      <p class="question-copy">${richText(question.prompt)}</p>
      ${renderQuestionBody(question, "sprint", result)}
      <div class="quiz-foot">
        <p>${result ? "已经记录本题结果，可以继续下一题。" : "先作答再看解析，学习效果更好。"}</p>
        <button class="btn next-btn" type="button" data-action="sprint-next">${result ? "下一题" : "换一题"} <span aria-hidden="true">→</span></button>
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
  renderSprintCard();
}

/* ---------- 错题本 ---------- */
function renderWrong() {
  const list = $("#wrongList");
  if (!list) return;
  const records = Object.entries(state.wrong)
    .filter(([id]) => questionMap.has(id))
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  if (!records.length) {
    list.innerHTML = `
      <div class="empty-card">
        <div class="empty-illustration">✓</div>
        <h3>错题本现在很干净</h3>
        <p>做错的题会自动出现在这里。重做后答对，它会自动移出；不需要手动整理。</p>
        <button class="btn btn-primary" type="button" data-goto="sprint">去随机速刷几题</button>
      </div>`;
    return;
  }
  list.innerHTML = records.map(([id, reason]) => {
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
  if (exam.remaining <= 0) submitExam(true);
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
    renderExamIntro();
  } else if (ui.exam.submitted) {
    renderExamResult();
  } else {
    renderExamPaper();
  }
}

/* ---------- 导航与事件 ---------- */
const viewRenderers = {
  learn: renderLearn,
  sprint: renderSprint,
  wrong: renderWrong,
  exam: renderExam
};

function showView(view, scroll = true) {
  if (!viewRenderers[view]) view = "learn";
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
    const count = Object.keys(state.wrong).filter(id => questionMap.has(id)).length;
    if (count && window.confirm(`确定清空 ${count} 道错题吗？历史正确率会保留。`)) {
      state.wrong = {};
      saveState();
      updateStats();
      renderWrong();
      showToast("错题本已清空。");
    }
  } else if (action === "start-exam") {
    startExam();
  } else if (action === "exam-choice") {
    if (ui.exam && !ui.exam.submitted) {
      ui.exam.answers[button.dataset.q] = Number(button.dataset.choice);
      renderExamPaper();
    }
  } else if (action === "submit-exam") {
    submitExam(false);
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
    state.sprintFilter = sprintSelect.value;
    ui.sprintCurrent = null;
    saveState();
    pickSprintQuestion();
    renderSprintCard();
  });
}

function init() {
  populateSprintFilter();
  updateStats();
  const requested = location.hash.replace(/^#/, "");
  showView(viewRenderers[requested] ? requested : "learn", false);
}

init();
