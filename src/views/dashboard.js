// Dashboard View — Captures Gallery

import { CATEGORIES } from '../services/ai-classifier.js';
import { renderDetailView } from './capture-detail.js';
import { showToast, formatTimeAgo } from '../app.js';

export function renderDashboard(container, captures, options = {}) {
  const { filter = 'all', search = '' } = options;

  // Filter captures
  let filtered = [...captures];
  if (filter !== 'all') {
    filtered = filtered.filter(c => c.category === filter);
  }
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(c =>
      (c.title || '').toLowerCase().includes(q) ||
      (c.ocrText || '').toLowerCase().includes(q) ||
      (c.summary || '').toLowerCase().includes(q) ||
      (c.notes || '').toLowerCase().includes(q) ||
      (c.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }

  container.innerHTML = `
    <div class="animate-fade-in">
      <div class="view-header">
        <div class="view-header-left">
          <h1 class="view-title">Dashboard</h1>
          <p class="view-subtitle">${captures.length} capture${captures.length !== 1 ? 's' : ''} · ${captures.filter(c => c.status === 'active').length} active</p>
        </div>
        <div class="view-actions">
          <div class="search-input-wrapper">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input type="text" class="search-input" id="search-input" placeholder="Search captures..." value="${search}">
          </div>
        </div>
      </div>

      <div class="filter-bar" id="filter-bar">
        <button class="filter-btn ${filter === 'all' ? 'active' : ''}" data-filter="all">All</button>
        ${Object.entries(CATEGORIES).map(([key, cat]) => `
          <button class="filter-btn ${filter === key ? 'active' : ''}" data-filter="${key}">
            ${cat.icon} ${cat.label}
          </button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? renderEmptyState(filter, search) : `
        <div class="captures-grid stagger-children" id="captures-grid">
          ${filtered.map(capture => renderCaptureCard(capture)).join('')}
        </div>
      `}
    </div>
  `;

  // Bind events
  bindDashboardEvents(container, captures, options);
}

function renderCaptureCard(capture) {
  const cat = CATEGORIES[capture.category] || { icon: '📎', label: 'Other', color: '#6b7280' };
  const isCompleted = capture.status === 'completed';

  return `
    <div class="capture-card ${isCompleted ? 'completed' : ''}" data-id="${capture.id}">
      <div class="capture-card-image-wrapper" style="background: ${cat.color}10;">
        <img class="capture-card-image" data-filepath="${capture.filepath}" alt="${capture.title}" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='160'><rect fill='%230f0f17' width='300' height='160'/><text fill='%232a2a42' x='50%25' y='50%25' text-anchor='middle' dy='.3em' font-size='32'>📷</text></svg>">
      </div>
      <div class="capture-card-body">
        <div class="capture-card-meta">
          <span class="badge badge-${capture.category}">${cat.icon} ${cat.label}</span>
          ${capture.priority === 'high' || capture.priority === 'critical' ?
      `<span class="badge badge-priority-${capture.priority}">${capture.priority}</span>` : ''}
        </div>
        <h3 class="capture-card-title">${escapeHtml(capture.title)}</h3>
        <p class="capture-card-text">${escapeHtml(capture.ocrText || capture.summary || 'No text extracted')}</p>
        <div class="capture-card-tags" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:var(--space-2);">
          ${(capture.tags || []).slice(0, 3).map(tag => `<span style="font-size:9px;padding:1px 6px;background:rgba(255,255,255,0.05);border-radius:4px;color:var(--text-tertiary);border:1px solid rgba(255,255,255,0.05);">#${escapeHtml(tag)}</span>`).join('')}
          ${(capture.tags || []).length > 3 ? `<span style="font-size:9px;color:var(--text-tertiary);">+${capture.tags.length - 3}</span>` : ''}
        </div>
        <div class="capture-card-footer">
          <span class="capture-card-time">${formatTimeAgo(capture.createdAt)}</span>
          <div class="capture-card-actions">
            <button class="capture-card-action-btn" data-action="complete" data-id="${capture.id}" title="${isCompleted ? 'Reopen' : 'Complete'}">
              ${isCompleted ? '↩️' : '✅'}
            </button>
            <button class="capture-card-action-btn" data-action="delete" data-id="${capture.id}" title="Delete">
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderEmptyState(filter, search) {
  if (search) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <h3 class="empty-state-title">No results found</h3>
        <p class="empty-state-text">No captures match "${escapeHtml(search)}". Try a different search term.</p>
      </div>
    `;
  }

  if (filter !== 'all') {
    const cat = CATEGORIES[filter];
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${cat ? cat.icon : '📁'}</div>
        <h3 class="empty-state-title">No ${cat ? cat.label : ''} captures yet</h3>
        <p class="empty-state-text">Captures classified as "${cat ? cat.label : filter}" will appear here.</p>
      </div>
    `;
  }

  return `
    <div class="empty-state">
      <div class="empty-state-icon">🧠</div>
      <h3 class="empty-state-title">Welcome to Cortex</h3>
      <p class="empty-state-text">Your intelligent capture engine is ready. Take your first intelligent screenshot to get started.</p>
      <div class="empty-state-hint">
        Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> to capture
      </div>
    </div>
  `;
}

function bindDashboardEvents(container, captures, options) {
  // Filter buttons
  container.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      renderDashboard(container, captures, { ...options, filter });
    });
  });

  // Search
  const searchInput = container.querySelector('#search-input');
  if (searchInput) {
    let timeout;
    searchInput.addEventListener('input', () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        renderDashboard(container, captures, { ...options, search: searchInput.value });
      }, 300);
    });
  }

  // Card clicks -> detail view
  container.querySelectorAll('.capture-card').forEach(card => {
    card.addEventListener('click', (e) => {
      // Don't navigate if action button clicked
      if (e.target.closest('.capture-card-action-btn')) return;
      const id = card.dataset.id;
      window._cortexNavigateToDetail(id);
    });
  });

  // Action buttons
  container.querySelectorAll('.capture-card-action-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'complete') {
        const capture = captures.find(c => c.id === id);
        const newStatus = capture?.status === 'completed' ? 'active' : 'completed';
        await window.cortex.updateCapture(id, {
          status: newStatus,
          completedAt: newStatus === 'completed' ? Date.now() : null,
        });
        showToast(newStatus === 'completed' ? '✅ Capture completed!' : '↩️ Capture reopened', 'success');
        window._cortexRefreshDashboard();
      } else if (action === 'delete') {
        await window.cortex.deleteCapture(id);
        showToast('🗑️ Capture deleted', 'info');
        window._cortexRefreshDashboard();
      }
    });
  });

  // Lazy load images
  container.querySelectorAll('.capture-card-image[data-filepath]').forEach(async img => {
    const filepath = img.dataset.filepath;
    if (filepath) {
      try {
        const dataUrl = await window.cortex.getImage(filepath);
        if (dataUrl) {
          img.src = dataUrl;
        }
      } catch (e) { /* ignore */ }
    }
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

export { escapeHtml };
