    (function () {
      let msgFilter = '';
      let projectsCache = [];
      let toastTimer = null;

      function esc(s) {
        return String(s || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function toast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          el.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
        }, 2600);
      }

      async function api(url, opts = {}) {
        const { headers, ...rest } = opts;
        const res = await fetch(url, {
          credentials: 'same-origin',
          ...rest,
          headers: { 'Content-Type': 'application/json', ...(headers || {}) },
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && url !== '/api/admin/login' && url !== '/api/admin/me') {
          showLogin();
          throw new Error('Session expired. Please sign in again.');
        }
        if (!res.ok) throw new Error(data.error || 'Request failed');
        return data;
      }

      function showLogin() {
        document.getElementById('login-view').classList.remove('hidden');
        document.getElementById('dashboard-view').classList.add('hidden');
        document.getElementById('logout-btn').classList.add('hidden');
      }

      function showDashboard() {
        document.getElementById('login-view').classList.add('hidden');
        document.getElementById('dashboard-view').classList.remove('hidden');
        document.getElementById('logout-btn').classList.remove('hidden');
        loadAll();
      }

      function fmtDate(iso) {
        try {
          return new Intl.DateTimeFormat('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Kolkata',
          }).format(new Date(iso));
        } catch {
          return iso;
        }
      }

      async function loadAll() {
        await Promise.all([loadOverview(), loadMessages(), loadProjects(), loadRoadmapAndLogs(), loadTodos()]);
      }

      async function loadOverview() {
        const { overview } = await api('/api/admin/overview');
        document.getElementById('kpi-views').textContent = overview.views;
        document.getElementById('kpi-endorse').textContent = overview.endorsements;
        document.getElementById('kpi-messages').textContent = overview.messages.new;
        document.getElementById('kpi-todos').textContent = overview.todos.active;
        document.getElementById('kpi-study').textContent = overview.study.streakDays + 'd';
        document.getElementById('kpi-study-sub').textContent = overview.study.totalMinutes + ' min total';
      }

      async function loadMessages() {
        const q = msgFilter ? '?status=' + encodeURIComponent(msgFilter) : '';
        const { messages } = await api('/api/admin/messages' + q);
        const container = document.getElementById('messages-list');
        if (!messages.length) {
          container.innerHTML = '<div class="rounded-2xl bg-obsidianCard border border-white/10 p-8 text-center text-sm text-neutral-500">No messages in this view yet.</div>';
          return;
        }
        container.innerHTML = messages
          .map((m) => {
            const badge =
              m.status === 'new'
                ? 'bg-aryanSky/20 text-aryanSky'
                : m.status === 'archived'
                  ? 'bg-white/10 text-neutral-400'
                  : 'bg-emerald-500/15 text-emerald-300';
            return `
              <div class="rounded-2xl bg-obsidianCard border border-white/10 p-5 space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge}">${esc(m.status)}</span>
                      <span class="text-xs font-mono text-neutral-500">${esc(m.refCode)}</span>
                      <span class="text-xs text-neutral-500">• ${esc(fmtDate(m.createdAt))}</span>
                    </div>
                    <h3 class="text-base font-bold mt-1.5">${esc(m.name)} <span class="text-xs font-normal text-neutral-400">— ${esc(m.topic)}</span></h3>
                    ${m.email ? `<p class="text-xs text-aryanSky">${esc(m.email)}</p>` : ''}
                  </div>
                  <div class="flex flex-wrap gap-1.5 text-xs">
                    ${m.status !== 'read' ? `<button type="button" data-msg-status="read" data-id="${m.id}" class="px-3 py-1 rounded-full bg-white/10 hover:bg-emerald-500/25 transition">Mark Read</button>` : ''}
                    ${m.status !== 'archived' ? `<button type="button" data-msg-status="archived" data-id="${m.id}" class="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 transition">Archive</button>` : ''}
                    ${m.email ? `<a href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: ' + m.topic)}" class="px-3 py-1 rounded-full bg-aryanMid hover:bg-aryanSky hover:text-obsidian transition">Reply</a>` : ''}
                    <button type="button" data-msg-del="${m.id}" class="px-3 py-1 rounded-full bg-red-500/15 text-red-300 hover:bg-red-500/30 transition">Delete</button>
                  </div>
                </div>
                <p class="text-sm text-neutral-300 whitespace-pre-wrap leading-relaxed">${esc(m.message)}</p>
              </div>
            `;
          })
          .join('');
      }

      async function loadProjects() {
        const { projects } = await api('/api/admin/projects');
        projectsCache = projects;
        const container = document.getElementById('projects-list');
        container.innerHTML = projects
          .map(
            (p) => `
            <div class="rounded-2xl bg-obsidianCard border border-white/10 p-5 flex flex-col justify-between gap-4">
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase text-aryanSky">${esc(p.discipline)} • ${esc(p.badge || 'ITEM')}</span>
                  <div class="flex gap-2 text-xs">
                    <button type="button" data-proj-edit="${p.id}" class="text-neutral-300 hover:text-white">Edit</button>
                    <button type="button" data-proj-del="${p.id}" class="text-red-300 hover:text-red-200">Delete</button>
                  </div>
                </div>
                <h3 class="text-lg font-bold mt-2">${esc(p.title)}</h3>
                <p class="text-xs text-neutral-400 mt-1">${esc(p.description)}</p>
              </div>
              <div class="flex flex-wrap gap-1.5">${(p.tags || []).map((t) => `<span class="px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-neutral-300">${esc(t)}</span>`).join('')}</div>
            </div>
          `
          )
          .join('');
      }

      async function loadRoadmapAndLogs() {
        const [{ roadmap }, studyData] = await Promise.all([
          api('/api/admin/roadmap'),
          api('/api/study-logs?limit=25'),
        ]);
        const list = document.getElementById('admin-roadmap-list');
        list.innerHTML = roadmap
          .map(
            (ph) => `
            <div class="rounded-2xl bg-obsidianCard border border-white/10 p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="text-xs font-mono text-accentOrange">${esc(ph.phaseCode)}</span>
                  <h3 class="text-base font-bold">${esc(ph.title)}</h3>
                </div>
                <select data-phase-status="${ph.id}" class="px-2.5 py-1 rounded-lg bg-[#1C1C22] border border-white/15 text-xs text-white">
                  ${['ACTIVE', 'NEXT', 'CORE', 'BUILD', 'DONE'].map((st) => `<option value="${st}" ${ph.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
              </div>
              <div class="flex items-center gap-3">
                <input type="range" min="0" max="100" value="${ph.progress}" data-phase-range="${ph.id}" class="flex-1 accent-[#FF4D2A]" />
                <span data-phase-val="${ph.id}" class="text-xs font-mono w-10 text-right">${ph.progress}%</span>
                <button type="button" data-phase-save="${ph.id}" class="px-3 py-1 rounded-full bg-cream text-obsidian text-xs font-bold hover:bg-white">Save</button>
              </div>
            </div>
          `
          )
          .join('');

        const logsEl = document.getElementById('admin-study-logs');
        logsEl.innerHTML = (studyData.logs || [])
          .map(
            (l) => `
            <div class="rounded-xl bg-obsidianCard border border-white/10 p-3.5 flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-xs font-bold text-white">${esc(l.topic)} <span class="text-accentOrange font-mono">(${l.minutes}m)</span></p>
                ${l.notes ? `<p class="text-[11px] text-neutral-400 mt-0.5">${esc(l.notes)}</p>` : ''}
                <p class="text-[10px] text-neutral-500 mt-1">${esc(fmtDate(l.loggedAt))}</p>
              </div>
              <button type="button" data-log-del="${l.id}" class="text-xs text-neutral-500 hover:text-red-300">✕</button>
            </div>
          `
          )
          .join('');
      }

      async function loadTodos() {
        const { todos } = await api('/api/todos');
        const el = document.getElementById('admin-todos-list');
        if (!todos.length) {
          el.innerHTML = '<div class="rounded-2xl bg-obsidianCard border border-white/10 p-6 text-center text-xs text-neutral-500">No tasks yet.</div>';
          return;
        }
        el.innerHTML = todos
          .map(
            (t) => `
            <div class="rounded-xl bg-obsidianCard border border-white/10 px-4 py-3 flex items-center justify-between gap-3">
              <button type="button" data-todo-toggle="${t.id}" data-todo-done="${t.done}" class="flex items-center gap-3 text-left flex-1">
                <span class="${t.done ? 'w-4 h-4 rounded-full bg-emerald-500 text-obsidian flex items-center justify-center text-[10px] font-bold' : 'w-4 h-4 rounded-full border border-white/30'}">${t.done ? '✓' : ''}</span>
                <span class="text-sm ${t.done ? 'line-through text-neutral-500' : 'text-white'}">${esc(t.title)}</span>
              </button>
              <span class="px-2.5 py-0.5 rounded-full bg-white/5 text-[10px] text-neutral-400">${esc(t.category)}</span>
              <button type="button" data-todo-del="${t.id}" class="text-xs text-neutral-500 hover:text-red-300 px-1">✕</button>
            </div>
          `
          )
          .join('');
      }

      // Login & Logout
      document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('login-error');
        errEl.classList.add('hidden');
        try {
          await api('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({ key: document.getElementById('admin-key-input').value.trim() }),
          });
          document.getElementById('admin-key-input').value = '';
          showDashboard();
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        }
      });

      document.getElementById('logout-btn').addEventListener('click', async () => {
        await api('/api/admin/logout', { method: 'POST' });
        showLogin();
      });

      document.getElementById('refresh-btn').addEventListener('click', () => {
        loadAll().then(() => toast('Data refreshed'));
      });

      // Tabs
      document.querySelectorAll('.admin-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tab = btn.dataset.adminTab;
          document.querySelectorAll('.admin-tab').forEach((b) => {
            b.className = b.dataset.adminTab === tab
              ? 'admin-tab px-4 py-2 rounded-full text-xs font-semibold bg-cream text-obsidian transition'
              : 'admin-tab px-4 py-2 rounded-full text-xs font-semibold bg-white/5 text-neutral-300 hover:bg-white/10 transition';
          });
          document.querySelectorAll('.admin-pane').forEach((p) => p.classList.add('hidden'));
          document.getElementById('tab-' + tab).classList.remove('hidden');
        });
      });

      // Message filters & actions
      document.querySelectorAll('.msg-filter').forEach((btn) => {
        btn.addEventListener('click', () => {
          msgFilter = btn.dataset.msgFilter;
          document.querySelectorAll('.msg-filter').forEach((b) => {
            b.className = b.dataset.msgFilter === msgFilter
              ? 'msg-filter px-3 py-1.5 rounded-full bg-white text-obsidian font-semibold'
              : 'msg-filter px-3 py-1.5 rounded-full bg-white/5 text-neutral-300';
          });
          loadMessages();
        });
      });

      document.getElementById('messages-list').addEventListener('click', async (e) => {
        const statusBtn = e.target.closest('[data-msg-status]');
        const delBtn = e.target.closest('[data-msg-del]');
        try {
          if (statusBtn) {
            await api('/api/admin/messages/' + statusBtn.dataset.id, {
              method: 'PATCH',
              body: JSON.stringify({ status: statusBtn.dataset.msgStatus }),
            });
            await Promise.all([loadMessages(), loadOverview()]);
            toast('Message updated');
          } else if (delBtn) {
            await api('/api/admin/messages/' + delBtn.dataset.msgDel, { method: 'DELETE' });
            await Promise.all([loadMessages(), loadOverview()]);
            toast('Message deleted');
          }
        } catch (err) {
          toast(err.message);
        }
      });

      // Project form & list
      function resetProjectForm() {
        document.getElementById('proj-id').value = '';
        document.getElementById('project-form').reset();
        document.getElementById('project-form-heading').textContent = 'Add New Project';
        document.getElementById('proj-cancel-btn').classList.add('hidden');
      }

      document.getElementById('proj-cancel-btn').addEventListener('click', resetProjectForm);

      document.getElementById('project-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('proj-id').value;
        const payload = {
          discipline: document.getElementById('proj-discipline').value,
          title: document.getElementById('proj-title').value.trim(),
          badge: document.getElementById('proj-badge').value.trim(),
          subtitle: document.getElementById('proj-subtitle').value.trim(),
          description: document.getElementById('proj-desc').value.trim(),
          tags: document.getElementById('proj-tags').value,
          url: document.getElementById('proj-url').value.trim(),
          repoUrl: document.getElementById('proj-repo').value.trim(),
        };
        try {
          if (id) {
            await api('/api/admin/projects/' + id, { method: 'PATCH', body: JSON.stringify(payload) });
            toast('Project updated');
          } else {
            await api('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
            toast('Project added');
          }
          resetProjectForm();
          loadProjects();
        } catch (err) {
          toast(err.message);
        }
      });

      document.getElementById('projects-list').addEventListener('click', async (e) => {
        const editBtn = e.target.closest('[data-proj-edit]');
        const delBtn = e.target.closest('[data-proj-del]');
        if (editBtn) {
          const p = projectsCache.find((x) => String(x.id) === editBtn.dataset.projEdit);
          if (!p) return;
          document.getElementById('proj-id').value = p.id;
          document.getElementById('proj-discipline').value = p.discipline;
          document.getElementById('proj-title').value = p.title;
          document.getElementById('proj-badge').value = p.badge || '';
          document.getElementById('proj-subtitle').value = p.subtitle || '';
          document.getElementById('proj-desc').value = p.description;
          document.getElementById('proj-tags').value = (p.tags || []).join(', ');
          document.getElementById('proj-url').value = p.url || '';
          document.getElementById('proj-repo').value = p.repoUrl || '';
          document.getElementById('project-form-heading').textContent = 'Edit Project';
          document.getElementById('proj-cancel-btn').classList.remove('hidden');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (delBtn) {
          try {
            await api('/api/admin/projects/' + delBtn.dataset.projDel, { method: 'DELETE' });
            loadProjects();
            toast('Project deleted');
          } catch (err) {
            toast(err.message);
          }
        }
      });

      // Roadmap & Study logs
      document.getElementById('admin-roadmap-list').addEventListener('input', (e) => {
        if (e.target.dataset.phaseRange) {
          const id = e.target.dataset.phaseRange;
          document.querySelector(`[data-phase-val="${id}"]`).textContent = e.target.value + '%';
        }
      });

      document.getElementById('admin-roadmap-list').addEventListener('click', async (e) => {
        const saveBtn = e.target.closest('[data-phase-save]');
        if (!saveBtn) return;
        const id = saveBtn.dataset.phaseSave;
        const status = document.querySelector(`[data-phase-status="${id}"]`).value;
        const progress = Number(document.querySelector(`[data-phase-range="${id}"]`).value);
        try {
          await api('/api/admin/roadmap/' + id, {
            method: 'PATCH',
            body: JSON.stringify({ status, progress }),
          });
          toast('Roadmap updated');
        } catch (err) {
          toast(err.message);
        }
      });

      document.getElementById('study-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api('/api/admin/study-logs', {
            method: 'POST',
            body: JSON.stringify({
              topic: document.getElementById('study-topic').value.trim(),
              minutes: Number(document.getElementById('study-minutes').value),
              notes: document.getElementById('study-notes').value.trim(),
            }),
          });
          e.target.reset();
          document.getElementById('study-minutes').value = '30';
          await Promise.all([loadRoadmapAndLogs(), loadOverview()]);
          toast('Study session logged!');
        } catch (err) {
          toast(err.message);
        }
      });

      document.getElementById('admin-study-logs').addEventListener('click', async (e) => {
        const delBtn = e.target.closest('[data-log-del]');
        if (!delBtn) return;
        try {
          await api('/api/admin/study-logs/' + delBtn.dataset.logDel, { method: 'DELETE' });
          await Promise.all([loadRoadmapAndLogs(), loadOverview()]);
          toast('Log removed');
        } catch (err) {
          toast(err.message);
        }
      });

      // Todos
      document.getElementById('admin-todo-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api('/api/todos', {
            method: 'POST',
            body: JSON.stringify({
              title: document.getElementById('admin-todo-title').value.trim(),
              category: document.getElementById('admin-todo-cat').value,
            }),
          });
          e.target.reset();
          await Promise.all([loadTodos(), loadOverview()]);
          toast('Task added');
        } catch (err) {
          toast(err.message);
        }
      });

      document.getElementById('admin-clear-done').addEventListener('click', async () => {
        try {
          await api('/api/todos/completed', { method: 'DELETE' });
          await Promise.all([loadTodos(), loadOverview()]);
          toast('Completed tasks cleared');
        } catch (err) {
          toast(err.message);
        }
      });

      document.getElementById('admin-todos-list').addEventListener('click', async (e) => {
        const toggle = e.target.closest('[data-todo-toggle]');
        const del = e.target.closest('[data-todo-del]');
        try {
          if (toggle) {
            const cur = toggle.dataset.todoDone === 'true';
            await api('/api/todos/' + toggle.dataset.todoToggle, {
              method: 'PATCH',
              body: JSON.stringify({ done: !cur }),
            });
            await Promise.all([loadTodos(), loadOverview()]);
          } else if (del) {
            await api('/api/todos/' + del.dataset.todoDel, { method: 'DELETE' });
            await Promise.all([loadTodos(), loadOverview()]);
            toast('Task deleted');
          }
        } catch (err) {
          toast(err.message);
        }
      });

      // Boot check
      api('/api/admin/me')
        .then((res) => (res.authenticated ? showDashboard() : showLogin()))
        .catch(() => showLogin());
    })();
