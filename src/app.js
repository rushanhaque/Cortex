// Cortex — Main Application Controller
// Handles routing, classification workflow, OCR, and global state

import { renderDashboard } from './views/dashboard.js';
import { renderDetailView } from './views/capture-detail.js';
import { renderStatsView } from './views/stats.js';
import { renderSettingsView } from './views/settings.js';
import { classifyWithAI, CATEGORIES } from './services/ai-classifier.js';

// State
let currentView = 'dashboard';
let currentCaptures = [];
let dashboardOptions = { filter: 'all', search: '' };

// DOM Elements
const mainContent = document.getElementById('main-content');
const classificationOverlay = document.getElementById('classification-overlay');
const toastContainer = document.getElementById('toast-container');

// ---- Initialization ----
async function init() {
    setupWindowControls();
    setupNavigation();
    setupCaptureListener();
    setupNavigationListener();
    setupUpdateListener();
    await loadDashboard();
}

// ---- Window Controls ----
function setupWindowControls() {
    document.getElementById('btn-minimize')?.addEventListener('click', () => window.cortex.minimizeWindow());
    document.getElementById('btn-maximize')?.addEventListener('click', () => window.cortex.maximizeWindow());
    document.getElementById('btn-close')?.addEventListener('click', () => window.cortex.closeWindow());
}

// ---- Navigation ----
function setupNavigation() {
    document.querySelectorAll('.sidebar-btn[data-view]').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            navigateTo(view);
            // Close sidebar on mobile
            document.getElementById('sidebar')?.classList.remove('active');
        });
    });

    // Mobile menu toggle
    document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
        document.getElementById('sidebar')?.classList.toggle('active');
    });

    // Capture button in sidebar
    document.getElementById('btn-capture')?.addEventListener('click', () => {
        window.cortex.triggerCapture();
        showToast('📸 Select a region to capture', 'info');
    });
}

function setupNavigationListener() {
    window.cortex.onNavigate((view) => {
        navigateTo(view);
    });
}

function setupUpdateListener() {
    window.cortex.onCapturesUpdated(async () => {
        if (currentView === 'dashboard') {
            await loadDashboard();
        }
    });
}

function navigateTo(view) {
    currentView = view;

    // Update sidebar active state
    document.querySelectorAll('.sidebar-btn[data-view]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });

    switch (view) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'stats':
            renderStatsView(mainContent);
            break;
        case 'settings':
            renderSettingsView(mainContent);
            break;
        default:
            loadDashboard();
    }
}

// ---- Dashboard ----
async function loadDashboard() {
    currentCaptures = await window.cortex.getAllCaptures();
    renderDashboard(mainContent, currentCaptures, dashboardOptions);
}

// Global functions for views to call
window._cortexRefreshDashboard = async () => {
    currentCaptures = await window.cortex.getAllCaptures();
    renderDashboard(mainContent, currentCaptures, dashboardOptions);
};

window._cortexNavigateToDetail = (id) => {
    renderDetailView(mainContent, id);
};

// ---- Capture & Classification Workflow ----
function setupCaptureListener() {
    window.cortex.onClassify(async (data) => {
        const { imageDataUrl, region } = data;
        showClassificationPanel(imageDataUrl, region);
    });
}

let pendingCapture = null;
let selectedCategory = null;
let selectedPriority = 'medium';

async function showClassificationPanel(imageDataUrl, region) {
    pendingCapture = { imageDataUrl, region };
    selectedCategory = null;
    selectedPriority = 'medium';

    // Show overlay
    classificationOverlay.style.display = 'flex';

    // Set preview image
    const previewImg = document.getElementById('classification-image');
    previewImg.src = imageDataUrl;

    // Reset UI
    const aiResult = document.getElementById('classification-ai-result');
    aiResult.style.display = 'none';
    document.querySelector('.classification-subtitle').textContent = 'AI is analyzing your capture...';

    document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.priority-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.priority === 'medium');
    });
    document.getElementById('capture-title').value = '';
    document.getElementById('capture-tags').value = '';

    // Run OCR
    let ocrText = '';
    try {
        ocrText = await runOCR(imageDataUrl);
    } catch (e) {
        console.error('OCR failed:', e);
    }

    // Run AI classification
    try {
        const classification = await classifyWithAI(ocrText);

        // Show AI result
        aiResult.style.display = 'block';
        document.getElementById('ai-suggested-category').textContent =
            `${CATEGORIES[classification.category]?.icon || '📎'} ${CATEGORIES[classification.category]?.label || classification.category}`;
        document.getElementById('ai-suggested-title').textContent = classification.title;
        document.querySelector('.classification-subtitle').textContent = classification.aiClassified
            ? 'AI analysis complete'
            : 'Classified using keyword matching';

        // Auto-select the suggested category
        selectedCategory = classification.category;
        document.querySelectorAll('.category-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.category === classification.category);
        });

        // Auto-fill title
        document.getElementById('capture-title').value = classification.title;

        // Auto-fill priority
        selectedPriority = classification.priority;
        document.querySelectorAll('.priority-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.priority === classification.priority);
        });

        // Store classification data
        pendingCapture.ocrText = ocrText;
        pendingCapture.summary = classification.summary;
        pendingCapture.reminderHours = classification.reminderHours;
        pendingCapture.aiClassified = classification.aiClassified;

    } catch (e) {
        console.error('Classification failed:', e);
        document.querySelector('.classification-subtitle').textContent = 'Select a category manually';
    }

    // Bind category buttons
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedCategory = btn.dataset.category;
        };
    });

    // Bind priority buttons
    document.querySelectorAll('.priority-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedPriority = btn.dataset.priority;
        };
    });

    // Save button
    document.getElementById('classification-save').onclick = async () => {
        if (!selectedCategory) {
            showToast('⚠️ Please select a category', 'warning');
            return;
        }

        const title = document.getElementById('capture-title').value || 'Untitled Capture';
        const tagsInput = document.getElementById('capture-tags').value || '';
        const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t !== '');
        const reminderHours = pendingCapture.reminderHours || 48;

        try {
            await window.cortex.saveCapture({
                imageDataUrl: pendingCapture.imageDataUrl,
                region: pendingCapture.region,
                category: selectedCategory,
                title,
                tags,
                summary: pendingCapture.summary || '',
                ocrText: pendingCapture.ocrText || '',
                priority: selectedPriority,
                reminderDate: Date.now() + (reminderHours * 3600000),
            });

            classificationOverlay.style.display = 'none';
            showToast(`${CATEGORIES[selectedCategory]?.icon || '📎'} Capture saved as ${CATEGORIES[selectedCategory]?.label || selectedCategory}!`, 'success');

            // Refresh dashboard
            if (currentView === 'dashboard') {
                await loadDashboard();
            }
        } catch (e) {
            console.error('Save failed:', e);
            showToast('❌ Failed to save capture', 'error');
        }
    };

    // Cancel button
    document.getElementById('classification-cancel').onclick = () => {
        classificationOverlay.style.display = 'none';
        pendingCapture = null;
    };
}

// ---- OCR Engine (Tesseract.js) ----
let tesseractWorker = null;

async function runOCR(imageDataUrl) {
    try {
        // Dynamic import Tesseract.js
        const Tesseract = await import('tesseract.js');

        if (!tesseractWorker) {
            tesseractWorker = await Tesseract.createWorker('eng');
        }

        const result = await tesseractWorker.recognize(imageDataUrl);
        return result.data.text || '';
    } catch (e) {
        console.error('Tesseract OCR error:', e);
        return '';
    }
}

// ---- Toast Notifications ----
export function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 300ms ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ---- Utility ----
export function formatTimeAgo(timestamp) {
    if (!timestamp) return 'Never';
    const seconds = Math.floor((Date.now() - timestamp) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return new Date(timestamp).toLocaleDateString();
}

// ---- Start ----
document.addEventListener('DOMContentLoaded', init);
