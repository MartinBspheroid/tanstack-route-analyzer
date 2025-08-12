import { watch, type FSWatcher } from 'chokidar'
import { readFile, stat } from 'fs/promises'
import { join, basename, extname, dirname } from 'path'
import { glob } from 'glob'
import type { RouteFile, FileConvention, ScannerOptions } from './types.js'

export class FileSystemScanner {
  private watcher?: FSWatcher
  private options: ScannerOptions

  constructor(options: ScannerOptions) {
    this.options = {
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      routeFileIgnorePrefix: '-',
      watchMode: false,
      includeTests: false,
      ...options
    }
  }

  async scanRoutes(): Promise<RouteFile[]> {
    const routeFiles: RouteFile[] = []
    
    // Scan for route files in the routes directory
    const pattern = join(this.options.routesDirectory, '**/*.{ts,tsx,js,jsx}')
    const files = await glob(pattern, {
      ignore: this.options.includeTests ? [] : ['**/*.test.*', '**/*.spec.*']
    })

    for (const filePath of files) {
      const fileName = basename(filePath)
      
      // Skip ignored files
      if (fileName.startsWith(this.options.routeFileIgnorePrefix)) {
        continue
      }

      try {
        const content = await readFile(filePath, 'utf-8')
        const stats = await stat(filePath)
        const convention = this.detectFileConvention(fileName, dirname(filePath))

        routeFiles.push({
          filePath,
          convention,
          content,
          lastModified: stats.mtime
        })
      } catch (error) {
        console.warn(`Failed to read route file ${filePath}:`, error)
      }
    }

    return routeFiles
  }

  detectFileConvention(fileName: string, dirPath: string): FileConvention {
    const nameWithoutExt = basename(fileName, extname(fileName))
    
    // Check for different route conventions
    if (fileName === 'route.tsx' || fileName === 'route.ts') {
      return { type: 'layout', name: nameWithoutExt, params: [] }
    }
    
    if (fileName === 'index.tsx' || fileName === 'index.ts') {
      return { type: 'index', name: nameWithoutExt, params: [] }
    }
    
    if (nameWithoutExt.startsWith('$')) {
      const param = nameWithoutExt.slice(1)
      return { type: 'dynamic', name: nameWithoutExt, params: [param] }
    }
    
    if (nameWithoutExt.startsWith('_')) {
      if (nameWithoutExt.includes('.')) {
        return { type: 'breakout', name: nameWithoutExt, params: [] }
      }
      return { type: 'pathless', name: nameWithoutExt, params: [] }
    }
    
    if (fileName.includes('.lazy.')) {
      return { type: 'lazy', name: nameWithoutExt, params: [] }
    }
    
    if (fileName.startsWith(this.options.routeFileIgnorePrefix)) {
      return { type: 'ignored', name: nameWithoutExt, params: [] }
    }

    // Default to layout type
    return { type: 'layout', name: nameWithoutExt, params: [] }
  }

  watchForChanges(callback: (changes: { type: 'add' | 'change' | 'unlink', filePath: string }[]) => void): void {
    if (!this.options.watchMode) {
      throw new Error('Watch mode is not enabled. Set watchMode: true in options.')
    }

    const pattern = join(this.options.routesDirectory, '**/*.{ts,tsx,js,jsx}')
    this.watcher = watch(pattern, {
      ignored: (path: string) => {
        const fileName = basename(path)
        return fileName.startsWith(this.options.routeFileIgnorePrefix) ||
               (!this.options.includeTests && (fileName.includes('.test.') || fileName.includes('.spec.')))
      },
      persistent: true
    })

    const changes: { type: 'add' | 'change' | 'unlink', filePath: string }[] = []
    let debounceTimer: NodeJS.Timeout

    const processChanges = () => {
      if (changes.length > 0) {
        callback([...changes])
        changes.length = 0
      }
    }

    const debounceChanges = () => {
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(processChanges, 100)
    }

    this.watcher
      .on('add', (filePath: string) => {
        changes.push({ type: 'add', filePath })
        debounceChanges()
      })
      .on('change', (filePath: string) => {
        changes.push({ type: 'change', filePath })
        debounceChanges()
      })
      .on('unlink', (filePath: string) => {
        changes.push({ type: 'unlink', filePath })
        debounceChanges()
      })
      .on('error', (error) => {
        console.error('File watcher error:', error)
      })
  }

  async stopWatching(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close()
      this.watcher = undefined
    }
  }

  async getRouteTreeGenerated(): Promise<string | null> {
    try {
      return await readFile(this.options.generatedRouteTree, 'utf-8')
    } catch {
      return null
    }
  }
}