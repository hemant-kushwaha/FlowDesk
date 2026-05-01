// ---------- STATE ----------
const State = {
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  view: 'dashboard',
  currentProject: null,
};

// ---------- API ----------
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (State.token) headers.Authorization = `Bearer ${State.token}`;
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ---------- HELPERS ----------
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '—');

// ---------- NEW LIGHT THEME ----------
const INPUT_CLS = 'w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-teal-400 outline-none';
const BTN_PRIMARY = 'px-4 py-2 rounded-lg bg-teal-500 text-white hover:bg-teal-600';
const BTN_CANCEL = 'px-4 py-2 rounded-lg border border-gray-300';
const CARD_CLS = 'bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition';
const DIVIDE_CLS = 'divide-y divide-gray-200';
const MUTED = 'text-gray-500';
const LINK_CLS = 'text-teal-600 hover:underline';
const DANGER_LINK = 'text-red-500 hover:underline';

const statusLabel = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };
const statusColor = {
  todo: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  done: 'bg-green-100 text-green-700',
};

const roleBadge = (role) =>
  role === 'admin'
    ? 'bg-teal-100 text-teal-700 px-2 py-1 rounded'
    : 'bg-gray-100 text-gray-600 px-2 py-1 rounded';

// ---------- AUTH ----------
function setAuth(token, user) {
  State.token = token;
  State.user = user;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  localStorage.clear();
  State.token = null;
  State.user = null;
  render();
}

// ---------- AUTH UI ----------
function showAuthError(msg) {
  $('#auth-error').textContent = msg || '';
}

function bindAuthScreen() {
  const tabLogin = $('#tab-login');
  const tabSignup = $('#tab-signup');
  const loginForm = $('#login-form');
  const signupForm = $('#signup-form');

  tabLogin.onclick = () => {
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
  };

  tabSignup.onclick = () => {
    signupForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  };

  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(loginForm);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: fd.get('email'),
          password: fd.get('password'),
        }),
      });
      setAuth(data.token, data.user);
      render();
    } catch (err) {
      showAuthError(err.message);
    }
  };

  signupForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(signupForm);
    try {
      const data = await api('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          email: fd.get('email'),
          password: fd.get('password'),
        }),
      });
      setAuth(data.token, data.user);
      render();
    } catch (err) {
      showAuthError(err.message);
    }
  };
}

// ---------- DASHBOARD ----------
function statCard(label, value) {
  return `
    <div class="${CARD_CLS} p-4">
      <div class="text-xs ${MUTED}">${label}</div>
      <div class="text-2xl font-bold">${value}</div>
    </div>`;
}

async function viewDashboard() {
  const main = $('#main-content');
  main.innerHTML = `<p class="${MUTED}">Loading…</p>`;

  try {
    const { counts, projectsCount } = await api('/api/dashboard');

    main.innerHTML = `
      <h2 class="text-3xl font-bold mb-6">Dashboard</h2>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        ${statCard('Projects', projectsCount)}
        ${statCard('Tasks', counts.total)}
        ${statCard('To Do', counts.todo)}
        ${statCard('Progress', counts.in_progress)}
        ${statCard('Done', counts.done)}
        ${statCard('Overdue', counts.overdue)}
      </div>
    `;
  } catch (err) {
    main.innerHTML = `<p class="text-red-500">${err.message}</p>`;
  }
}

// ---------- PROJECTS ----------
async function viewProjects() {
  const main = $('#main-content');
  main.innerHTML = `<p class="${MUTED}">Loading…</p>`;

  try {
    const { projects } = await api('/api/projects');

    main.innerHTML = `
      <div class="flex justify-between mb-4">
        <h2 class="text-2xl font-bold">Projects</h2>
        <button id="new-project-btn" class="${BTN_PRIMARY}">+ New Project</button>
      </div>

      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        ${projects.map(p => `
          <div class="${CARD_CLS} p-5 cursor-pointer project-card" data-id="${p.id}">
            <div class="flex justify-between">
              <h3 class="font-bold">${escapeHtml(p.name)}</h3>
              <span class="${roleBadge(p.role)} text-xs">${p.role}</span>
            </div>
            <p class="${MUTED} text-sm mt-2">${escapeHtml(p.description || '')}</p>
          </div>
        `).join('')}
      </div>
    `;

    $('#new-project-btn').onclick = openNewProjectModal;
    $$('.project-card').forEach(el => {
      el.onclick = () => openProject(Number(el.dataset.id));
    });

  } catch (err) {
    main.innerHTML = `<p class="text-red-500">${err.message}</p>`;
  }
}

// ---------- PROJECT ----------
async function openProject(projectId) {
  State.currentProject = projectId;

  const main = $('#main-content');
  main.innerHTML = `<p>Loading…</p>`;

  const [{ project, members }, { tasks }] = await Promise.all([
    api(`/api/projects/${projectId}`),
    api(`/api/projects/${projectId}/tasks`)
  ]);

  main.innerHTML = `
    <button id="back-btn" class="${LINK_CLS} mb-4">← Back</button>

    <h2 class="text-2xl font-bold mb-2">${escapeHtml(project.name)}</h2>
    <p class="${MUTED} mb-4">${escapeHtml(project.description || '')}</p>

    <div class="grid lg:grid-cols-3 gap-4">

      <div class="lg:col-span-2 ${CARD_CLS} p-4">
        <h3 class="font-semibold mb-3">Tasks</h3>
        ${tasks.map(t => taskRow(t)).join('')}
      </div>

      <div class="${CARD_CLS} p-4">
        <h3 class="font-semibold mb-3">Team</h3>
        ${members.map(m => `
          <div class="flex justify-between text-sm py-1">
            <span>${escapeHtml(m.name)}</span>
            <span class="${roleBadge(m.role)} text-xs">${m.role}</span>
          </div>
        `).join('')}
      </div>

    </div>
  `;

  $('#back-btn').onclick = () => {
    State.view = 'projects';
    render();
  };
}

// ---------- TASK ROW ----------
function taskRow(t) {
  return `
    <div class="${CARD_CLS} p-3 flex justify-between items-center mb-2">
      <div>
        <div class="font-medium">${escapeHtml(t.title)}</div>
        <div class="text-xs ${MUTED}">${fmtDate(t.due_date)}</div>
      </div>
      <span class="px-2 py-1 rounded ${statusColor[t.status]}">${statusLabel[t.status]}</span>
    </div>
  `;
}

// ---------- MODAL ----------
function modal(html) {
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="fixed inset-0 bg-black/40 flex items-center justify-center">
      <div class="${CARD_CLS} p-6 w-full max-w-md">${html}</div>
    </div>
  `;
  return { close: () => root.innerHTML = '' };
}

function openNewProjectModal() {
  const m = modal(`
    <h3 class="text-lg mb-3">New Project</h3>
    <form id="np-form" class="space-y-3">
      <input name="name" placeholder="Name" class="${INPUT_CLS}" />
      <textarea name="description" placeholder="Description" class="${INPUT_CLS}"></textarea>
      <div class="flex justify-end gap-2">
        <button type="button" id="np-cancel" class="${BTN_CANCEL}">Cancel</button>
        <button class="${BTN_PRIMARY}">Create</button>
      </div>
    </form>
  `);

  $('#np-cancel').onclick = m.close;

  $('#np-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);

    await api('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        name: fd.get('name'),
        description: fd.get('description'),
      }),
    });

    m.close();
    viewProjects();
  };
}

// ---------- ROUTING ----------
function render() {
  if (!State.token) {
    $('#auth-screen').classList.remove('hidden');
    $('#app-screen').classList.add('hidden');
    return;
  }

  $('#auth-screen').classList.add('hidden');
  $('#app-screen').classList.remove('hidden');
  $('#user-name').textContent = State.user.name;

  if (State.view === 'projects') viewProjects();
  else viewDashboard();
}

function bindNav() {
  $$('.nav-btn').forEach(b => {
    b.onclick = () => {
      State.view = b.dataset.view;
      render();
    };
  });
  $('#logout-btn').onclick = logout;
}

// ---------- INIT ----------
bindAuthScreen();
bindNav();
render();