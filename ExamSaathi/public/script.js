/* =====================================================================
   ExamSaathi — Fully Integrated Full-Stack Client
   (Token Auth, Server-Side Grading, Server-Side Filtering & Dashboard)
   ===================================================================== */

const TOKEN_KEY = 'examsaathi_auth_token';
let currentUser = null;
let cachedNotes = [];
let activeQuiz = null;
let quizTimerInterval = null;

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    clearSessionUI();
    throw new Error(data.error || 'Session expired. Please log in again.');
  }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ================= 1. AUTHENTICATION =================
function switchAuthTab(tab) {
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-signup').classList.toggle('active', tab === 'signup');
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('signup-form').classList.toggle('hidden', tab !== 'signup');
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('signup-error').classList.add('hidden');
}

async function handleSignup(e) {
  e.preventDefault();
  const errEl = document.getElementById('signup-error');
  errEl.classList.add('hidden');
  try {
    const { token, user } = await api('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('signup-name').value.trim(),
        email: document.getElementById('signup-email').value.trim(),
        exam: document.getElementById('signup-exam').value,
        password: document.getElementById('signup-password').value
      })
    });
    startSession(token, user);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');
  try {
    const { token, user } = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('login-email').value.trim(),
        password: document.getElementById('login-password').value
      })
    });
    startSession(token, user);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
}

async function quickDemoLogin() {
  try {
    const { token, user } = await api('/api/auth/demo', { method: 'POST' });
    startSession(token, user);
  } catch (err) {
    alert('Could not reach backend server. Make sure `npm start` is running.');
  }
}

function startSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  currentUser = user;
  showApp();
}

async function handleLogout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch (_) {}
  clearSessionUI();
}

function clearSessionUI() {
  clearInterval(quizTimerInterval);
  activeQuiz = null;
  localStorage.removeItem(TOKEN_KEY);
  currentUser = null;
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('auth-view').classList.remove('hidden');
}

function showApp() {
  document.getElementById('auth-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  document.getElementById('nav-user-name').textContent = currentUser.name;
  document.getElementById('nav-user-exam').textContent = currentUser.exam;
  document.getElementById('dash-name').textContent = currentUser.name;
  document.getElementById('dash-exam').textContent = currentUser.exam;
  navigateTo('dashboard');
}

// ================= 2. NAVIGATION =================
function navigateTo(section) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
  document.getElementById(`section-${section}`).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === section);
  });

  if (section === 'dashboard') renderDashboard();
  if (section === 'notes') renderNotes();
  if (section === 'mock') loadAndRenderMockSelector();
  if (section === 'doubts') renderDoubts();
}

// ================= 3. DASHBOARD (SERVER-AGGREGATED) =================
async function renderDashboard() {
  try {
    const { stats, recentHistory } = await api('/api/dashboard');
    document.getElementById('stat-tests').textContent = stats.testsTaken;
    document.getElementById('stat-avg').textContent = `${stats.averageScore}%`;
    document.getElementById('stat-saved').textContent = stats.savedNotes;
    document.getElementById('stat-doubts').textContent = stats.doubtsPosted;

    const tbody = document.getElementById('history-tbody');
    if (!recentHistory.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">No mock tests taken yet. Start one from the Mock Tests tab!</td></tr>`;
      return;
    }

    tbody.innerHTML = recentHistory
      .map(h => `
        <tr>
          <td><strong>${h.exam}</strong></td>
          <td>${h.score} / ${h.total}</td>
          <td>${h.percent}%</td>
          <td>${h.date}</td>
          <td><span class="${h.percent >= 60 ? 'resolved-badge' : 'exam-badge'}">${h.percent >= 60 ? 'Passed' : 'Needs Review'}</span></td>
        </tr>
      `)
      .join('');
  } catch (err) {
    console.error(err);
  }
}

// ================= 4. EXAM NOTES (SERVER-SIDE FILTER & BOOKMARK) =================
async function toggleBookmark(noteId) {
  try {
    await api(`/api/notes/${encodeURIComponent(noteId)}/bookmark`, { method: 'POST' });
    renderNotes();
  } catch (err) {
    console.error(err);
  }
}

async function renderNotes() {
  const q = document.getElementById('notes-search').value.trim();
  const exam = document.getElementById('notes-filter-exam').value;
  const savedOnly = document.getElementById('notes-saved-only').checked;

  const params = new URLSearchParams({ exam, q, savedOnly: String(savedOnly) });
  try {
    const { notes } = await api(`/api/notes?${params.toString()}`);
    cachedNotes = notes;

    const grid = document.getElementById('notes-grid');
    if (!notes.length) {
      grid.innerHTML = `<div class="card empty-cell">No notes match your current filter.</div>`;
      return;
    }

    grid.innerHTML = notes
      .map(note => `
        <article class="note-card">
          <div>
            <div class="note-top">
              <span class="exam-badge">${note.exam}</span>
              <button class="icon-btn" onclick="toggleBookmark('${note.id}')" title="${note.isSaved ? 'Remove Bookmark' : 'Save Note'}">
                ${note.isSaved ? '★' : '☆'}
              </button>
            </div>
            <h3>${note.title}</h3>
            <p>${note.summary}</p>
          </div>
          <div class="note-footer">
            <span class="muted">${note.readTime}</span>
            <button class="btn btn-primary btn-sm" onclick="openNoteModal('${note.id}')">Read &amp; PDF</button>
          </div>
        </article>
      `)
      .join('');
  } catch (err) {
    console.error(err);
  }
}

function openNoteModal(noteId) {
  const note = cachedNotes.find(n => n.id === noteId);
  if (!note) return;
  document.getElementById('modal-note-exam').textContent = note.exam;
  document.getElementById('modal-note-title').textContent = note.title;
  document.getElementById('modal-note-body').innerHTML = note.content;
  document.getElementById('note-modal').classList.remove('hidden');
}

function closeNoteModal() {
  document.getElementById('note-modal').classList.add('hidden');
}

// ================= 5. INTERACTIVE MOCK TESTS (SERVER-SIDE GRADING) =================
async function loadAndRenderMockSelector() {
  if (activeQuiz) return;
  try {
    const { exams } = await api('/api/mock-tests');
    document.getElementById('mock-selector').classList.remove('hidden');
    document.getElementById('mock-runner').classList.add('hidden');
    document.getElementById('mock-result').classList.add('hidden');

    document.getElementById('mock-exam-cards').innerHTML = exams
      .map(item => `
        <div class="quick-card">
          <span class="exam-badge">${item.exam}</span>
          <h4 style="margin-top: 10px;">${item.exam} Practice Test</h4>
          <p>${item.questionCount} Questions • ${Math.floor(item.durationSeconds / 60)} Minutes • Server-Graded</p>
          <button class="btn btn-primary btn-sm" style="margin-top: 14px;" onclick="startMockTest('${item.exam}')">Start Test →</button>
        </div>
      `)
      .join('');
  } catch (err) {
    console.error(err);
  }
}

async function startMockTest(exam) {
  try {
    const data = await api(`/api/mock-tests/${encodeURIComponent(exam)}`);
    activeQuiz = {
      exam: data.exam,
      questions: data.questions,
      answers: new Array(data.questions.length).fill(null),
      currentIndex: 0,
      secondsLeft: data.durationSeconds
    };

    document.getElementById('mock-selector').classList.add('hidden');
    document.getElementById('mock-result').classList.add('hidden');
    document.getElementById('mock-runner').classList.remove('hidden');
    document.getElementById('quiz-exam-badge').textContent = exam;

    clearInterval(quizTimerInterval);
    updateTimerDisplay();
    quizTimerInterval = setInterval(() => {
      activeQuiz.secondsLeft--;
      updateTimerDisplay();
      if (activeQuiz.secondsLeft <= 0) submitMockTest();
    }, 1000);

    renderCurrentQuestion();
  } catch (err) {
    alert(err.message);
  }
}

function updateTimerDisplay() {
  const mins = String(Math.floor(activeQuiz.secondsLeft / 60)).padStart(2, '0');
  const secs = String(activeQuiz.secondsLeft % 60).padStart(2, '0');
  document.getElementById('quiz-timer').textContent = `⏱ ${mins}:${secs}`;
}

function renderCurrentQuestion() {
  const { questions, currentIndex, answers } = activeQuiz;
  const item = questions[currentIndex];

  document.getElementById('quiz-progress-text').textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  document.getElementById('quiz-progress-bar').style.width = `${((currentIndex + 1) / questions.length) * 100}%`;
  document.getElementById('quiz-question-text').textContent = `${currentIndex + 1}. ${item.q}`;

  document.getElementById('quiz-options').innerHTML = item.options
    .map((opt, idx) => `
      <button class="option-btn ${answers[currentIndex] === idx ? 'selected' : ''}" onclick="selectOption(${idx})">
        <strong>${String.fromCharCode(65 + idx)}.</strong> ${opt}
      </button>
    `)
    .join('');

  document.getElementById('btn-prev-q').disabled = currentIndex === 0;
  document.getElementById('btn-next-q').textContent = currentIndex === questions.length - 1 ? 'Finish & Review' : 'Next →';

  document.getElementById('quiz-palette').innerHTML = questions
    .map((_, idx) => {
      const classes = ['palette-btn'];
      if (answers[idx] !== null) classes.push('answered');
      if (idx === currentIndex) classes.push('current');
      return `<button class="${classes.join(' ')}" onclick="jumpToQuestion(${idx})">${idx + 1}</button>`;
    })
    .join('');
}

function selectOption(optIdx) {
  activeQuiz.answers[activeQuiz.currentIndex] = optIdx;
  renderCurrentQuestion();
}

function clearCurrentAnswer() {
  activeQuiz.answers[activeQuiz.currentIndex] = null;
  renderCurrentQuestion();
}

function jumpToQuestion(idx) {
  activeQuiz.currentIndex = idx;
  renderCurrentQuestion();
}

function changeQuestion(delta) {
  const next = activeQuiz.currentIndex + delta;
  if (next >= activeQuiz.questions.length) {
    submitMockTest();
    return;
  }
  if (next >= 0) {
    activeQuiz.currentIndex = next;
    renderCurrentQuestion();
  }
}

async function submitMockTest() {
  if (!activeQuiz) return;
  clearInterval(quizTimerInterval);

  const { exam, answers } = activeQuiz;
  try {
    const result = await api(`/api/mock-tests/${encodeURIComponent(exam)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers })
    });

    document.getElementById('mock-runner').classList.add('hidden');
    document.getElementById('mock-result').classList.remove('hidden');
    document.getElementById('res-title').textContent = `${exam} — Test Completed!`;
    document.getElementById('res-score').textContent = `${result.score} / ${result.total}`;
    document.getElementById('res-percent').textContent = `${result.percent}%`;
    document.getElementById('res-correct').textContent = result.score;
    document.getElementById('res-wrong').textContent = result.total - result.score;

    document.getElementById('res-answer-key').innerHTML = result.review
      .map((item, idx) => {
        const userLabel = item.userAnswer === null ? 'Not Attempted' : item.options[item.userAnswer];
        return `
          <div class="answer-card ${item.isCorrect ? 'correct' : 'wrong'}">
            <strong>Q${idx + 1}. ${item.q}</strong>
            <p style="margin-top: 8px; font-size: 0.9rem;">
              Your Answer: <strong>${userLabel}</strong> |
              Correct Answer: <strong style="color: var(--success);">${item.options[item.correctAnswer]}</strong>
            </p>
            <div class="explanation-box"><strong>Explanation:</strong> ${item.explanation}</div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    alert(err.message);
  }
  activeQuiz = null;
}

function exitMockResult() {
  loadAndRenderMockSelector();
}

// ================= 6. DOUBT SOLVING FORUM =================
function toggleDoubtForm() {
  document.getElementById('doubt-form').classList.toggle('hidden');
}

async function handlePostDoubt(e) {
  e.preventDefault();
  try {
    await api('/api/doubts', {
      method: 'POST',
      body: JSON.stringify({
        exam: document.getElementById('doubt-exam').value,
        title: document.getElementById('doubt-title').value.trim(),
        body: document.getElementById('doubt-body').value.trim()
      })
    });
    document.getElementById('doubt-form').reset();
    toggleDoubtForm();
    renderDoubts();
  } catch (err) {
    alert(err.message);
  }
}

async function upvoteDoubt(doubtId) {
  await api(`/api/doubts/${encodeURIComponent(doubtId)}/upvote`, { method: 'POST' });
  renderDoubts();
}

async function toggleResolved(doubtId) {
  await api(`/api/doubts/${encodeURIComponent(doubtId)}/resolve`, { method: 'POST' });
  renderDoubts();
}

async function deleteDoubt(doubtId) {
  if (!confirm('Delete this doubt permanently?')) return;
  await api(`/api/doubts/${encodeURIComponent(doubtId)}`, { method: 'DELETE' });
  renderDoubts();
}

async function handleAddReply(e, doubtId) {
  e.preventDefault();
  const input = document.getElementById(`reply-input-${doubtId}`);
  const text = input.value.trim();
  if (!text) return;

  await api(`/api/doubts/${encodeURIComponent(doubtId)}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text })
  });
  renderDoubts();
}

async function renderDoubts() {
  const q = document.getElementById('doubt-search').value.trim();
  const exam = document.getElementById('doubt-filter-exam').value;
  const params = new URLSearchParams({ exam, q });

  try {
    const { doubts } = await api(`/api/doubts?${params.toString()}`);
    const container = document.getElementById('doubts-list');
    if (!doubts.length) {
      container.innerHTML = `<div class="card empty-cell">No doubts found. Be the first to ask!</div>`;
      return;
    }

    container.innerHTML = doubts
      .map(d => {
        const repliesHtml = d.replies
          .map(r => `
            <div class="reply-item">
              <div class="reply-meta"><strong>${r.authorName}</strong> • ${r.time}</div>
              <div>${r.text}</div>
            </div>
          `)
          .join('');

        return `
          <article class="doubt-card">
            <div class="doubt-meta">
              <div>
                <span class="exam-badge">${d.exam}</span>
                ${d.resolved ? '<span class="resolved-badge" style="margin-left: 6px;">✓ Resolved</span>' : ''}
              </div>
              <span class="muted">Posted by <strong>${d.authorName}</strong> • ${d.createdAt}</span>
            </div>

            <h3 class="doubt-title">${d.title}</h3>
            <p class="muted">${d.body}</p>

            <div class="doubt-actions">
              <button class="btn ${d.hasUpvoted ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="upvoteDoubt('${d.id}')">
                ▲ ${d.hasUpvoted ? 'Upvoted' : 'Upvote'} (${d.upvotes})
              </button>
              ${d.isOwner ? `<button class="btn btn-outline btn-sm" onclick="toggleResolved('${d.id}')">${d.resolved ? 'Mark Unresolved' : '✓ Mark Resolved'}</button>` : ''}
              ${d.isOwner ? `<button class="btn btn-danger btn-sm" onclick="deleteDoubt('${d.id}')">Delete</button>` : ''}
            </div>

            <div class="replies-box">
              <strong style="font-size: 0.88rem;">Replies (${d.replies.length})</strong>
              <div style="margin-top: 8px;">${repliesHtml || '<p class="muted">No replies yet. Help out below!</p>'}</div>
              <form class="reply-form" onsubmit="handleAddReply(event, '${d.id}')">
                <input type="text" id="reply-input-${d.id}" placeholder="Write a helpful reply..." required />
                <button type="submit" class="btn btn-primary btn-sm">Reply</button>
              </form>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    console.error(err);
  }
}

// ================= 7. BOOTSTRAP (VERIFY SESSION WITH BACKEND) =================
(async function init() {
  if (!getToken()) return;
  try {
    const { user } = await api('/api/auth/me');
    currentUser = user;
    showApp();
  } catch (_) {
    clearSessionUI();
  }
})();
