// Settings View

import { showToast } from '../app.js';

export async function renderSettingsView(container) {
    const settings = await window.cortex.getSettings();

    container.innerHTML = `
    <div class="animate-fade-in">
      <div class="view-header">
        <div class="view-header-left">
          <h1 class="view-title">Settings</h1>
          <p class="view-subtitle">Configure Cortex to fit your workflow</p>
        </div>
      </div>

      <div style="max-width:640px;">
        <!-- Capture Settings -->
        <div class="settings-section">
          <h3 class="settings-section-title">📸 Capture</h3>
          
          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Global Hotkey</span>
              <span class="settings-row-hint">Keyboard shortcut to trigger capture</span>
            </div>
            <div style="display:flex;align-items:center;gap:var(--space-2);">
              <kbd style="padding:4px 12px;background:var(--bg-surface);border:1px solid rgba(255,255,255,0.06);border-radius:6px;font-family:var(--font-mono);font-size:var(--text-xs);color:var(--text-accent);">${settings.hotkey || 'Ctrl+Shift+C'}</kbd>
            </div>
          </div>

          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Capture Sound</span>
              <span class="settings-row-hint">Play a sound when capturing</span>
            </div>
            <div class="toggle ${settings.captureSound ? 'active' : ''}" id="toggle-sound" data-key="captureSound"></div>
          </div>
        </div>

        <!-- AI & Classification -->
        <div class="settings-section">
          <h3 class="settings-section-title">🧠 AI & Classification</h3>
          
          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Default Category</span>
              <span class="settings-row-hint">Fallback when AI classification is unavailable</span>
            </div>
            <select class="glass-input" style="width:auto;padding:6px 12px;" id="select-default-category">
              <option value="auto" ${settings.defaultCategory === 'auto' ? 'selected' : ''}>Auto (AI decides)</option>
              <option value="idea" ${settings.defaultCategory === 'idea' ? 'selected' : ''}>💡 Idea</option>
              <option value="todo" ${settings.defaultCategory === 'todo' ? 'selected' : ''}>📋 To-Do</option>
              <option value="ephemeral" ${settings.defaultCategory === 'ephemeral' ? 'selected' : ''}>🗑️ Ephemeral</option>
            </select>
          </div>
        </div>

        <!-- Reminders -->
        <div class="settings-section">
          <h3 class="settings-section-title">🔔 Reminders</h3>
          
          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Enable Reminders</span>
              <span class="settings-row-hint">Get notified about unresolved captures</span>
            </div>
            <div class="toggle ${settings.reminderEnabled ? 'active' : ''}" id="toggle-reminders" data-key="reminderEnabled"></div>
          </div>

          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Auto-Expire Ephemeral</span>
              <span class="settings-row-hint">Automatically delete ephemeral captures</span>
            </div>
            <div class="toggle ${settings.autoExpiry ? 'active' : ''}" id="toggle-expiry" data-key="autoExpiry"></div>
          </div>

          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Expiry Time</span>
              <span class="settings-row-hint">Hours before ephemeral captures are deleted</span>
            </div>
            <select class="glass-input" style="width:auto;padding:6px 12px;" id="select-expiry-hours">
              <option value="6" ${settings.expiryHours === 6 ? 'selected' : ''}>6 hours</option>
              <option value="12" ${settings.expiryHours === 12 ? 'selected' : ''}>12 hours</option>
              <option value="24" ${settings.expiryHours === 24 ? 'selected' : ''}>24 hours</option>
              <option value="48" ${settings.expiryHours === 48 ? 'selected' : ''}>48 hours</option>
              <option value="72" ${settings.expiryHours === 72 ? 'selected' : ''}>72 hours</option>
            </select>
          </div>
        </div>

        <!-- System -->
        <div class="settings-section">
          <h3 class="settings-section-title">⚙️ System</h3>
          
          <div class="settings-row">
            <div class="settings-row-left">
              <span class="settings-row-label">Launch at Startup</span>
              <span class="settings-row-hint">Start Cortex automatically when you log in</span>
            </div>
            <div class="toggle ${settings.launchAtStartup ? 'active' : ''}" id="toggle-startup" data-key="launchAtStartup"></div>
          </div>
        </div>

        <!-- About -->
        <div class="settings-section">
          <h3 class="settings-section-title">ℹ️ About</h3>
          <div style="font-size:var(--text-sm);color:var(--text-tertiary);line-height:1.8;">
            <p><strong style="color:var(--text-primary);">Cortex</strong> — Cognitive Capture Engine</p>
            <p>Version 1.0.0</p>
            <p style="margin-top:var(--space-2);">Replace screenshots with intelligent, actionable captures.</p>
            <p style="margin-top:var(--space-2);font-size:var(--text-xs);">Built with Electron • Tesseract.js • Puter.js AI</p>
          </div>
        </div>
      </div>
    </div>
  `;

    // Bind events
    bindSettingsEvents(container);
}

function bindSettingsEvents(container) {
    // Toggle switches
    container.querySelectorAll('.toggle').forEach(toggle => {
        toggle.addEventListener('click', async () => {
            toggle.classList.toggle('active');
            const key = toggle.dataset.key;
            if (key) {
                const value = toggle.classList.contains('active');
                await window.cortex.setSettings({ [key]: value });
                showToast('⚙️ Setting updated', 'success');
            }
        });
    });

    // Default category select
    const catSelect = container.querySelector('#select-default-category');
    if (catSelect) {
        catSelect.addEventListener('change', async () => {
            await window.cortex.setSettings({ defaultCategory: catSelect.value });
            showToast('⚙️ Default category updated', 'success');
        });
    }

    // Expiry hours select
    const expirySelect = container.querySelector('#select-expiry-hours');
    if (expirySelect) {
        expirySelect.addEventListener('change', async () => {
            await window.cortex.setSettings({ expiryHours: parseInt(expirySelect.value) });
            showToast('⚙️ Expiry time updated', 'success');
        });
    }
}
