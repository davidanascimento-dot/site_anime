// Electron main process for MangaHub
// Loads the app at http://localhost:8080 (the TanStack Start dev server)

const { app, BrowserWindow, shell } = require('electron')
const path = require('path')
const isDev = process.env.NODE_ENV === 'development' || true
const isMac = process.platform === 'darwin'

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      // Enable Node.js integration (needed for some TanStack Start features)
      nodeIntegration: true,
      contextIsolation: false,
      // Allow opening external links
    },
    // Menu bar hiding optional
    menuBarVisible: false,
  })

  if (isDev) {
    // In development, load the local dev server
    win.loadURL('http://localhost:8080')
    // Open devtools in development
    win.webContents.openDevTools()
  } else {
    // In production, load the built HTML file
    win.loadFile(path.join(__dirname, '../.output/public/index.html'))
  }

  // Handle external link clicks (open in default browser)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url)
      return { action: 'deny' }
    }
    return { action: 'allow' }
  })
}

// Wait for app to be ready
app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

// Quit when all windows are closed (not macOS)
app.on('window-all-closed', () => {
  if (!isMac) {
    app.quit()
  }
})