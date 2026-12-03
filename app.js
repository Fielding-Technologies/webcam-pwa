// CamGroups PWA - Mobile-first webcam grouper
const STORAGE_KEY = 'camgroups-data-v1';

const state = {
  groups: [],
  currentGroupId: null,
  editingGroupId: null,
  publicCams: [],
  publicLoaded: false
};

// Curated fallback public cams (MJPEG + known good ones)
const CURATED_PUBLIC = [
  { name: "Buffalo Trace Distillery", url: "http://camera.buffalotrace.com/mjpg/video.mjpg", type: "mjpeg", location: "Frankfort, KY" },
  { name: "Purdue Engineering Mall", url: "http://webcam01.ecn.purdue.edu/mjpg/video.mjpg", type: "mjpeg", location: "West Lafayette, IN" },
  { name: "Heidelberg Pendulum", url: "http://pendelcam.kip.uni-heidelberg.de/mjpg/video.mjpg", type: "mjpeg", location: "Heidelberg, Germany" },
  { name: "Tampere HackLab", url: "http://tamperehacklab.tunk.org:38001/nphMotionJpeg?Resolution=640x480&Quality=Clarity", type: "mjpeg", location: "Tampere, Finland" },
  // Add more as needed
];

// Seed data from complete area-cams-backup.json (transformed to nested format)
const SEED_BACKUP = {
  groups: [
    {
      id: "9cd1a305-4b90-44c7-9d3a-93cb964d30b0",
      name: "Idaho Falls - Alpine",
      description: "",
      webcams: [
        { id: "6a5c1e56-cf89-4173-9a4b-177ab58034b5", name: "Ririe", url: "https://511.idaho.gov/map/Cctv/208?t=1796085612", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/208?t=1796085612" },
        { id: "a3f8f508-9086-4111-8a83-41f93252a364", name: "Ririe", url: "https://511.idaho.gov/map/Cctv/210?t=1796085612", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/210?t=1796085612" },
        { id: "1252b976-ff17-4375-9848-b38f47f03313", name: "Antelope Flats", url: "https://511.idaho.gov/map/Cctv/955?t=1796085612#1796085688081", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/955?t=1796085612#1796085688081" },
        { id: "f4003986-f774-48be-8619-db743bcd67a0", name: "Palisades", url: "https://511.idaho.gov/map/Cctv/919?t=1796085612#1796085735993", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/919?t=1796085612#1796085735993" },
        { id: "79df2f04-e01b-4d26-911b-3f9bbc23ee9a", name: "Alpine", url: "https://511.idaho.gov/map/Cctv/900?t=1796085848", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/900?t=1796085848" },
        { id: "a99d76f9-16ec-401e-84a2-b7e494bb636a", name: "Pinecreek Pass", url: "https://511.idaho.gov/map/Cctv/987?t=1796085975", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/987?t=1796085975" }
      ]
    },
    { id: "a2d65844-107d-4127-9051-de592359e1eb", name: "I-15 to Salt Lake City", description: "", webcams: [] },
    { id: "ba099026-460f-408c-99be-20082ec00f94", name: "Local Ski Resorts", description: "", webcams: [] },
    {
      id: "cbc961d3-55c9-4ff8-95b0-d3408330e76e",
      name: "Cabin",
      description: "",
      webcams: [
        { id: "2eabd3d7-a1cb-4260-ac0f-984345e4d5a6", name: "Palisades", url: "https://511.idaho.gov/map/Cctv/66.C1--2", type: "iframe", source: "backup", thumb: "https://511.idaho.gov/map/Cctv/66.C1--2" }
      ]
    }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state.groups = JSON.parse(raw);
  } catch (e) { console.warn(e); }
  if (!state.groups.length) {
    // Seed with full backup groups + cameras
    state.groups = SEED_BACKUP.groups;
    saveState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.groups));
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
      <div class="meta">${g.webcams.length} cam${g.webcams.length !== 1 ? 's' : ''}</div>
      <div class="actions-row">
        <button class="small-btn" onclick="event.stopPropagation(); editGroup('${g.id}')">Edit</button>
        <button class="small-btn danger" onclick="event.stopPropagation(); deleteGroup('${g.id}')">Delete</button>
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
    ${group.webcams.length ? group.webcams.map(cam => `
      <div class="cam-card" data-id="${cam.id}">
        <img class="cam-thumb" src="${getThumb(cam)}" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2256%22><rect fill=%22%23334155%22 width=%22100%%22 height=%22100%%22/><text x=%2240%22 y=%2232%22 fill=%22%2394a3b8%22 font-size=%2210%22 text-anchor=%22middle%22>cam</text></svg>'" alt="">
        <div style="flex:1">
          <h3>${escapeHtml(cam.name)}</h3>
          <div class="meta">${cam.type} • ${cam.source || 'custom'}</div>
        </div>
      </div>
    `).join('') : '<div class="empty-state"><p>No webcams in this group yet</p></div>'}
  `;

  container.querySelectorAll('.cam-card').forEach(el => {
    el.addEventListener('click', () => openViewer(group.webcams.find(c => c.id === el.dataset.id)));
  });
}

function getThumb(cam) {
  if (cam.thumb) return cam.thumb;
  if (cam.type === 'mjpeg' || cam.type === 'snapshot') return cam.url;
  return ''; // no thumb for others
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
    // iframe / page fallback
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
    // Try fetching a subset from Live-Environment-Streams
    const res = await fetch('https://raw.githubusercontent.com/william-ricchiuti/Live-Environment-Streams/main/streams.geojson');
    if (res.ok) {
      const geo = await res.json();
      const features = (geo.features || []).slice(0, 200); // limit for performance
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

  // Always include curated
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
  group.webcams.push({
    id: crypto.randomUUID(),
    ...cam,
    type: detectType(cam.url, cam.type)
  });
  saveState();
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
  if (g) openGroupModal(g);
}

function deleteGroup(id) {
  if (confirm('Delete this group and all its cams?')) {
    state.groups = state.groups.filter(g => g.id !== id);
    saveState();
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
    if (g) { g.name = name; g.description = desc; }
  } else {
    state.groups.push({ id: crypto.randomUUID(), name, description: desc, webcams: [] });
  }
  saveState();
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
});
document.getElementById('add-custom-cam').addEventListener('click', () => {
  const name = document.getElementById('cam-name').value.trim() || 'Custom Cam';
  const url = document.getElementById('cam-url').value.trim();
  if (!url) return alert('URL required');
  const type = document.getElementById('cam-type').value;
  addWebcamToCurrent({ name, url, type, source: 'custom' });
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
loadState();
render();

// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
