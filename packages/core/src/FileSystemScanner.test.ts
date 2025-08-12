import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import { FileSystemScanner } from './FileSystemScanner.js'
import type { ScannerOptions } from './types.js'

// Mock fs/promises
vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  stat: vi.fn()
}))

// Mock glob
vi.mock('glob', () => ({
  glob: vi.fn()
}))

// Mock chokidar
vi.mock('chokidar', () => ({
  watch: vi.fn(() => ({
    on: vi.fn().mockReturnThis(),
    close: vi.fn().mockResolvedValue(undefined)
  }))
}))

import { readFile, stat } from 'fs/promises'
import { glob } from 'glob'

const mockReadFile = vi.mocked(readFile)
const mockStat = vi.mocked(stat)
const mockGlob = vi.mocked(glob)

describe('FileSystemScanner', () => {
  let scanner: FileSystemScanner
  let options: ScannerOptions

  beforeEach(() => {
    options = {
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      routeFileIgnorePrefix: '-',
      watchMode: false,
      includeTests: false
    }
    scanner = new FileSystemScanner(options)
    
    // Reset mocks
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('scanRoutes', () => {
    test('should scan and return route files', async () => {
      const mockFiles = [
        './src/routes/index.tsx',
        './src/routes/about.tsx',
        './src/routes/$id.tsx'
      ]
      
      mockGlob.mockResolvedValue(mockFiles as any)
      mockReadFile.mockResolvedValue('export const Route = {}')
      mockStat.mockResolvedValue({ mtime: new Date() } as any)

      const routes = await scanner.scanRoutes()

      expect(routes).toHaveLength(3)
      expect(routes[0].filePath).toBe('./src/routes/index.tsx')
      expect(routes[0].convention.type).toBe('index')
      expect(routes[1].convention.type).toBe('layout')
      expect(routes[2].convention.type).toBe('dynamic')
    })

    test('should ignore files with ignore prefix', async () => {
      const mockFiles = [
        './src/routes/index.tsx',
        './src/routes/-component.tsx'
      ]
      
      mockGlob.mockResolvedValue(mockFiles as any)
      mockReadFile.mockResolvedValue('export const Route = {}')
      mockStat.mockResolvedValue({ mtime: new Date() } as any)

      const routes = await scanner.scanRoutes()

      expect(routes).toHaveLength(1)
      expect(routes[0].filePath).toBe('./src/routes/index.tsx')
    })

    test('should handle file read errors gracefully', async () => {
      const mockFiles = ['./src/routes/broken.tsx']
      
      mockGlob.mockResolvedValue(mockFiles as any)
      mockReadFile.mockRejectedValue(new Error('File not found'))

      const routes = await scanner.scanRoutes()

      expect(routes).toHaveLength(0)
    })
  })

  describe('detectFileConvention', () => {
    test('should detect index routes', () => {
      const convention = scanner.detectFileConvention('index.tsx', './src/routes')
      expect(convention.type).toBe('index')
      expect(convention.name).toBe('index')
    })

    test('should detect dynamic routes', () => {
      const convention = scanner.detectFileConvention('$id.tsx', './src/routes')
      expect(convention.type).toBe('dynamic')
      expect(convention.params).toEqual(['id'])
    })

    test('should detect pathless routes', () => {
      const convention = scanner.detectFileConvention('_layout.tsx', './src/routes')
      expect(convention.type).toBe('pathless')
    })

    test('should detect breakout routes', () => {
      const convention = scanner.detectFileConvention('_.breakout.tsx', './src/routes')
      expect(convention.type).toBe('breakout')
    })

    test('should detect lazy routes', () => {
      const convention = scanner.detectFileConvention('route.lazy.tsx', './src/routes')
      expect(convention.type).toBe('lazy')
    })

    test('should detect layout routes as default', () => {
      const convention = scanner.detectFileConvention('custom.tsx', './src/routes')
      expect(convention.type).toBe('layout')
    })
  })

  describe('getRouteTreeGenerated', () => {
    test('should return generated route tree content', async () => {
      const mockContent = 'export const routeTree = {}'
      mockReadFile.mockResolvedValue(mockContent)

      const result = await scanner.getRouteTreeGenerated()

      expect(result).toBe(mockContent)
      expect(mockReadFile).toHaveBeenCalledWith('./src/routeTree.gen.ts', 'utf-8')
    })

    test('should return null if file does not exist', async () => {
      mockReadFile.mockRejectedValue(new Error('File not found'))

      const result = await scanner.getRouteTreeGenerated()

      expect(result).toBeNull()
    })
  })
})