import type { PerformanceReport, RouteFile } from './types.js'

export interface PerformanceMetricsOptions {
  trackMemory?: boolean
  trackBuildTime?: boolean
  estimateLoadTimes?: boolean
  networkSpeed?: 'slow-3g' | 'fast-3g' | 'broadband'
}

export class PerformanceMetrics {
  private startTime?: number
  private endTime?: number
  private options: Required<PerformanceMetricsOptions>

  constructor(options: PerformanceMetricsOptions = {}) {
    this.options = {
      trackMemory: true,
      trackBuildTime: true,
      estimateLoadTimes: true,
      networkSpeed: 'fast-3g',
      ...options
    }
  }

  startBuildTracking(): void {
    if (this.options.trackBuildTime) {
      this.startTime = performance.now()
    }
  }

  endBuildTracking(): void {
    if (this.options.trackBuildTime) {
      this.endTime = performance.now()
    }
  }

  collectBuildMetrics(analysisStartTime?: number): {
    buildTime: number
    analysisTime: number
    memoryUsage: number
  } {
    const buildTime = this.startTime && this.endTime 
      ? this.endTime - this.startTime 
      : 0

    const analysisTime = analysisStartTime 
      ? performance.now() - analysisStartTime 
      : 0

    const memoryUsage = this.options.trackMemory 
      ? this.getCurrentMemoryUsage() 
      : 0

    return {
      buildTime,
      analysisTime,
      memoryUsage
    }
  }

  private getCurrentMemoryUsage(): number {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      const usage = process.memoryUsage()
      return usage.heapUsed / 1024 / 1024 // Convert to MB
    }
    return 0
  }

  calculateRouteLoadTimes(
    routes: RouteFile[], 
    chunkSizes: Record<string, number>
  ): Record<string, number> {
    const loadTimes: Record<string, number> = {}

    if (!this.options.estimateLoadTimes) {
      return loadTimes
    }

    const networkSpeed = this.getNetworkSpeed()

    routes.forEach(route => {
      const routePath = this.normalizeRoutePath(route.filePath)
      const estimatedSize = this.estimateRouteSize(route, chunkSizes)
      
      // Base load time calculation: size / speed + parsing overhead
      const networkTime = estimatedSize / networkSpeed
      const parseTime = this.estimateParseTime(estimatedSize)
      
      loadTimes[routePath] = networkTime + parseTime
    })

    return loadTimes
  }

  private getNetworkSpeed(): number {
    // Return bytes per millisecond for different network conditions
    switch (this.options.networkSpeed) {
      case 'slow-3g':
        return 50 // ~400 kbps
      case 'fast-3g':
        return 200 // ~1.6 mbps
      case 'broadband':
        return 1250 // ~10 mbps
      default:
        return 200
    }
  }

  private normalizeRoutePath(filePath: string): string {
    return filePath
      .replace(/^.*\/routes\//, '/')
      .replace(/\.(tsx?|jsx?)$/, '')
      .replace(/\/index$/, '')
      .replace(/\/route$/, '')
      || '/'
  }

  private estimateRouteSize(route: RouteFile, chunkSizes: Record<string, number>): number {
    // Try to find associated chunks
    const routeName = route.filePath.split('/').pop()?.replace(/\.(tsx?|jsx?)$/, '') || ''
    
    // Look for chunks that might contain this route
    let totalSize = 0
    for (const [chunkName, size] of Object.entries(chunkSizes)) {
      if (chunkName.includes(routeName) || chunkName.includes('route')) {
        totalSize += size
      }
    }

    // If no specific chunks found, estimate based on file content
    if (totalSize === 0) {
      totalSize = Buffer.byteLength(route.content, 'utf8')
      // Add estimated minified/compressed size overhead
      totalSize *= 0.7 // Assume 30% compression
    }

    return totalSize
  }

  private estimateParseTime(sizeInBytes: number): number {
    // Rough estimates for JavaScript parsing time
    // Based on empirical data for modern V8 engine
    const sizeInKB = sizeInBytes / 1024
    
    if (sizeInKB < 50) {
      return sizeInKB * 0.1 // ~0.1ms per KB for small files
    } else if (sizeInKB < 500) {
      return sizeInKB * 0.2 // ~0.2ms per KB for medium files
    } else {
      return sizeInKB * 0.4 // ~0.4ms per KB for large files
    }
  }

  analyzeBundleOptimization(
    chunkSizes: Record<string, number>,
    routes: RouteFile[]
  ): number {
    if (Object.keys(chunkSizes).length === 0) return 0

    const sizes = Object.values(chunkSizes)
    const totalSize = sizes.reduce((sum, size) => sum + size, 0)
    const averageSize = totalSize / sizes.length
    const routeCount = routes.length

    // Factors that contribute to optimization score
    const factors: { name: string, score: number, weight: number }[] = []

    // 1. Size consistency (avoid huge variations)
    const sizeVariance = sizes.reduce((sum, size) => 
      sum + Math.pow(size - averageSize, 2), 0
    ) / sizes.length
    const coefficientOfVariation = Math.sqrt(sizeVariance) / averageSize
    const consistencyScore = Math.max(0, 1 - coefficientOfVariation)
    factors.push({ name: 'consistency', score: consistencyScore, weight: 0.2 })

    // 2. Chunk count vs route count (ideal ratio)
    const chunkToRouteRatio = sizes.length / Math.max(1, routeCount)
    const ratioScore = chunkToRouteRatio > 0.5 && chunkToRouteRatio < 2 ? 1 : 
      Math.max(0, 1 - Math.abs(1 - chunkToRouteRatio))
    factors.push({ name: 'ratio', score: ratioScore, weight: 0.3 })

    // 3. Optimal size distribution
    const optimalRange = { min: 20 * 1024, max: 250 * 1024 } // 20KB - 250KB
    const optimallySizedChunks = sizes.filter(size => 
      size >= optimalRange.min && size <= optimalRange.max
    ).length
    const sizeScore = optimallySizedChunks / sizes.length
    factors.push({ name: 'size', score: sizeScore, weight: 0.3 })

    // 4. Total bundle size efficiency
    const averageSizeKB = averageSize / 1024
    const efficiencyScore = averageSizeKB < 100 ? 1 : 
      Math.max(0, 1 - (averageSizeKB - 100) / 200)
    factors.push({ name: 'efficiency', score: efficiencyScore, weight: 0.2 })

    // Calculate weighted score
    const totalScore = factors.reduce((sum, factor) => 
      sum + (factor.score * factor.weight), 0
    )

    return Math.min(1, Math.max(0, totalScore))
  }

  generatePerformanceReport(
    routes: RouteFile[],
    chunkSizes: Record<string, number> = {},
    buildMetrics?: { buildTime: number, analysisTime: number, memoryUsage: number }
  ): PerformanceReport {
    const routeLoadTimes = this.calculateRouteLoadTimes(routes, chunkSizes)
    const bundleOptimization = this.analyzeBundleOptimization(chunkSizes, routes)
    
    const defaultBuildMetrics = {
      buildTime: 0,
      analysisTime: 0,
      memoryUsage: this.getCurrentMemoryUsage()
    }

    const metrics = buildMetrics || defaultBuildMetrics

    return {
      buildTime: metrics.buildTime,
      analysisTime: metrics.analysisTime,
      routeCount: routes.length,
      fileCount: routes.length,
      memoryUsage: metrics.memoryUsage,
      routeLoadTimes,
      bundleOptimization
    }
  }

  // Utility methods for performance monitoring
  measureAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now()
    return fn().finally(() => {
      const duration = performance.now() - start
      console.debug(`[PerformanceMetrics] ${label}: ${duration.toFixed(2)}ms`)
    })
  }

  measure<T>(label: string, fn: () => T): T {
    const start = performance.now()
    try {
      return fn()
    } finally {
      const duration = performance.now() - start
      console.debug(`[PerformanceMetrics] ${label}: ${duration.toFixed(2)}ms`)
    }
  }
}