// Stats / Analytics View

import { CATEGORIES } from '../services/ai-classifier.js';

export async function renderStatsView(container) {
    const stats = await window.cortex.getStats();

    const completionRate = stats.completionRate || 0;
    const circumference = 2 * Math.PI * 44;
    const offset = circumference - (completionRate / 100) * circumference;

    // Category bar chart data
    const maxCatCount = Math.max(...Object.values(stats.categories || {}), 1);

    // Heatmap
    const dailyEntries = Object.entries(stats.dailyCounts || {}).sort((a, b) => a[0].localeCompare(b[0]));

    container.innerHTML = `
    <div class="animate-fade-in">
      <div class="view-header">
        <div class="view-header-left">
          <h1 class="view-title">Analytics</h1>
          <p class="view-subtitle">Your capture behavior at a glance</p>
        </div>
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid stagger-children">
        <div class="glass-panel stat-card">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">Total Captures</div>
        </div>
        <div class="glass-panel stat-card">
          <div class="stat-value">${stats.active}</div>
          <div class="stat-label">Active</div>
        </div>
        <div class="glass-panel stat-card">
          <div class="stat-value">${stats.completed}</div>
          <div class="stat-label">Completed</div>
        </div>
        <div class="glass-panel stat-card">
          <div class="stat-value">${stats.recentCount}</div>
          <div class="stat-label">Last 30 Days</div>
        </div>
      </div>

      <!-- Completion Ring & Category Breakdown -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-6);margin-bottom:var(--space-6);">
        <div class="glass-panel chart-container">
          <h3 class="chart-title">Completion Rate</h3>
          <div class="completion-ring-wrapper">
            <div class="completion-ring">
              <svg width="160" height="160" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="44" fill="none" stroke="var(--bg-surface)" stroke-width="6"/>
                <circle cx="50" cy="50" r="44" fill="none" stroke="url(#ringGradient)" stroke-width="6"
                  stroke-linecap="round"
                  stroke-dasharray="${circumference}"
                  stroke-dashoffset="${offset}"
                  style="--ring-circumference:${circumference};--ring-offset:${offset};animation:ringProgress 1.5s var(--ease-out) forwards;"/>
                <defs>
                  <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#8b5cf6"/>
                    <stop offset="100%" stop-color="#06b6d4"/>
                  </linearGradient>
                </defs>
              </svg>
              <div class="completion-ring-value">
                <span class="completion-ring-percentage">${completionRate}%</span>
                <span class="completion-ring-label">acted upon</span>
              </div>
            </div>
            <p style="font-size:var(--text-xs);color:var(--text-tertiary);text-align:center;max-width:240px;">
              ${getCompletionInsight(completionRate)}
            </p>
          </div>
        </div>

        <div class="glass-panel chart-container">
          <h3 class="chart-title">Category Breakdown</h3>
          ${Object.entries(stats.categories || {}).length === 0 ?
            '<p style="color:var(--text-tertiary);font-size:var(--text-sm);">No captures yet</p>' :
            Object.entries(stats.categories).sort((a, b) => b[1] - a[1]).map(([cat, count]) => {
                const catInfo = CATEGORIES[cat] || { icon: '📎', label: cat, color: '#6b7280' };
                const pct = Math.round((count / maxCatCount) * 100);
                return `
                <div class="category-bar-row">
                  <span class="category-bar-label">${catInfo.icon} ${catInfo.label}</span>
                  <div class="category-bar-track">
                    <div class="category-bar-fill" style="width:${pct}%;background:${catInfo.color};"></div>
                  </div>
                  <span class="category-bar-count">${count}</span>
                </div>
              `;
            }).join('')
        }
        </div>
      </div>

      <!-- Activity Heatmap -->
      <div class="glass-panel chart-container">
        <h3 class="chart-title">Capture Activity — Last 30 Days</h3>
        <div class="heatmap-grid">
          ${dailyEntries.map(([date, count]) => {
            const level = Math.min(count, 5);
            const dayName = new Date(date).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
            return `<div class="heatmap-cell" data-count="${level}" title="${dayName}: ${count} capture${count !== 1 ? 's' : ''}"></div>`;
        }).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:var(--space-2);margin-top:var(--space-4);justify-content:flex-end;">
          <span style="font-size:var(--text-xs);color:var(--text-tertiary);">Less</span>
          ${[0, 1, 2, 3, 4, 5].map(l => `<div class="heatmap-cell" data-count="${l}" style="width:12px;height:12px;"></div>`).join('')}
          <span style="font-size:var(--text-xs);color:var(--text-tertiary);">More</span>
        </div>
      </div>

      <!-- Behavior Insights -->
      <div class="glass-panel chart-container">
        <h3 class="chart-title">Behavior Insights</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-4);" class="stagger-children">
          ${generateInsights(stats).map(insight => `
            <div class="glass-panel-subtle insight-card">
              <div class="insight-icon">${insight.icon}</div>
              <div class="insight-content">
                <h4>${insight.title}</h4>
                <p>${insight.text}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function getCompletionInsight(rate) {
    if (rate >= 80) return "Outstanding! You're acting on almost everything you capture. True screenshot mastery.";
    if (rate >= 60) return "Good progress! Most of your captures serve their purpose. Keep it up.";
    if (rate >= 40) return "Room to grow. Consider reviewing unresolved captures weekly.";
    if (rate >= 20) return "Many captures are going unused. Try to be more intentional with what you save.";
    return "Most captures remain unacted. Focus on capturing only what you'll truly use.";
}

function generateInsights(stats) {
    const insights = [];
    const cats = stats.categories || {};

    if (stats.total === 0) {
        insights.push({
            icon: '🚀',
            title: 'Getting Started',
            text: 'Take your first capture with Ctrl+Shift+C to start building your knowledge base.'
        });
        return insights;
    }

    // Most used category
    const topCat = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
    if (topCat) {
        const catInfo = CATEGORIES[topCat[0]] || { label: topCat[0] };
        insights.push({
            icon: '📊',
            title: 'Top Category',
            text: `"${catInfo.label}" dominates your captures at ${Math.round((topCat[1] / stats.total) * 100)}% of all captures.`
        });
    }

    // Completion rate insight
    if (stats.completionRate < 50 && stats.total > 5) {
        insights.push({
            icon: '⚡',
            title: 'Action Gap',
            text: `You've completed ${stats.completionRate}% of captures. Consider archiving stale items to focus on what matters.`
        });
    } else if (stats.completionRate >= 75) {
        insights.push({
            icon: '🏆',
            title: 'High Performer',
            text: `${stats.completionRate}% completion rate — you're using Cortex exactly as intended. No screenshot graveyard here.`
        });
    }

    // Volume insights
    if (stats.recentCount > 20) {
        insights.push({
            icon: '🔥',
            title: 'Active Period',
            text: `${stats.recentCount} captures in 30 days — you're capturing heavily. Make sure each capture has a clear purpose.`
        });
    }

    // Shopping pattern
    if (cats['buy-later'] && cats['buy-later'] > 5) {
        const buyPct = Math.round((cats['buy-later'] / stats.total) * 100);
        insights.push({
            icon: '🛒',
            title: 'Shopping Pattern',
            text: `${buyPct}% of your captures are shopping items. Are you browsing or buying?`
        });
    }

    if (insights.length < 2) {
        insights.push({
            icon: '💡',
            title: 'Pro Tip',
            text: 'Use the classification panel to categorize captures immediately — it helps Cortex learn your patterns.'
        });
    }

    return insights;
}
