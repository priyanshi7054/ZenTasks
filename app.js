/* ZenTasks - client-side SPA using localStorage */
(() => {
  const STORAGE_KEY = 'zentasks-v1';

  // Utilities
  const $ = id => document.getElementById(id);
  const q = sel => document.querySelector(sel);
  const formatDate = (d) => {
    if (!d) return '';
    const dt = new Date(d);
    if (isNaN(dt)) return '';
    return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

  // State
  let state = {
    tasks: [],
    filter: 'all',
    sort: 'order',
    search: ''
  };

  // DOM
  const listEl = $('task-list');
  const emptyEl = $('empty');
  const modal = $('modal');
  const form = $('task-form');
  const inputs = {
    id: $('task-id'),
    title: $('title'),
    description: $('description'),
    due: $('due'),
    priority: $('priority'),
    tags: $('tags')
  };

  // Load / Save
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      state.tasks = raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to load tasks', e);
      state.tasks = [];
    }
    // normalize: ensure order exists
    state.tasks.forEach((t,i) => { if (t.order == null) t.order = i; });
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
  }

  // CRUD
  function addTask(data) {
    const task = {
      id: uid(),
      title: data.title.trim(),
      description: data.description.trim() || '',
      due: data.due || null,
      priority: data.priority || 'medium',
      tags: (data.tags || '').split(',').map(s => s.trim()).filter(Boolean),
      done: false,
      createdAt: new Date().toISOString(),
      order: state.tasks.length
    };
    state.tasks.push(task);
    save(); render();
    return task;
  }
  function updateTask(id, updates) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    Object.assign(t, updates);
    save(); render();
  }
  function deleteTask(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    // reassign order
    state.tasks.forEach((t,i) => t.order = i);
    save(); render();
  }
  function toggleDone(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    t.done = !t.done;
    save(); render();
  }

  // Render
  function getFilteredSorted() {
    const s = state.search.trim().toLowerCase();
    let tasks = state.tasks.slice();
    if (s) {
      tasks = tasks.filter(t => {
        return t.title.toLowerCase().includes(s) ||
               t.description.toLowerCase().includes(s) ||
               (t.tags && t.tags.join(' ').toLowerCase().includes(s));
      });
    }
    const todayNum = new Date().setHours(0,0,0,0);
    if (state.filter === 'active') tasks = tasks.filter(t => !t.done);
    if (state.filter === 'completed') tasks = tasks.filter(t => t.done);
    if (state.filter === 'overdue') tasks = tasks.filter(t => t.due && new Date(t.due).setHours(0,0,0,0) < todayNum && !t.done);

    if (state.sort === 'due') {
      tasks.sort((a,b) => {
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return new Date(a.due) - new Date(b.due);
      });
    } else if (state.sort === 'priority') {
      const weight = { high: 0, medium: 1, low: 2 };
      tasks.sort((a,b) => weight[a.priority] - weight[b.priority]);
    } else if (state.sort === 'created') {
      tasks.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else {
      tasks.sort((a,b) => (a.order || 0) - (b.order || 0));
    }
    return tasks;
  }

  function render() {
    const tasks = getFilteredSorted();
    listEl.innerHTML = '';
    if (tasks.length === 0) {
      emptyEl.style.display = 'block';
    } else {
      emptyEl.style.display = 'none';
      tasks.forEach(task => {
        const li = document.createElement('li');
        li.className = 'task';
        li.draggable = true;
        li.dataset.id = task.id;

        // left column
        const left = document.createElement('div');
        left.className = 'task-left';

        const check = document.createElement('button');
        check.className = 'check' + (task.done ? ' done' : '');
        check.title = task.done ? 'Mark as not done' : 'Mark as done';
        check.setAttribute('aria-pressed', String(task.done));
        check.onclick = () => toggleDone(task.id);
        check.innerHTML = task.done ? '✓' : '';

        const content = document.createElement('div');
        content.style.flex = '1';

        const titleRow = document.createElement('div');
        titleRow.className = 'title-row';

        const tspan = document.createElement('div');
        tspan.style.display = 'flex';
        tspan.style.flexDirection = 'column';

        const title = document.createElement('div');
        title.className = 'task-title';
        if (task.done) title.style.textDecoration = 'line-through';
        title.textContent = task.title;

        const desc = document.createElement('div');
        desc.className = 'task-desc';
        desc.textContent = task.description;

        tspan.appendChild(title);
        if (task.description) tspan.appendChild(desc);

        const rightMeta = document.createElement('div');
        rightMeta.style.display = 'flex';
        rightMeta.style.alignItems = 'center';
        rightMeta.style.gap = '8px';

        // priority pill
        const pr = document.createElement('div');
        pr.className = task.priority === 'high' ? 'p-high' : task.priority === 'medium' ? 'p-medium' : 'p-low';
        pr.textContent = task.priority;

        titleRow.appendChild(tspan);
        rightMeta.appendChild(pr);
        titleRow.appendChild(rightMeta);

        content.appendChild(titleRow);

        // meta row
        const meta = document.createElement('div');
        meta.className = 'meta';
        if (task.due) {
          const due = document.createElement('div');
          const isOverdue = !task.done && new Date(task.due).setHours(0,0,0,0) < new Date().setHours(0,0,0,0);
          due.textContent = 'Due: ' + formatDate(task.due) + (isOverdue ? ' • overdue' : '');
          if (isOverdue) due.style.color = 'var(--high)';
          meta.appendChild(due);
        }
        if (task.tags && task.tags.length) {
          task.tags.slice(0,5).forEach(tag => {
            const tagEl = document.createElement('div');
            tagEl.className = 'tag';
            tagEl.textContent = tag;
            meta.appendChild(tagEl);
          });
        }
        content.appendChild(meta);

        left.appendChild(check);
        left.appendChild(content);

        // actions
        const actions = document.createElement('div');
        actions.className = 'actions';

        const editBtn = document.createElement('button');
        editBtn.className = 'icon-btn';
        editBtn.title = 'Edit task';
        editBtn.innerHTML = '✎';
        editBtn.onclick = () => openModalForEdit(task.id);

        const delBtn = document.createElement('button');
        delBtn.className = 'icon-btn';
        delBtn.title = 'Delete task';
        delBtn.innerHTML = '🗑';
        delBtn.onclick = () => {
          if (confirm('Delete this task?')) deleteTask(task.id);
        };

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);

        li.appendChild(left);
        li.appendChild(actions);

        // Drag-and-drop handlers
        li.addEventListener('dragstart', (e) => {
          li.classList.add('dragging');
          e.dataTransfer.setData('text/plain', task.id);
        });
        li.addEventListener('dragend', () => {
          li.classList.remove('dragging');
        });

        listEl.appendChild(li);
      });
    }
    // attach dragover to list for reorder
    enableDragReorder();
  }

  // Drag reorder implementation
  function enableDragReorder() {
    let draggingEl = null;
    listEl.ondragstart = (e) => {
      const id = e.dataTransfer.getData('text/plain');
      draggingEl = listEl.querySelector(`[data-id="${id}"]`);
    };
    listEl.ondragover = (e) => {
      e.preventDefault();
      const after = getDragAfterElement(listEl, e.clientY);
      const dragging = listEl.querySelector('.dragging');
      if (!dragging) return;
      if (after == null) listEl.appendChild(dragging);
      else listEl.insertBefore(dragging, after);
    };
    listEl.ondrop = () => {
      // update order by DOM position
      const ids = Array.from(listEl.children).map(li => li.dataset.id);
      state.tasks.sort((a,b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      state.tasks.forEach((t,i) => t.order = i);
      save();
      render();
    };
  }
  function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.task:not(.dragging)')];
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height/2;
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  // Modal handling
  function openModalForNew() {
    modal.classList.remove('hidden');
    $('modal-title').textContent = 'New Task';
    form.reset();
    inputs.id.value = '';
    inputs.priority.value = 'medium';
    inputs.title.focus();
  }
  function openModalForEdit(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    modal.classList.remove('hidden');
    $('modal-title').textContent = 'Edit Task';
    inputs.id.value = t.id;
    inputs.title.value = t.title;
    inputs.description.value = t.description || '';
    inputs.due.value = t.due ? t.due.slice(0,10) : '';
    inputs.priority.value = t.priority || 'medium';
    inputs.tags.value = (t.tags || []).join(', ');
    inputs.title.focus();
  }
  function closeModal() {
    modal.classList.add('hidden');
  }

  // Wire up events
  function bind() {
    $('btn-add').onclick = openModalForNew;
    $('btn-cancel').onclick = closeModal;

    form.onsubmit = (e) => {
      e.preventDefault();
      const data = {
        title: inputs.title.value,
        description: inputs.description.value,
        due: inputs.due.value || null,
        priority: inputs.priority.value,
        tags: inputs.tags.value
      };
      const id = inputs.id.value;
      if (id) updateTask(id, {...data});
      else addTask(data);
      closeModal();
    };

    // search
    $('search').addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
    });

    // filters
    document.querySelectorAll('.filter').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter').forEach(b=>b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        state.filter = e.currentTarget.dataset.filter;
        render();
      });
    });

    // sort
    $('sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      render();
    });

    // export
    $('btn-export').addEventListener('click', () => {
      const dataStr = JSON.stringify(state.tasks, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'zentasks-export.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    // import
    $('file-import').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const incoming = JSON.parse(ev.target.result);
          if (!Array.isArray(incoming)) throw new Error('Invalid format');
          // merge: skip duplicates by id; assign new id if conflict
          const existingIds = new Set(state.tasks.map(t=>t.id));
          incoming.forEach(t => {
            if (!t.id || existingIds.has(t.id)) {
              t.id = uid();
            }
            t.order = state.tasks.length;
            state.tasks.push(t);
          });
          save(); render();
          alert('Imported ' + incoming.length + ' tasks');
        } catch (err) {
          alert('Failed to import: ' + err.message);
        }
      };
      reader.readAsText(f);
      e.target.value = '';
    });

    // clear completed
    $('btn-clear-completed').addEventListener('click', () => {
      if (!confirm('Remove all completed tasks?')) return;
      state.tasks = state.tasks.filter(t => !t.done);
      state.tasks.forEach((t,i)=>t.order=i);
      save(); render();
    });

    // modal close on backdrop
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    // keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'n' && !modal.classList.contains('hidden')) return;
      if ((e.key === 'n' || (e.ctrlKey && e.key === 'n')) && !modal.classList.contains('hidden')) return;
      if (e.key === 'n' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        openModalForNew();
      }
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        $('search').focus();
      }
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeModal();
      }
    });
  }

  // start
  function start() {
    load();
    bind();
    render();
  }

  // Run
  start();

  // expose for debugging (optional)
  window.ZenTasks = {
    state,
    save,
    load
  };
})();
