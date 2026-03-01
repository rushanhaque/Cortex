const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cortex', {
    // Capture operations
    saveCapture: (data) => ipcRenderer.invoke('capture:save', data),
    getAllCaptures: () => ipcRenderer.invoke('capture:getAll'),
    getCaptureById: (id) => ipcRenderer.invoke('capture:getById', id),
    updateCapture: (id, updates) => ipcRenderer.invoke('capture:update', id, updates),
    deleteCapture: (id) => ipcRenderer.invoke('capture:delete', id),
    getStats: () => ipcRenderer.invoke('capture:getStats'),
    getImage: (filepath) => ipcRenderer.invoke('capture:getImage', filepath),
    triggerCapture: () => ipcRenderer.invoke('capture:trigger'),

    // Settings
    getSettings: () => ipcRenderer.invoke('settings:get'),
    setSettings: (settings) => ipcRenderer.invoke('settings:set', settings),

    // Overlay communication
    onCaptureSource: (callback) => ipcRenderer.on('capture-source', (e, data) => callback(data)),
    sendRegionSelected: (data) => ipcRenderer.send('overlay:region-selected', data),
    sendOverlayCancel: () => ipcRenderer.send('overlay:cancel'),

    // Main window events
    onClassify: (callback) => ipcRenderer.on('capture:classify', (e, data) => callback(data)),
    onNavigate: (callback) => ipcRenderer.on('navigate', (e, view) => callback(view)),
    onCapturesUpdated: (callback) => ipcRenderer.on('captures-updated', () => callback()),

    // Window controls
    minimizeWindow: () => ipcRenderer.send('window:minimize'),
    maximizeWindow: () => ipcRenderer.send('window:maximize'),
    closeWindow: () => ipcRenderer.send('window:close'),
});
