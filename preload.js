const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    getData: () => ipcRenderer.invoke('get-data'),
    saveData: (d) => ipcRenderer.invoke('save-data', d),
  saveStepBody: (payload) => ipcRenderer.invoke('save-step-body', payload),
  openStepBody: (payload) => ipcRenderer.invoke('open-step-body', payload),
  readStepBody: (payload) => ipcRenderer.invoke('read-step-body', payload),
    runCollection: (steps, items, delay, collectionName, environment, collectionId, options) =>
        ipcRenderer.invoke('run-collection', { steps, items, delay, collectionName, environment, collectionId, options }),
    stopCollection: () => ipcRenderer.invoke('stop-collection'),
    onProgress: (callback) => ipcRenderer.on('progress', (event, data) => callback(data)),
    onStop: (callback) => ipcRenderer.on('collection-stopped', () => callback()),
    sendSingleRequest: (step, testData, collectionName, environment, collectionSteps, collectionId) =>
        ipcRenderer.invoke('send-single-request', { step, testData, collectionName, collectionId, environment, collectionSteps }),
    buildCurl: (step, environment) => ipcRenderer.invoke('build-curl', { step, environment }),
    clearCookies: () => ipcRenderer.invoke('clear-cookies'),
    getDiagnostics: () => ipcRenderer.invoke('get-diagnostics'),
    parseOpenApi: (text) => ipcRenderer.invoke('parse-openapi-text', text),
    grpcUnary: (payload) => ipcRenderer.invoke('grpc-unary', payload),
    runScriptLab: (code, data, environment, timeout) =>
        ipcRenderer.invoke('run-script-lab', { code, data, environment, timeout }),
    getHistory: (query) => ipcRenderer.invoke('get-history', query),
  getHistoryEntry: (id) => ipcRenderer.invoke('get-history-entry', id),
    clearHistory: () => ipcRenderer.invoke('clear-history'),
    clearHistoryFiltered: (filters) => ipcRenderer.invoke('clear-history-filtered', filters),
    saveFile: (content, defaultName) => ipcRenderer.invoke('save-file-dialog', content, defaultName),
    saveResponseFile: (content, defaultName) => ipcRenderer.invoke('save-response-file', { content, defaultName }),
    openPostmanDialog: () => ipcRenderer.invoke('open-postman-dialog'),
    openPostmanFolderDialog: () => ipcRenderer.invoke('open-postman-folder-dialog'),
    exportAppBackup: (settings) => ipcRenderer.invoke('export-app-backup', settings),
    importAppBackup: () => ipcRenderer.invoke('import-app-backup'),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    checkForUpdates: (options) => ipcRenderer.invoke('check-for-updates', options),
    getUpdateStatus: () => ipcRenderer.invoke('get-update-status'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    quitAndInstall: () => ipcRenderer.invoke('quit-and-install'),
    updateRecentCollection: (collectionId, reason) => ipcRenderer.invoke('update-recent-collection', collectionId, reason),
    getRecentCollections: () => ipcRenderer.invoke('get-recent-collections'),
    onShowHotkeys: (callback) => ipcRenderer.on('show-hotkeys', () => callback()),
  onMenuShowTutorials: (callback) => ipcRenderer.on('menu-show-tutorials', () => callback()),
  onMenuShowReference: (callback) => ipcRenderer.on('menu-show-reference', () => callback()),
  onMenuCheckUpdates: (callback) => ipcRenderer.on('menu-check-updates', () => callback()),
  onMenuExportDiagnostics: (callback) => ipcRenderer.on('menu-export-diagnostics', () => callback()),

});

contextBridge.exposeInMainWorld('updater', {
    onUpdateStatus: (callback) => ipcRenderer.on('update-status', (event, data) => callback(data)),
    onUpdateAvailable: (callback) => ipcRenderer.on('update-available', callback),
    onUpdateDownloaded: (callback) => ipcRenderer.on('update-downloaded', callback),
    onUpdateNotAvailable: (callback) => ipcRenderer.on('update-not-available', (event, data) => callback(data)),
    onUpdateError: (callback) => ipcRenderer.on('update-error', (event, data) => callback(data)),
    onDownloadProgress: (callback) => ipcRenderer.on('update-download-progress', (event, data) => callback(data)),
});
