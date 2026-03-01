const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, desktopCapturer, screen, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const Store = require('electron-store');
const { v4: uuidv4 } = require('uuid');

let store = null;
let mainWindow = null;
let overlayWindow = null;
let tray = null;
let isCapturing = false;
let isDev = true;
let CAPTURES_DIR = '';

function initStore() {
    store = new Store({
        name: 'cortex-captures',
        defaults: {
            captures: [],
            settings: {
                hotkey: 'CommandOrControl+Shift+C',
                defaultCategory: 'auto',
                reminderEnabled: true,
                autoExpiry: true,
                expiryHours: 24,
                launchAtStartup: false,
                captureSound: true,
                theme: 'dark'
            }
        }
    });
    isDev = !app.isPackaged;
    CAPTURES_DIR = path.join(app.getPath('userData'), 'captures');
    if (!fs.existsSync(CAPTURES_DIR)) {
        fs.mkdirSync(CAPTURES_DIR, { recursive: true });
    }
}

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        frame: false,
        transparent: false,
        backgroundColor: '#0a0a0f',
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#0a0a0f',
            symbolColor: '#8b5cf6',
            height: 36
        },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        show: false,
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
    } else {
        mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
    }

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('close', (e) => {
        if (!app.isQuitting) {
            e.preventDefault();
            mainWindow.hide();
        }
    });
}

function createTray() {
    const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
    let trayIcon;

    if (fs.existsSync(iconPath)) {
        trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
    } else {
        // Create a simple colored icon as fallback
        trayIcon = nativeImage.createEmpty();
    }

    tray = new Tray(trayIcon);

    const contextMenu = Menu.buildFromTemplate([
        {
            label: '🧠 Open Cortex',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                }
            }
        },
        {
            label: '📸 Quick Capture',
            accelerator: 'CommandOrControl+Shift+C',
            click: () => startCapture()
        },
        { type: 'separator' },
        {
            label: '⚙️ Settings',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                    mainWindow.webContents.send('navigate', 'settings');
                }
            }
        },
        {
            label: '📊 Statistics',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                    mainWindow.webContents.send('navigate', 'stats');
                }
            }
        },
        { type: 'separator' },
        {
            label: '❌ Quit Cortex',
            click: () => {
                app.isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setToolTip('Cortex — Cognitive Capture Engine');
    tray.setContextMenu(contextMenu);

    tray.on('double-click', () => {
        if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
        }
    });
}

async function startCapture() {
    if (isCapturing) return;
    isCapturing = true;

    try {
        const sources = await desktopCapturer.getSources({
            types: ['screen'],
            thumbnailSize: { width: 1, height: 1 }
        });

        if (sources.length === 0) {
            isCapturing = false;
            return;
        }

        // Get primary display info
        const primaryDisplay = screen.getPrimaryDisplay();
        const { width, height } = primaryDisplay.size;
        const scaleFactor = primaryDisplay.scaleFactor;

        // Create overlay window for region selection
        overlayWindow = new BrowserWindow({
            x: 0,
            y: 0,
            width: width,
            height: height,
            frame: false,
            transparent: true,
            alwaysOnTop: true,
            skipTaskbar: true,
            resizable: false,
            movable: false,
            fullscreen: true,
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                contextIsolation: true,
                nodeIntegration: false,
            }
        });

        if (isDev) {
            overlayWindow.loadURL('http://localhost:5173/overlay.html');
        } else {
            overlayWindow.loadFile(path.join(__dirname, 'dist', 'overlay.html'));
        }

        overlayWindow.once('ready-to-show', () => {
            overlayWindow.show();
            overlayWindow.focus();
        });

        // Send the screen source ID to the overlay
        overlayWindow.webContents.once('did-finish-load', () => {
            overlayWindow.webContents.send('capture-source', {
                sourceId: sources[0].id,
                displayId: primaryDisplay.id,
                scaleFactor: scaleFactor,
                width: width,
                height: height
            });
        });

    } catch (err) {
        console.error('Capture error:', err);
        isCapturing = false;
    }
}

// IPC Handlers
ipcMain.handle('capture:save', async (event, data) => {
    const { imageDataUrl, region, category, title, summary, ocrText, priority, reminderDate } = data;

    const id = uuidv4();
    const timestamp = Date.now();
    const filename = `capture_${id}.png`;
    const filepath = path.join(CAPTURES_DIR, filename);

    // Save image file
    const base64Data = imageDataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(filepath, base64Data, 'base64');

    // Create capture entry
    const capture = {
        id,
        filename,
        filepath,
        category: category || 'uncategorized',
        title: title || 'Untitled Capture',
        summary: summary || '',
        ocrText: ocrText || '',
        priority: priority || 'medium',
        region: region || null,
        status: 'active',
        notes: '',
        tags: [],
        createdAt: timestamp,
        updatedAt: timestamp,
        completedAt: null,
        reminderDate: reminderDate || null,
        reminderCount: 0,
        lastRemindedAt: null,
        viewed: false,
        viewCount: 0,
    };

    const captures = store.get('captures', []);
    captures.unshift(capture);
    store.set('captures', captures);

    return capture;
});

ipcMain.handle('capture:getAll', async () => {
    return store.get('captures', []);
});

ipcMain.handle('capture:trigger', async () => {
    startCapture();
    return true;
});

ipcMain.handle('capture:getById', async (event, id) => {
    const captures = store.get('captures', []);
    return captures.find(c => c.id === id) || null;
});

ipcMain.handle('capture:update', async (event, id, updates) => {
    const captures = store.get('captures', []);
    const index = captures.findIndex(c => c.id === id);
    if (index !== -1) {
        captures[index] = { ...captures[index], ...updates, updatedAt: Date.now() };
        store.set('captures', captures);
        return captures[index];
    }
    return null;
});

ipcMain.handle('capture:delete', async (event, id) => {
    const captures = store.get('captures', []);
    const capture = captures.find(c => c.id === id);
    if (capture) {
        // Delete image file
        try {
            if (fs.existsSync(capture.filepath)) {
                fs.unlinkSync(capture.filepath);
            }
        } catch (e) { /* ignore */ }

        const filtered = captures.filter(c => c.id !== id);
        store.set('captures', filtered);
        return true;
    }
    return false;
});

ipcMain.handle('capture:getStats', async () => {
    const captures = store.get('captures', []);
    const now = Date.now();
    const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);

    const recentCaptures = captures.filter(c => c.createdAt >= thirtyDaysAgo);
    const completed = captures.filter(c => c.status === 'completed');
    const active = captures.filter(c => c.status === 'active');

    // Category breakdown
    const categories = {};
    captures.forEach(c => {
        categories[c.category] = (categories[c.category] || 0) + 1;
    });

    // Daily capture counts for last 30 days
    const dailyCounts = {};
    for (let i = 0; i < 30; i++) {
        const date = new Date(now - i * 24 * 60 * 60 * 1000);
        const key = date.toISOString().split('T')[0];
        dailyCounts[key] = 0;
    }
    recentCaptures.forEach(c => {
        const key = new Date(c.createdAt).toISOString().split('T')[0];
        if (dailyCounts.hasOwnProperty(key)) {
            dailyCounts[key]++;
        }
    });

    return {
        total: captures.length,
        active: active.length,
        completed: completed.length,
        completionRate: captures.length > 0 ? Math.round((completed.length / captures.length) * 100) : 0,
        categories,
        dailyCounts,
        recentCount: recentCaptures.length,
    };
});

ipcMain.handle('capture:getImage', async (event, filepath) => {
    try {
        if (fs.existsSync(filepath)) {
            const data = fs.readFileSync(filepath);
            return `data:image/png;base64,${data.toString('base64')}`;
        }
    } catch (e) { /* ignore */ }
    return null;
});

ipcMain.handle('settings:get', async () => {
    return store.get('settings');
});

ipcMain.handle('settings:set', async (event, updates) => {
    const currentSettings = store.get('settings');
    const newSettings = { ...currentSettings, ...updates };
    store.set('settings', newSettings);

    // Handle special settings
    if (updates.hasOwnProperty('launchAtStartup')) {
        updateStartupSetting(updates.launchAtStartup);
    }

    return newSettings;
});

ipcMain.on('overlay:region-selected', (event, data) => {
    if (overlayWindow) {
        overlayWindow.close();
        overlayWindow = null;
    }
    isCapturing = false;

    // Send to main window for classification
    if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('capture:classify', data);
    }
});

ipcMain.on('overlay:cancel', () => {
    if (overlayWindow) {
        overlayWindow.close();
        overlayWindow = null;
    }
    isCapturing = false;
});

ipcMain.on('window:minimize', () => {
    if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:maximize', () => {
    if (mainWindow) {
        if (mainWindow.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow.maximize();
        }
    }
});

ipcMain.on('window:close', () => {
    if (mainWindow) mainWindow.hide();
});

// Reminder check interval
function checkReminders() {
    const captures = store.get('captures', []);
    const now = Date.now();
    const settings = store.get('settings');

    if (!settings.reminderEnabled) return;

    captures.forEach(capture => {
        if (capture.status !== 'active') return;
        if (!capture.reminderDate) return;
        if (capture.reminderDate > now) return;
        if (capture.lastRemindedAt && (now - capture.lastRemindedAt) < 3600000) return; // Don't remind more than once per hour

        try {
            const notifier = require('node-notifier');
            notifier.notify({
                title: `🧠 Cortex Reminder`,
                message: `${capture.title}\n${capture.summary || 'You captured this — time to act on it!'}`,
                icon: path.join(__dirname, 'assets', 'icon.png'),
                sound: settings.captureSound,
                wait: true,
            });
        } catch (e) {
            // Fallback: use Electron notification
            const { Notification } = require('electron');
            if (Notification.isSupported()) {
                const notification = new Notification({
                    title: '🧠 Cortex Reminder',
                    body: `${capture.title} — ${capture.summary || 'Time to act on this capture!'}`,
                });
                notification.show();
            }
        }

        // Update reminder
        const index = captures.findIndex(c => c.id === capture.id);
        if (index !== -1) {
            captures[index].lastRemindedAt = now;
            captures[index].reminderCount++;

            // Schedule next reminder based on category
            const intervals = {
                'buy-later': [48 * 3600000, 7 * 24 * 3600000],
                'todo': [24 * 3600000, 3 * 24 * 3600000],
                'read-later': [3 * 24 * 3600000, 7 * 24 * 3600000],
                'idea': [7 * 24 * 3600000, 14 * 24 * 3600000],
                'code': [24 * 3600000, 3 * 24 * 3600000],
                'inspiration': [14 * 24 * 3600000, 30 * 24 * 3600000],
            };

            const categoryIntervals = intervals[capture.category] || [3 * 24 * 3600000, 7 * 24 * 3600000];
            const nextInterval = capture.reminderCount < 2 ? categoryIntervals[0] : categoryIntervals[1];
            captures[index].reminderDate = now + nextInterval;
        }
    });

    store.set('captures', captures);
}

// Auto-expiry for ephemeral captures
function checkAutoExpiry() {
    const settings = store.get('settings');
    if (!settings.autoExpiry) return;

    const captures = store.get('captures', []);
    const now = Date.now();
    const expiryMs = (settings.expiryHours || 24) * 3600000;

    let changed = false;
    const filtered = captures.filter(capture => {
        if (capture.category === 'ephemeral' && capture.status === 'active') {
            const isExpired = (now - capture.createdAt) > expiryMs;
            if (isExpired) {
                // Delete image file
                try {
                    if (fs.existsSync(capture.filepath)) {
                        fs.unlinkSync(capture.filepath);
                    }
                } catch (e) { /* ignore */ }
                changed = true;
                return false;
            }
        }
        return true;
    });

    if (changed) {
        store.set('captures', filtered);
        if (mainWindow) {
            mainWindow.webContents.send('captures-updated');
        }
    }
}

function updateStartupSetting(isEnabled) {
    if (app.isPackaged) {
        app.setLoginItemSettings({
            openAtLogin: isEnabled,
            path: app.getPath('exe'),
        });
    }
}

// App lifecycle
app.whenReady().then(() => {
    initStore();
    createMainWindow();
    createTray();

    const settings = store.get('settings');
    updateStartupSetting(settings.launchAtStartup);

    try {
        const hotkey = settings.hotkey || 'CommandOrControl+Shift+C';
        const success = globalShortcut.register(hotkey, () => {
            console.log(`Hotkey ${hotkey} pressed, starting capture...`);
            startCapture();
        });

        if (success) {
            console.log(`Successfully registered global hotkey: ${hotkey}`);
        } else {
            console.warn(`Failed to register global hotkey: ${hotkey}. It might be used by another application.`);
            // Try fallback
            const fallback = 'CommandOrControl+Shift+X';
            const fallbackSuccess = globalShortcut.register(fallback, () => {
                startCapture();
            });
            if (fallbackSuccess) {
                console.log(`Registered fallback hotkey: ${fallback}`);
            }
        }
    } catch (e) {
        console.error('Failed to register hotkey:', e);
    }

    // Start house keeping intervals (every 5 minutes)
    setInterval(() => {
        checkReminders();
        checkAutoExpiry();
    }, 5 * 60 * 1000);

    checkReminders();
    checkAutoExpiry();
});

app.on('window-all-closed', () => {
    // Don't quit on window close — keep in tray
});

app.on('before-quit', () => {
    app.isQuitting = true;
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});

app.on('activate', () => {
    if (mainWindow === null) {
        createMainWindow();
    } else {
        mainWindow.show();
    }
});
