import type { 
  BundleAnalysis, 
  SplittingReport, 
  ChunkData, 
  DependencyNode,
  RouteFile 
} from './types.js'

export interface BundleAnalyzerOptions {
  chunkSizeThreshold?: number
  minChunkSize?: number
  maxChunkSize?: number
  enableOptimizationHints?: boolean
}

export class BundleAnalyzer {
  private options: Required<BundleAnalyzerOptions>

  constructor(options: BundleAnalyzerOptions = {}) {
    this.options = {
      chunkSizeThreshold: 244 * 1024, // 244KB threshold for HTTP/2
      minChunkSize: 20 * 1024, // 20KB minimum chunk size
      maxChunkSize: 1024 * 1024, // 1MB maximum chunk size
      enableOptimizationHints: true,
      ...options
    }
  }

  analyzeBundleOutput(bundle: any, routes: RouteFile[] = []): BundleAnalysis {
    const chunkSizes = this.calculateChunkSizes(bundle)
    const routeToChunkMapping = this.mapRoutesToChunks(routes, bundle)
    const dependencyGraph = this.buildDependencyGraph(bundle)
    const splitGroupingEffects = this.analyzeCodeSplittingEffectiveness(chunkSizes, routes)
    const criticalPath = this.identifyCriticalPath(dependencyGraph)
    const optimizationScore = this.calculateOptimizationScore(chunkSizes, splitGroupingEffects)

    return {
      chunkSizes,
      routeToChunkMapping,
      splitGroupingEffects,
      dependencyGraph,
      criticalPath,
      optimizationScore
    }
  }

  private calculateChunkSizes(bundle: any): Record<string, number> {
    const chunkSizes: Record<string, number> = {}

    if (!bundle || typeof bundle !== 'object') {
      return chunkSizes
    }

    // Handle Vite bundle structure
    for (const [fileName, chunk] of Object.entries(bundle)) {
      if (typeof chunk === 'object' && chunk !== null && 'code' in chunk) {
        const chunkData = chunk as any
        chunkSizes[fileName] = this.calculateAssetSize(chunkData)
      }
    }

    return chunkSizes
  }

  private calculateAssetSize(chunk: any): number {
    // Calculate size from code content
    if (chunk.code) {
      return Buffer.byteLength(chunk.code, 'utf8')
    }
    
    // Fallback to map content or other indicators
    if (chunk.map) {
      return Buffer.byteLength(JSON.stringify(chunk.map), 'utf8')
    }
    
    return 0
  }

  private mapRoutesToChunks(routes: RouteFile[], bundle: any): Record<string, string[]> {
    const mapping: Record<string, string[]> = {}

    routes.forEach(route => {
      const routePath = this.normalizeRoutePath(route.filePath)
      mapping[routePath] = this.findChunksForRoute(route, bundle)
    })

    return mapping
  }

  private normalizeRoutePath(filePath: string): string {
    // Convert file path to route path (e.g., src/routes/about.tsx -> /about)
    return filePath
      .replace(/^.*\/routes\//, '/')
      .replace(/\.(tsx?|jsx?)$/, '')
      .replace(/\/index$/, '')
      .replace(/\/route$/, '')
      || '/'
  }

  private findChunksForRoute(route: RouteFile, bundle: any): string[] {
    const chunks: string[] = []
    
    // Look for chunks that might contain this route
    for (const [fileName, chunk] of Object.entries(bundle)) {
      if (typeof chunk === 'object' && chunk !== null && 'code' in chunk) {
        const chunkData = chunk as any
        
        // Check if the chunk code contains references to this route file
        if (chunkData.code && this.chunkContainsRoute(chunkData.code, route)) {
          chunks.push(fileName)
        }
      }
    }

    return chunks
  }

  private chunkContainsRoute(chunkCode: string, route: RouteFile): boolean {
    const routeFileName = route.filePath.split('/').pop()?.replace(/\.(tsx?|jsx?)$/, '') || ''
    
    // Simple heuristic: check if the chunk contains the route file name
    return chunkCode.includes(routeFileName) || chunkCode.includes(route.filePath)
  }

  private buildDependencyGraph(bundle: any): DependencyNode[] {
    const nodes: DependencyNode[] = []
    const dependencyMap = new Map<string, Set<string>>()

    // Build dependency relationships
    for (const [fileName, chunk] of Object.entries(bundle)) {
      if (typeof chunk === 'object' && chunk !== null) {
        const chunkData = chunk as any
        
        const dependencies = this.extractDependencies(chunkData)
        dependencyMap.set(fileName, new Set(dependencies))
        
        nodes.push({
          id: fileName,
          dependencies,
          dependents: [], // Will be populated in second pass
          size: this.calculateAssetSize(chunkData)
        })
      }
    }

    // Second pass: populate dependents
    nodes.forEach(node => {
      dependencyMap.forEach((deps, chunkName) => {
        if (deps.has(node.id)) {
          node.dependents.push(chunkName)
        }
      })
    })

    return nodes
  }

  private extractDependencies(chunk: any): string[] {
    const dependencies: string[] = []
    
    // Extract from imports (simplified approach)
    if (chunk.imports) {
      dependencies.push(...chunk.imports)
    }
    
    // Extract from dynamicImports
    if (chunk.dynamicImports) {
      dependencies.push(...chunk.dynamicImports)
    }
    
    return dependencies
  }

  private analyzeCodeSplittingEffectiveness(
    chunkSizes: Record<string, number>, 
    routes: RouteFile[]
  ): SplittingReport {
    const chunks = Object.entries(chunkSizes).map(([name, size]) => ({
      name,
      size,
      routes: [], // TODO: Map chunks back to routes
      dependencies: [] // TODO: Extract dependencies
    }))

    const oversplit = chunks.filter(chunk => 
      chunk.size < this.options.minChunkSize
    )
    
    const undersplit = chunks.filter(chunk => 
      chunk.size > this.options.maxChunkSize
    )

    const effectiveness = this.calculateSplittingEffectiveness(chunks, routes.length)
    const recommendations = this.generateSplittingRecommendations(oversplit, undersplit)

    return {
      effectiveness,
      oversplit,
      undersplit,
      recommendations
    }
  }

  private calculateSplittingEffectiveness(chunks: ChunkData[], routeCount: number): number {
    if (chunks.length === 0 || routeCount === 0) return 0

    // Ideal: one chunk per route (with reasonable size constraints)
    const idealChunkCount = routeCount
    const actualChunkCount = chunks.length
    
    // Penalize for too many or too few chunks
    const chunkCountScore = 1 - Math.abs(actualChunkCount - idealChunkCount) / idealChunkCount
    
    // Bonus for chunks within optimal size range
    const optimalSizeChunks = chunks.filter(chunk => 
      chunk.size >= this.options.minChunkSize && 
      chunk.size <= this.options.chunkSizeThreshold
    ).length
    
    const sizeScore = optimalSizeChunks / chunks.length

    return Math.max(0, (chunkCountScore * 0.6 + sizeScore * 0.4))
  }

  private generateSplittingRecommendations(
    oversplit: ChunkData[], 
    undersplit: ChunkData[]
  ): string[] {
    const recommendations: string[] = []

    if (oversplit.length > 0) {
      recommendations.push(
        `Consider merging ${oversplit.length} small chunks (< ${this.options.minChunkSize / 1024}KB)`
      )
      oversplit.forEach(chunk => {
        recommendations.push(`  - ${chunk.name}: ${(chunk.size / 1024).toFixed(1)}KB`)
      })
    }

    if (undersplit.length > 0) {
      recommendations.push(
        `Consider splitting ${undersplit.length} large chunks (> ${this.options.maxChunkSize / 1024}KB)`
      )
      undersplit.forEach(chunk => {
        recommendations.push(`  - ${chunk.name}: ${(chunk.size / 1024).toFixed(1)}KB`)
      })
    }

    if (oversplit.length === 0 && undersplit.length === 0) {
      recommendations.push('Code splitting appears to be well-optimized')
    }

    return recommendations
  }

  private identifyCriticalPath(dependencyGraph: DependencyNode[]): string[] {
    // Simplified critical path identification
    // In a real implementation, this would use graph algorithms
    
    const entryPoints = dependencyGraph.filter(node => node.dependents.length === 0)
    const criticalPath: string[] = []

    // Find the heaviest path from entry points
    entryPoints.forEach(entry => {
      const path = this.findHeaviestPath(entry, dependencyGraph, new Set())
      if (path.length > criticalPath.length) {
        criticalPath.splice(0, criticalPath.length, ...path)
      }
    })

    return criticalPath
  }

  private findHeaviestPath(
    node: DependencyNode, 
    graph: DependencyNode[], 
    visited: Set<string>
  ): string[] {
    if (visited.has(node.id)) return []
    
    visited.add(node.id)
    let heaviestPath = [node.id]
    let maxWeight = node.size

    node.dependencies.forEach(depId => {
      const depNode = graph.find(n => n.id === depId)
      if (depNode) {
        const subPath = this.findHeaviestPath(depNode, graph, new Set(visited))
        const pathWeight = subPath.reduce((sum, id) => {
          const pathNode = graph.find(n => n.id === id)
          return sum + (pathNode?.size || 0)
        }, 0)

        if (pathWeight > maxWeight) {
          heaviestPath = [node.id, ...subPath]
          maxWeight = node.size + pathWeight
        }
      }
    })

    return heaviestPath
  }

  private calculateOptimizationScore(
    chunkSizes: Record<string, number>, 
    splittingReport: SplittingReport
  ): number {
    // Combine multiple factors for overall optimization score
    const splittingScore = splittingReport.effectiveness
    
    // Size distribution score
    const sizes = Object.values(chunkSizes)
    const averageSize = sizes.reduce((a, b) => a + b, 0) / sizes.length
    const sizeVariance = sizes.reduce((sum, size) => 
      sum + Math.pow(size - averageSize, 2), 0
    ) / sizes.length
    
    const normalizedVariance = sizeVariance / (averageSize * averageSize)
    const sizeDistributionScore = Math.max(0, 1 - normalizedVariance)
    
    // Chunk count score (prefer moderate number of chunks)
    const chunkCount = sizes.length
    const chunkCountScore = chunkCount > 0 ? Math.min(1, 10 / chunkCount) : 0

    return (splittingScore * 0.5 + sizeDistributionScore * 0.3 + chunkCountScore * 0.2)
  }

  detectOverSplitting(chunks: ChunkData[]): ChunkData[] {
    return chunks.filter(chunk => chunk.size < this.options.minChunkSize)
  }

  detectUnderSplitting(chunks: ChunkData[]): ChunkData[] {
    return chunks.filter(chunk => chunk.size > this.options.maxChunkSize)
  }
}