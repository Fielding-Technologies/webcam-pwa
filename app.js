// Fielding Tech Weather App - Mobile-first webcam grouper
const STORAGE_KEY = 'camgroups-data-v2';
const MASTER_URL = 'master-template.json';

const state = {
  groups: [],
  userGroups: [],
  currentGroupId: null,
  editingGroupId: null,
  editingCamId: null,
  publicCams: [],
  publicLoaded: false,
  masterLoaded: false
};

const CURATED_PUBLIC = [
  { name: "Buffalo Trace Distillery", url: "http://camera.buffalotrace.com/mjpg/video.mjpg", type: "mjpeg", location: "Frankfort, KY" },
  { name: "Purdue Engineering Mall", url: "http://webcam01.ecn.purdue.edu/mjpg/video.mjpg", type: "mjpeg", location: "West Lafayette, IN" },
  { name: "Heidelberg Pendulum", url: "http://pendelcam.kip.uni-heidelberg.de/mjpg/video.mjpg", type: "mjpeg", location: "Heidelberg, Germany" },
  { name: "Tampere HackLab", url: "http://tamperehacklab.tunk.org:38001/nphMotionJpeg?Resolution=640x480&Quality=Clarity", type: "mjpeg", location: "Tampere, Finland" }
];

async function loadMasterAndMerge() {
  let master = { groups: [] };
  try {
    const res = await fetch(MASTER_URL + '?t=' + Date.now());
    if (res.ok) master = await res.json();
  } catch (e) {
    console.warn('Could not load master template', e);
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state.userGroups = JSON.parse(raw);
  } catch (e) { console.warn(e); }

  const merged = (master.groups || []).map(mg => {
    const userGroup = state.userGroups.find(ug => ug.id === mg.id);
    const userCams = userGroup ? (userGroup.webcams || []).filter(c => c.source !== 'master') : [];
    const hidden = (userGroup && userGroup.hiddenIds) || [];
    const overrides = (userGroup && userGroup.overrides) || {};
    const masterCams = (mg.webcams || [])
      .filter(c => !hidden.includes(c.id))
      .map(c => overrides[c.id] ? { ...c, ...overrides[c.id], id: c.id, source: 'master' } : c);
    let webcams = [...masterCams, ...userCams];

    // Apply local sort order if present
    if (userGroup && userGroup.camOrder && userGroup.camOrder.length) {
      const orderMap = new Map(userGroup.camOrder.map((id, i) => [id, i]));
      webcams.sort((a, b) => {
        const ai = orderMap.has(a.id) ? orderMap.get(a.id) : 9999;
        const bi = orderMap.has(b.id) ? orderMap.get(b.id) : 9999;
        return ai - bi;
      });
    }

    return {
      ...mg,
      isMaster: true,
      webcams
    };
  });

  const userOnlyGroups = state.userGroups.filter(ug => !ug.isMaster && !(master.groups || []).some(mg => mg.id === ug.id));
  merged.push(...userOnlyGroups);

  state.groups = merged;
  state.masterLoaded = true;
  saveUserState();
  render();
}

function saveUserState() {
  const toSave = state.groups
    .map(g => {
      const userCams = (g.webcams || []).filter(c => c.source !== 'master');
      const userGroup = state.userGroups.find(ug => ug.id === g.id) || {};
      const hiddenIds = g.isMaster ? (userGroup.hiddenIds || []) : [];
      const overrides = g.isMaster ? (userGroup.overrides || {}) : {};
      const camOrder = (g.webcams || []).map(c => c.id);
      return {
        ...g,
        webcams: userCams,
        hiddenIds,
        overrides,
        camOrder
      };
    })
    .filter(g => g.webcams.length || g.hiddenIds?.length || Object.keys(g.overrides || {}).length || g.camOrder?.length || !g.isMaster);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  // Keep in-memory userGroups in sync
  state.userGroups = toSave;
}

function render() {
  const main = document.getElementById('main-content');
  if (state.currentGroupId) {
    renderGroupDetail(main);
  } else {
    renderGroupsList(main);
  }
}

function renderGroupsList(container) {
  if (!state.groups.length) {
    container.innerHTML = `<div class="empty-state"><p>No groups yet</p><button class="btn primary" onclick="openGroupModal()">Create your first group</button></div>`;
    return;
  }
  container.innerHTML = state.groups.map(g => `
    <div class="group-card" data-id="${g.id}">
      <h3>${escapeHtml(g.name)}</h3>
      <p>${escapeHtml(g.description || '')}</p>
      <div class="meta">${(g.webcams || []).length} cam${(g.webcams || []).length !== 1 ? 's' : ''}${g.isMaster ? ' • shared' : ''}</div>
      <div class="actions-row">
        ${g.isMaster ? '' : `<button class="small-btn" onclick="event.stopPropagation(); editGroup('${g.id}')">Edit</button>
        <button class="small-btn danger" onclick="event.stopPropagation(); deleteGroup('${g.id}')">Delete</button>`}
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.group-card').forEach(el => {
    el.addEventListener('click', () => {
      state.currentGroupId = el.dataset.id;
      render();
    });
  });
}

function renderGroupDetail(container) {
  const group = state.groups.find(g => g.id === state.currentGroupId);
  if (!group) { state.currentGroupId = null; render(); return; }

  container.innerHTML = `
    <button class="btn secondary" style="margin-bottom:1rem" onclick="state.currentGroupId=null; render()">← Back</button>
    <h2 style="margin-bottom:0.25rem">${escapeHtml(group.name)}</h2>
    <p style="color:var(--text-muted); margin-bottom:1rem">${escapeHtml(group.description || '')}</p>
    <button class="btn primary full" style="margin-bottom:1rem" onclick="openWebcamModal()">+ Add Webcam</button>
    <div id="cam-list" class="cam-list">
    ${(group.webcams || []).length ? group.webcams.map(cam => `
      <div class="cam-card" data-id="${cam.id}" draggable="true">
        <span class="drag-handle" style="cursor:grab; padding:0 0.5rem; color:#64748b">☰</span>
        <img class="cam-thumb" src="${cam.url}" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2256%22><rect fill=%22%23334155%22 width=%22100%%22 height=%22100%%22/><text x=%2240%22 y=%2232%22 fill=%22%2394a3b8%22 font-size=%2210%22 text-anchor=%22middle%22>cam</text></svg>'" alt="">
        <div style="flex:1">
          <h3>${escapeHtml(cam.name)}</h3>
        </div>
        <div class="actions-row" style="margin:0">
          <button class="small-btn" onclick="event.stopPropagation(); editCam('${cam.id}')">Edit</button>
          <button class="small-btn danger" onclick="event.stopPropagation(); deleteCam('${cam.id}')">Delete</button>
        </div>
      </div>
    `).join('') : '<div class="empty-state"><p>No webcams in this group yet</p></div>'}
    </div>
  `;

  // Click to open viewer
  container.querySelectorAll('.cam-card').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.classList.contains('drag-handle')) return;
      openViewer(group.webcams.find(c => c.id === el.dataset.id));
    });
  });

  // Drag and drop sorting
  enableDragSort(container.querySelector('#cam-list'), group);
}

function enableDragSort(listEl, group) {
  if (!listEl) return;
  let dragEl = null;

  listEl.querySelectorAll('.cam-card').forEach(card => {
    card.addEventListener('dragstart', (e) => {
      dragEl = card;
      card.style.opacity = '0.5';
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      card.style.opacity = '1';
      dragEl = null;
      // Persist new order
      const newOrder = [...listEl.querySelectorAll('.cam-card')].map(el => el.dataset.id);
      const ordered = newOrder.map(id => group.webcams.find(c => c.id === id)).filter(Boolean);
      group.webcams = ordered;
      saveUserState();
    });
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (!dragEl || dragEl === card) return;
      const rect = card.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      if (after) {
        card.after(dragEl);
      } else {
        card.before(dragEl);
      }
    });
  });
}

function editCam(id) {
  const group = state.groups.find(g => g.id === state.currentGroupId);
  const cam = group?.webcams.find(c => c.id === id);
  if (!cam) return;
  state.editingCamId = id;
  document.getElementById('cam-name').value = cam.name;
  document.getElementById('cam-url').value = cam.url;
  document.getElementById('cam-type').value = cam.type || 'auto';
  document.getElementById('add-custom-cam').textContent = 'Save Changes';
  document.getElementById('webcam-modal').classList.remove('hidden');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.tab[data-tab="url"]').classList.add('active');
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById('tab-url').classList.remove('hidden');
}

function deleteCam(id) {
  const group = state.groups.find(g => g.id === state.currentGroupId);
  if (!group) return;
  const cam = group.webcams.find(c => c.id === id);
  if (!cam) return;

  if (cam.source === 'master') {
    let userGroup = state.userGroups.find(ug => ug.id === group.id);
    if (!userGroup) {
      userGroup = { id: group.id, hiddenIds: [], overrides: {} };
      state.userGroups.push(userGroup);
    }
    userGroup.hiddenIds = userGroup.hiddenIds || [];
    if (!userGroup.hiddenIds.includes(id)) userGroup.hiddenIds.push(id);
    if (userGroup.overrides) delete userGroup.overrides[id];
  }

  group.webcams = group.webcams.filter(c => c.id !== id);
  saveUserState();
  render();
}

function openViewer(cam) {
  document.getElementById('viewer-title').textContent = cam.name;
  const content = document.getElementById('viewer-content');
  content.innerHTML = '';

  if (cam.type === 'mjpeg' || cam.type === 'snapshot') {
    const img = document.createElement('img');
    img.src = cam.url + (cam.type === 'snapshot' ? '?t=' + Date.now() : '');
    img.alt = cam.name;
    content.appendChild(img);
    if (cam.type === 'snapshot') {
      setInterval(() => { img.src = cam.url + '?t=' + Date.now(); }, 5000);
    }
  } else if (cam.type === 'hls' && window.Hls) {
    const video = document.createElement('video');
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    content.appendChild(video);
    if (Hls.isSupported()) {
      const hls = new Hls();
      hls.loadSource(cam.url);
      hls.attachMedia(video);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = cam.url;
    }
  } else if (cam.type === 'youtube') {
    const id = extractYouTubeId(cam.url);
    if (id) {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1&mute=1`;
      iframe.allow = 'autoplay; encrypted-media';
      iframe.allowFullscreen = true;
      content.appendChild(iframe);
    }
  } else {
    const iframe = document.createElement('iframe');
    iframe.src = cam.url;
    iframe.allowFullscreen = true;
    content.appendChild(iframe);
  }

  document.getElementById('viewer').classList.remove('hidden');
}

function extractYouTubeId(url) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function openGroupModal(group = null) {
  state.editingGroupId = group ? group.id : null;
  document.getElementById('group-modal-title').textContent = group ? 'Edit Group' : 'New Group';
  document.getElementById('group-name').value = group ? group.name : '';
  document.getElementById('group-desc').value = group ? (group.description || '') : '';
  document.getElementById('group-modal').classList.remove('hidden');
}

function openWebcamModal() {
  state.editingCamId = null;
  document.getElementById('cam-name').value = '';
  document.getElementById('cam-url').value = '';
  document.getElementById('add-custom-cam').textContent = 'Add to Group';
  document.getElementById('webcam-modal').classList.remove('hidden');
  loadPublicIfNeeded();
}

async function loadPublicIfNeeded() {
  if (state.publicLoaded) {
    renderPublicList();
    return;
  }
  const list = document.getElementById('public-list');
  list.innerHTML = '<p style="padding:1rem;color:var(--text-muted)">Loading public cams...</p>';

  try {
    const res = await fetch('https://raw.githubusercontent.com/william-ricchiuti/Live-Environment-Streams/main/streams.geojson');
    if (res.ok) {
      const geo = await res.json();
      const features = (geo.features || []).slice(0, 200);
      state.publicCams = features.map(f => ({
        name: f.properties?.name || f.properties?.title || 'Traffic Cam',
        url: f.properties?.url || f.properties?.stream_url,
        type: (f.properties?.url_type || 'hls').toLowerCase(),
        location: f.properties?.city || f.properties?.state || ''
      })).filter(c => c.url);
    }
  } catch (e) {
    console.warn('Could not load remote public list', e);
  }

  state.publicCams = [...CURATED_PUBLIC, ...state.publicCams];
  state.publicLoaded = true;
  renderPublicList();
}

function renderPublicList(filter = '') {
  const list = document.getElementById('public-list');
  const q = filter.toLowerCase();
  const items = state.publicCams.filter(c =>
    !q || c.name.toLowerCase().includes(q) || (c.location || '').toLowerCase().includes(q)
  ).slice(0, 100);

  list.innerHTML = items.length
    ? items.map(c => `
        <div class="public-item" data-url="${escapeHtml(c.url)}" data-name="${escapeHtml(c.name)}" data-type="${c.type}">
          <div>
            <strong>${escapeHtml(c.name)}</strong><br>
            <small style="color:var(--text-muted)">${escapeHtml(c.location || c.type)}</small>
          </div>
          <button class="small-btn">Add</button>
        </div>
      `).join('')
    : '<p style="padding:1rem;color:var(--text-muted)">No matches</p>';

  list.querySelectorAll('.public-item').forEach(el => {
    el.addEventListener('click', () => {
      addWebcamToCurrent({
        name: el.dataset.name,
        url: el.dataset.url,
        type: el.dataset.type === 'mjpeg' ? 'mjpeg' : (el.dataset.type.includes('hls') || el.dataset.type === 'hls' ? 'hls' : 'iframe'),
        source: 'public'
      });
      document.getElementById('webcam-modal').classList.add('hidden');
    });
  });
}

function addWebcamToCurrent(cam) {
  const group = state.groups.find(g => g.id === state.currentGroupId);
  if (!group) return;

  if (state.editingCamId) {
    const existing = group.webcams.find(c => c.id === state.editingCamId);
    if (existing) {
      const newName = cam.name;
      const newUrl = cam.url;
      const newType = detectType(cam.url, cam.type);

      if (existing.source === 'master') {
        // Store as override so the master cam is updated, not duplicated
        let userGroup = state.userGroups.find(ug => ug.id === group.id);
        if (!userGroup) {
          userGroup = { id: group.id, hiddenIds: [], overrides: {}, camOrder: [] };
          state.userGroups.push(userGroup);
        }
        userGroup.overrides = userGroup.overrides || {};
        userGroup.overrides[existing.id] = { name: newName, url: newUrl, type: newType };
      }

      existing.name = newName;
      existing.url = newUrl;
      existing.type = newType;
    }
    state.editingCamId = null;
    document.getElementById('add-custom-cam').textContent = 'Add to Group';
  } else {
    const newCam = {
      id: crypto.randomUUID(),
      ...cam,
      type: detectType(cam.url, cam.type),
      source: 'user'
    };
    group.webcams = group.webcams || [];
    group.webcams.push(newCam);
  }

  saveUserState();
  render();
}

function detectType(url, preferred) {
  if (preferred && preferred !== 'auto') return preferred;
  if (url.includes('.m3u8')) return 'hls';
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
  if (url.includes('mjpg') || url.includes('mjpeg') || url.includes('MotionJpeg')) return 'mjpeg';
  if (url.includes('jpg') || url.includes('jpeg') || url.includes('snapshot')) return 'snapshot';
  return 'iframe';
}

function editGroup(id) {
  const g = state.groups.find(x => x.id === id);
  if (g && !g.isMaster) openGroupModal(g);
}

function deleteGroup(id) {
  const g = state.groups.find(x => x.id === id);
  if (g && g.isMaster) return alert('Shared groups cannot be deleted');
  if (confirm('Delete this group and all its cams?')) {
    state.groups = state.groups.filter(x => x.id !== id);
    saveUserState();
    render();
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({'&':'&','<':'<','>':'>','"':'"',"'":'&#39;'}[m]));
}

// Event listeners
document.getElementById('add-group-btn').addEventListener('click', () => openGroupModal());
document.getElementById('save-group').addEventListener('click', () => {
  const name = document.getElementById('group-name').value.trim();
  if (!name) return alert('Name required');
  const desc = document.getElementById('group-desc').value.trim();
  if (state.editingGroupId) {
    const g = state.groups.find(x => x.id === state.editingGroupId);
    if (g && !g.isMaster) { g.name = name; g.description = desc; }
  } else {
    state.groups.push({ id: crypto.randomUUID(), name, description: desc, webcams: [], isMaster: false });
  }
  saveUserState();
  document.getElementById('group-modal').classList.add('hidden');
  render();
});
document.getElementById('cancel-group').addEventListener('click', () => {
  document.getElementById('group-modal').classList.add('hidden');
});
document.getElementById('close-viewer').addEventListener('click', () => {
  document.getElementById('viewer').classList.add('hidden');
  document.getElementById('viewer-content').innerHTML = '';
});
document.getElementById('close-webcam-modal').addEventListener('click', () => {
  document.getElementById('webcam-modal').classList.add('hidden');
  state.editingCamId = null;
  document.getElementById('add-custom-cam').textContent = 'Add to Group';
});
document.getElementById('add-custom-cam').addEventListener('click', () => {
  const name = document.getElementById('cam-name').value.trim() || 'Custom Cam';
  const url = document.getElementById('cam-url').value.trim();
  if (!url) return alert('URL required');
  const type = document.getElementById('cam-type').value;
  addWebcamToCurrent({ name, url, type, source: 'user' });
  document.getElementById('webcam-modal').classList.add('hidden');
  document.getElementById('cam-name').value = '';
  document.getElementById('cam-url').value = '';
});

// Tabs
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('tab-' + tab.dataset.tab).classList.remove('hidden');
  });
});

document.getElementById('public-search').addEventListener('input', e => renderPublicList(e.target.value));

// Init
loadMasterAndMerge();

// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
