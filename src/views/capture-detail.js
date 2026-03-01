// Capture Detail View

import { CATEGORIES } from '../services/ai-classifier.js';
import { showToast, formatTimeAgo } from '../app.js';
import { escapeHtml } from './dashboard.js';

export async function renderDetailView(container, captureId) {
  const capture = await window.cortex.getCaptureById(captureId);
  if (!capture) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">❌</div><h3 class="empty-state-title">Capture not found</h3></div>`;
    return;
  }

  // Mark as viewed
  if (!capture.viewed) {
    await window.cortex.updateCapture(captureId, { viewed: true, viewCount: (capture.viewCount || 0) + 1 });
  }

  const cat = CATEGORIES[capture.category] || { icon: '📎', label: 'Other' };
  const imageDataUrl = await window.cortex.getImage(capture.filepath);

  container.innerHTML = `
    <div class="detail-view animate-fade-in">
      <button class="detail-back" id="detail-back">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        Back to Dashboard
      </button>

      <div class="detail-content">
        <div>
          <div class="detail-image-wrapper">
            ${imageDataUrl ? `<img class="detail-image" src="${imageDataUrl}" alt="${escapeHtml(capture.title)}">` : '<div style="padding:64px;text-align:center;color:var(--text-tertiary);">Image not available</div>'}
          </div>

          <div class="glass-panel detail-section" style="margin-top: var(--space-5);">
            <h4 class="detail-section-title">Extracted Text</h4>
            <div class="detail-ocr-text">${escapeHtml(capture.ocrText) || '<span style="color:var(--text-tertiary);font-style:italic;">No text was extracted from this capture.</span>'}</div>
          </div>
        </div>

        <div class="detail-sidebar">
          <div class="glass-panel detail-section">
            <h4 class="detail-section-title">Details</h4>
            <div style="display:flex;flex-direction:column;gap:var(--space-4);">
              <div>
                <label style="font-size:var(--text-xs);color:var(--text-tertiary);display:block;margin-bottom:var(--space-1);">Title</label>
                <input type="text" class="glass-input" id="detail-title" value="${escapeHtml(capture.title)}">
              </div>
              <div>
                <label style="font-size:var(--text-xs);color:var(--text-tertiary);display:block;margin-bottom:var(--space-1);">Category</label>
                <div style="display:flex;gap:var(--space-2);flex-wrap:wrap;">
                  ${Object.entries(CATEGORIES).map(([key, c]) => `
                    <button class="filter-btn detail-cat-btn ${capture.category === key ? 'active' : ''}" data-cat="${key}" style="font-size:11px;padding:4px 10px;">
                      ${c.icon} ${c.label}
                    </button>
                  `).join('')}
                </div>
              </div>
              <div>
                <label style="font-size:var(--text-xs);color:var(--text-tertiary);display:block;margin-bottom:var(--space-1);">Priority</label>
                <div class="priority-selector">
                  ${['low', 'medium', 'high', 'critical'].map(p => `
                    <button class="priority-btn detail-priority-btn ${capture.priority === p ? 'active' : ''}" data-priority="${p}">${p.charAt(0).toUpperCase() + p.slice(1)}</button>
                  `).join('')}
                </div>
              </div>
              <div>
                <label style="font-size:var(--text-xs);color:var(--text-tertiary);display:block;margin-bottom:var(--space-1);">Status</label>
                <span class="badge badge-status-${capture.status}" style="font-size:12px;">${capture.status}</span>
              </div>
              <div>
                <label style="font-size:var(--text-xs);color:var(--text-tertiary);display:block;margin-bottom:var(--space-1);">Tags</label>
                <div id="tag-container" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;">
                  ${(capture.tags || []).map(tag => `<span class="badge badge-ephemeral" style="text-transform:none;padding:2px 8px;">${escapeHtml(tag)} <span class="remove-tag" data-tag="${escapeHtml(tag)}" style="cursor:pointer;margin-left:4px;opacity:0.6;">×</span></span>`).join('')}
                </div>
                <div style="display:flex;gap:4px;">
                  <input type="text" class="glass-input" id="new-tag-input" placeholder="Add tag..." style="padding:4px 8px;font-size:11px;">
                  <button class="btn btn-secondary" id="add-tag-btn" style="height:26px;padding:0 8px;font-size:11px;">Add</button>
                </div>
              </div>
            </div>
          </div>

          <div class="glass-panel detail-section">
            <h4 class="detail-section-title">Notes</h4>
            <textarea class="glass-textarea" id="detail-notes" placeholder="Add your notes here...">${escapeHtml(capture.notes || '')}</textarea>
          </div>

          <div class="glass-panel detail-section">
            <h4 class="detail-section-title">Info</h4>
            <div style="font-size:var(--text-xs);color:var(--text-tertiary);display:flex;flex-direction:column;gap:var(--space-2);">
              <div>📅 Created: ${new Date(capture.createdAt).toLocaleString()}</div>
              <div>🔄 Updated: ${formatTimeAgo(capture.updatedAt)}</div>
              ${capture.completedAt ? `<div>✅ Completed: ${new Date(capture.completedAt).toLocaleString()}</div>` : ''}
              <div>🔔 Reminders sent: ${capture.reminderCount || 0}</div>
              <div>👁️ Views: ${capture.viewCount || 0}</div>
              ${capture.aiClassified !== undefined ? `<div>🤖 AI Classified: ${capture.aiClassified ? 'Yes' : 'No (fallback)'}</div>` : ''}
            </div>
          </div>

          <div style="display:flex;gap:var(--space-3);">
            <button class="btn btn-primary" id="detail-save" style="flex:1;">Save Changes</button>
            <button class="btn btn-secondary" id="detail-toggle-status">
              ${capture.status === 'completed' ? '↩️ Reopen' : '✅ Complete'}
            </button>
          </div>
          <button class="btn btn-danger" id="detail-delete" style="width:100%;">🗑️ Delete Capture</button>
        </div>
      </div>
    </div>
  `;

  // Bind detail events
  bindDetailEvents(container, capture);
}

function bindDetailEvents(container, capture) {
  // Back button
  container.querySelector('#detail-back').addEventListener('click', () => {
    window._cortexRefreshDashboard();
  });

  // Category buttons
  let selectedCategory = capture.category;
  container.querySelectorAll('.detail-cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.detail-cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedCategory = btn.dataset.cat;
    });
  });

  // Priority buttons
  let selectedPriority = capture.priority;
  container.querySelectorAll('.detail-priority-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.detail-priority-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedPriority = btn.dataset.priority;
    });
  });

  // Tags logic
  let currentTags = [...(capture.tags || [])];
  const tagContainer = container.querySelector('#tag-container');
  const tagInput = container.querySelector('#new-tag-input');
  const addTagBtn = container.querySelector('#add-tag-btn');

  const renderTags = () => {
    tagContainer.innerHTML = currentTags.map(tag => `<span class="badge badge-ephemeral" style="text-transform:none;padding:2px 8px;">${escapeHtml(tag)} <span class="remove-tag" data-tag="${escapeHtml(tag)}" style="cursor:pointer;margin-left:4px;opacity:0.6;">×</span></span>`).join('');
    tagContainer.querySelectorAll('.remove-tag').forEach(btn => {
      btn.onclick = () => {
        currentTags = currentTags.filter(t => t !== btn.dataset.tag);
        renderTags();
      };
    });
  };

  addTagBtn.onclick = () => {
    const val = tagInput.value.trim().toLowerCase();
    if (val && !currentTags.includes(val)) {
      currentTags.push(val);
      tagInput.value = '';
      renderTags();
    }
  };

  tagInput.onkeydown = (e) => {
    if (e.key === 'Enter') addTagBtn.onclick();
  };

  tagContainer.querySelectorAll('.remove-tag').forEach(btn => {
    btn.onclick = () => {
      currentTags = currentTags.filter(t => t !== btn.dataset.tag);
      renderTags();
    };
  });

  // Save
  container.querySelector('#detail-save').addEventListener('click', async () => {
    const title = container.querySelector('#detail-title').value;
    const notes = container.querySelector('#detail-notes').value;
    await window.cortex.updateCapture(capture.id, {
      title,
      notes,
      category: selectedCategory,
      priority: selectedPriority,
      tags: currentTags,
    });
    showToast('💾 Changes saved!', 'success');
  });

  // Toggle status
  container.querySelector('#detail-toggle-status').addEventListener('click', async () => {
    const newStatus = capture.status === 'completed' ? 'active' : 'completed';
    await window.cortex.updateCapture(capture.id, {
      status: newStatus,
      completedAt: newStatus === 'completed' ? Date.now() : null,
    });
    showToast(newStatus === 'completed' ? '✅ Marked as completed!' : '↩️ Reopened!', 'success');
    renderDetailView(container, capture.id);
  });

  // Delete
  container.querySelector('#detail-delete').addEventListener('click', async () => {
    await window.cortex.deleteCapture(capture.id);
    showToast('🗑️ Capture deleted', 'info');
    window._cortexRefreshDashboard();
  });
}
