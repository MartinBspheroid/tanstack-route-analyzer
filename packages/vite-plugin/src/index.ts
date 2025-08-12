import type { Plugin, ViteDevServer } from 'vite'
import { AnalysisEngine, type ScannerOptions, type AnalysisOptions } from '@tr-analyzer/core'
import { RouteAnalyzerDevServer } from './dev-server.js'

export interface RouteAnalyzerOptions {
  /**
   * Enable the route analyzer plugin
   * @default true
   */
  enabled?: boolean

  /**
   * Output directory for analysis results
   * @default './route-analysis'
   */
  outputDir?: string

  /**
   * Include source maps in analysis
   * @default true
   */
  includeSourceMaps?: boolean

  /**
   * Performance tracking configuration
   */
  performance?: {
    /**
     * Track build and analysis metrics
     * @default true
     */
    trackMetrics?: boolean

    /**
     * Interval for performance reporting (ms)
     * @default 5000
     */
    reportingInterval?: number
  }

  /**
   * Analysis configuration
   */
  analysis?: AnalysisOptions

  /**
   * Scanner configuration
   */
  scanner?: Partial<ScannerOptions>

  /**
   * Development server configuration
   */
  devServer?: {
    /**
     * Enable development server
     * @default true
     */
    enabled?: boolean

    /**
     * Development server port
     * @default 3001
     */
    port?: number

    /**
     * Open dashboard in browser on start
     * @default false
     */
    open?: boolean
  }
}

export function tanstackRouteAnalyzer(
  options: RouteAnalyzerOptions = {}
): Plugin {
  // Set default options
  const resolvedOptions: Required<RouteAnalyzerOptions> = {
    enabled: true,
    outputDir: './route-analysis',
    includeSourceMaps: true,
    performance: {
      trackMetrics: true,
      reportingInterval: 5000,
      ...options.performance
    },
    analysis: {
      includeTypes: true,
      includeBundleAnalysis: true,
      includePerformance: true,
      includeServerFunctions: true,
      generateRecommendations: true,
      ...options.analysis
    },
    scanner: {
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      routeFileIgnorePrefix: '-',
      watchMode: true,
      includeTests: false,
      ...options.scanner
    },
    devServer: {
      enabled: true,
      port: 3001,
      open: false,
      ...options.devServer
    }
  }

  if (!resolvedOptions.enabled) {
    return {
      name: 'tanstack-route-analyzer',
      // Return empty plugin when disabled
    }
  }

  let analysisEngine: AnalysisEngine
  let devServer: RouteAnalyzerDevServer | undefined
  let viteConfig: any
  let viteDevServer: ViteDevServer | undefined
  let lastAnalysisResult: any

  return {
    name: 'tanstack-route-analyzer',
    
    configResolved(config) {
      viteConfig = config
      console.log('[TanStack Route Analyzer] Plugin initialized')
      
      // Initialize analysis engine
      analysisEngine = new AnalysisEngine(
        resolvedOptions.scanner as ScannerOptions,
        resolvedOptions.analysis
      )
    },

    configureServer(server) {
      if (resolvedOptions.devServer.enabled) {
        viteDevServer = server
        devServer = new RouteAnalyzerDevServer(
          resolvedOptions.devServer.port,
          analysisEngine
        )

        // Start development server
        devServer.start().then(() => {
          console.log(`[TanStack Route Analyzer] Dashboard available at http://localhost:${resolvedOptions.devServer.port}`)
          
          if (resolvedOptions.devServer.open) {
            import('open').then(({ default: open }) => {
              open(`http://localhost:${resolvedOptions.devServer.port}`)
            }).catch(() => {
              // Ignore error if 'open' package is not available
            })
          }
        }).catch((error) => {
          console.warn('[TanStack Route Analyzer] Failed to start dev server:', error)
        })

        // Set up file watching for real-time updates
        if (resolvedOptions.scanner.watchMode) {
          analysisEngine.startWatching((result) => {
            lastAnalysisResult = result
            devServer?.broadcastUpdate(result)
          })
        }
      }
    },

    async buildStart() {
      console.log('[TanStack Route Analyzer] Starting route analysis...')
      
      try {
        // Perform initial analysis
        lastAnalysisResult = await analysisEngine.analyze()
        console.log(`[TanStack Route Analyzer] Analyzed ${lastAnalysisResult.routes.length} routes`)
        
        // Log health score
        const healthScore = Math.round(lastAnalysisResult.healthScore * 100)
        console.log(`[TanStack Route Analyzer] Project health score: ${healthScore}%`)

        // Log critical recommendations
        const criticalRecommendations = lastAnalysisResult.recommendations
          .filter((rec: any) => rec.severity === 'high')
          .slice(0, 3)
        
        if (criticalRecommendations.length > 0) {
          console.log('[TanStack Route Analyzer] Critical recommendations:')
          criticalRecommendations.forEach((rec: any) => {
            console.log(`  - ${rec.message}`)
          })
        }

      } catch (error) {
        console.error('[TanStack Route Analyzer] Analysis failed:', error)
      }
    },

    resolveId(id) {
      // Track route file imports for dependency analysis
      if (id.includes('/routes/') && (id.endsWith('.ts') || id.endsWith('.tsx'))) {
        return null // Let Vite handle the resolution normally
      }
      return null
    },

    transform(code, id) {
      // Analyze route files as they're transformed
      if (id.includes('/routes/') && (id.endsWith('.ts') || id.endsWith('.tsx'))) {
        // We could enhance the code here or collect metrics
        // For now, just pass through
        return null
      }
      return null
    },

    generateBundle(bundleOptions, bundle) {
      if (!lastAnalysisResult) {
        console.warn('[TanStack Route Analyzer] No analysis result available for bundle analysis')
        return
      }

      try {
        // Perform bundle analysis with the generated bundle
        analysisEngine.analyze(bundle).then((updatedResult) => {
          lastAnalysisResult = updatedResult
          
          // Output analysis results
          this.emitFile({
            type: 'asset',
            fileName: 'route-analysis.json',
            source: JSON.stringify(updatedResult, null, 2)
          })

          // Generate summary report
          const summary = this.generateSummaryReport(updatedResult)
          this.emitFile({
            type: 'asset',
            fileName: 'route-analysis-summary.md',
            source: summary
          })

          console.log('[TanStack Route Analyzer] Bundle analysis completed')
          console.log(`[TanStack Route Analyzer] Final health score: ${Math.round(updatedResult.healthScore * 100)}%`)
          
        }).catch((error) => {
          console.error('[TanStack Route Analyzer] Bundle analysis failed:', error)
        })

      } catch (error) {
        console.error('[TanStack Route Analyzer] Error during bundle generation:', error)
      }
    },

    generateSummaryReport(result: any): string {
      const { routes, bundle, performance, recommendations, healthScore } = result
      
      return `# TanStack Route Analysis Summary

## Overview
- **Routes Analyzed**: ${routes.length}
- **Health Score**: ${Math.round(healthScore * 100)}%
- **Build Time**: ${(performance.buildTime / 1000).toFixed(2)}s
- **Memory Usage**: ${performance.memoryUsage.toFixed(1)}MB

## Bundle Analysis
- **Chunks**: ${Object.keys(bundle.chunkSizes).length}
- **Optimization Score**: ${Math.round(bundle.optimizationScore * 100)}%
- **Total Bundle Size**: ${Object.values(bundle.chunkSizes).reduce((a: number, b: number) => a + b, 0)} bytes

## Type Safety
${routes.map((route: any) => {
  const completeness = Math.round(route.typeAnalysis.completeness * 100)
  return `- \`${route.file.filePath}\`: ${completeness}% type coverage`
}).join('\n')}

## Recommendations
${recommendations.slice(0, 10).map((rec: any) => 
  `- **${rec.severity.toUpperCase()}**: ${rec.message}`
).join('\n')}

${recommendations.length > 10 ? `\n... and ${recommendations.length - 10} more recommendations` : ''}

---
Generated by TanStack Route Analyzer v${require('../package.json').version}
`
    },

    async closeBundle() {
      // Cleanup
      if (devServer) {
        await devServer.stop()
      }
      
      if (analysisEngine) {
        await analysisEngine.stopWatching()
      }
      
      console.log('[TanStack Route Analyzer] Plugin cleanup completed')
    }
  }
}

export default tanstackRouteAnalyzer