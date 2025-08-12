import { FileSystemScanner } from './FileSystemScanner.js'
import { RouteFileParser } from './RouteFileParser.js'
import { TypeScriptAnalyzer } from './TypeScriptAnalyzer.js'
import { BundleAnalyzer } from './BundleAnalyzer.js'
import { PerformanceMetrics } from './PerformanceMetrics.js'
import type { 
  AnalysisOptions, 
  AnalysisResult, 
  ScannerOptions,
  Recommendation,
  RouteAnalysis 
} from './types.js'

export class AnalysisEngine {
  private fileScanner: FileSystemScanner
  private routeParser: RouteFileParser
  private typeAnalyzer: TypeScriptAnalyzer
  private bundleAnalyzer: BundleAnalyzer
  private performanceMetrics: PerformanceMetrics

  constructor(
    scannerOptions: ScannerOptions,
    private analysisOptions: AnalysisOptions = {}
  ) {
    this.fileScanner = new FileSystemScanner(scannerOptions)
    this.routeParser = new RouteFileParser()
    this.typeAnalyzer = new TypeScriptAnalyzer()
    this.bundleAnalyzer = new BundleAnalyzer()
    this.performanceMetrics = new PerformanceMetrics()

    // Set default analysis options
    this.analysisOptions = {
      includeTypes: true,
      includeBundleAnalysis: true,
      includePerformance: true,
      includeServerFunctions: true,
      generateRecommendations: true,
      ...analysisOptions
    }
  }

  async analyze(bundle?: any): Promise<AnalysisResult> {
    const analysisStart = performance.now()
    this.performanceMetrics.startBuildTracking()

    try {
      // 1. Discover route files
      const routes = await this.fileScanner.scanRoutes()
      
      // 2. Parse and analyze each route
      const routeAnalyses: RouteAnalysis[] = []
      
      if (this.analysisOptions.includeTypes) {
        const filePaths = routes.map(r => r.filePath)
        await this.typeAnalyzer.initialize(filePaths)
      }

      for (const route of routes) {
        let analysis = this.routeParser.parseRouteFile(route)
        
        // Enhance with type analysis if enabled
        if (this.analysisOptions.includeTypes) {
          const typeAnalysis = await this.typeAnalyzer.analyzeRouteFile(route)
          analysis.typeAnalysis = typeAnalysis
        }
        
        routeAnalyses.push(analysis)
      }

      // 3. Bundle analysis
      let bundleAnalysis
      if (this.analysisOptions.includeBundleAnalysis && bundle) {
        bundleAnalysis = this.bundleAnalyzer.analyzeBundleOutput(bundle, routes)
      } else {
        // Provide default bundle analysis structure
        bundleAnalysis = {
          chunkSizes: {},
          routeToChunkMapping: {},
          splitGroupingEffects: {
            effectiveness: 0,
            oversplit: [],
            undersplit: [],
            recommendations: ['Bundle analysis not available - no bundle provided']
          },
          dependencyGraph: [],
          criticalPath: [],
          optimizationScore: 0
        }
      }

      // 4. Performance analysis
      this.performanceMetrics.endBuildTracking()
      const buildMetrics = this.performanceMetrics.collectBuildMetrics(analysisStart)
      
      let performanceReport
      if (this.analysisOptions.includePerformance) {
        performanceReport = this.performanceMetrics.generatePerformanceReport(
          routes,
          bundleAnalysis.chunkSizes,
          buildMetrics
        )
      } else {
        performanceReport = {
          buildTime: buildMetrics.buildTime,
          analysisTime: buildMetrics.analysisTime,
          routeCount: routes.length,
          fileCount: routes.length,
          memoryUsage: buildMetrics.memoryUsage,
          routeLoadTimes: {},
          bundleOptimization: 0
        }
      }

      // 5. Generate recommendations
      const recommendations = this.analysisOptions.generateRecommendations
        ? this.generateRecommendations(routeAnalyses, bundleAnalysis, performanceReport)
        : []

      // 6. Calculate health score
      const healthScore = this.calculateHealthScore(
        routeAnalyses, 
        bundleAnalysis, 
        performanceReport
      )

      return {
        routes: routeAnalyses,
        bundle: bundleAnalysis,
        performance: performanceReport,
        recommendations,
        healthScore
      }

    } finally {
      // Clean up
      this.typeAnalyzer.dispose()
    }
  }

  private generateRecommendations(
    routes: RouteAnalysis[],
    bundle: any,
    performance: any
  ): Recommendation[] {
    const recommendations: Recommendation[] = []

    // Type safety recommendations
    if (this.analysisOptions.includeTypes) {
      routes.forEach(route => {
        if (route.typeAnalysis.completeness < 0.8) {
          recommendations.push({
            type: 'type-safety',
            severity: 'medium',
            message: `Route ${route.file.filePath} has incomplete type coverage (${Math.round(route.typeAnalysis.completeness * 100)}%)`,
            filePath: route.file.filePath,
            suggestedFix: 'Add explicit type annotations for route exports'
          })
        }

        route.typeAnalysis.typeErrors.forEach(error => {
          recommendations.push({
            type: 'type-safety',
            severity: error.severity === 'error' ? 'high' : 'medium',
            message: error.message,
            filePath: error.filePath,
            suggestedFix: 'Fix TypeScript type error'
          })
        })
      })
    }

    // Bundle optimization recommendations
    if (this.analysisOptions.includeBundleAnalysis) {
      if (bundle.optimizationScore < 0.7) {
        recommendations.push({
          type: 'code-splitting',
          severity: 'medium',
          message: `Bundle optimization score is low (${Math.round(bundle.optimizationScore * 100)}%)`,
          suggestedFix: 'Review code splitting strategy and chunk sizes'
        })
      }

      // Add specific splitting recommendations
      bundle.splitGroupingEffects.recommendations.forEach((rec: string) => {
        recommendations.push({
          type: 'code-splitting',
          severity: 'low',
          message: rec
        })
      })
    }

    // Performance recommendations
    if (this.analysisOptions.includePerformance) {
      if (performance.buildTime > 10000) { // > 10 seconds
        recommendations.push({
          type: 'performance',
          severity: 'medium',
          message: `Build time is slow (${(performance.buildTime / 1000).toFixed(1)}s)`,
          suggestedFix: 'Consider optimizing build configuration or reducing bundle size'
        })
      }

      if (performance.memoryUsage > 512) { // > 512MB
        recommendations.push({
          type: 'performance',
          severity: 'medium',
          message: `High memory usage during analysis (${performance.memoryUsage.toFixed(1)}MB)`,
          suggestedFix: 'Consider analyzing routes in batches or optimizing memory usage'
        })
      }

      // Route-specific performance recommendations
      Object.entries(performance.routeLoadTimes).forEach(([route, loadTime]: [string, any]) => {
        if (loadTime > 1000) { // > 1 second
          recommendations.push({
            type: 'performance',
            severity: 'high',
            message: `Route ${route} has slow estimated load time (${(loadTime / 1000).toFixed(1)}s)`,
            suggestedFix: 'Consider code splitting or reducing route bundle size'
          })
        }
      })
    }

    // Dead code detection
    const unusedRoutes = this.detectUnusedRoutes(routes)
    unusedRoutes.forEach(route => {
      recommendations.push({
        type: 'dead-code',
        severity: 'low',
        message: `Route ${route.file.filePath} may not be referenced in the route tree`,
        filePath: route.file.filePath,
        suggestedFix: 'Verify route is properly configured or remove if unused'
      })
    })

    return recommendations.sort((a, b) => {
      const severityOrder = { 'high': 3, 'medium': 2, 'low': 1 }
      return severityOrder[b.severity] - severityOrder[a.severity]
    })
  }

  private detectUnusedRoutes(routes: RouteAnalysis[]): RouteAnalysis[] {
    // Simple heuristic: routes that don't export standard route configuration
    return routes.filter(route => {
      const hasRouteConfig = !!(
        route.component || 
        route.loader || 
        route.beforeLoad
      )
      return !hasRouteConfig
    })
  }

  private calculateHealthScore(
    routes: RouteAnalysis[],
    bundle: any,
    performance: any
  ): number {
    const factors: { name: string, score: number, weight: number }[] = []

    // Type safety score
    if (this.analysisOptions.includeTypes) {
      const typeScores = routes.map(r => r.typeAnalysis.completeness)
      const avgTypeScore = typeScores.reduce((a, b) => a + b, 0) / typeScores.length
      factors.push({ name: 'types', score: avgTypeScore, weight: 0.3 })
    }

    // Bundle optimization score
    if (this.analysisOptions.includeBundleAnalysis) {
      factors.push({ name: 'bundle', score: bundle.optimizationScore, weight: 0.3 })
    }

    // Performance score
    if (this.analysisOptions.includePerformance) {
      const perfScore = Math.min(1, Math.max(0, 
        1 - (performance.buildTime / 30000) // Normalize to 30s max
      ))
      factors.push({ name: 'performance', score: perfScore, weight: 0.2 })
    }

    // Code quality score (based on errors and warnings)
    const errorCount = routes.reduce((sum, route) => 
      sum + route.typeAnalysis.typeErrors.length, 0
    )
    const qualityScore = Math.max(0, 1 - (errorCount / routes.length))
    factors.push({ name: 'quality', score: qualityScore, weight: 0.2 })

    // Calculate weighted average
    const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0)
    const weightedScore = factors.reduce((sum, f) => 
      sum + (f.score * f.weight), 0
    )

    return totalWeight > 0 ? weightedScore / totalWeight : 0
  }

  // Watch mode for continuous analysis
  startWatching(callback: (result: AnalysisResult) => void): void {
    this.fileScanner.watchForChanges(async (changes) => {
      console.log(`Route files changed: ${changes.map(c => c.filePath).join(', ')}`)
      
      try {
        const result = await this.analyze()
        callback(result)
      } catch (error) {
        console.error('Error during file change analysis:', error)
      }
    })
  }

  async stopWatching(): Promise<void> {
    await this.fileScanner.stopWatching()
  }
}