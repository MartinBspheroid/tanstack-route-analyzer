# @tr-analyzer/vite-plugin

Vite plugin for TanStack Start route analysis, providing real-time insights into your route structure, performance, and optimization opportunities.

## Features

- 🔍 **Real-time Route Discovery** - Automatically detects and analyzes all TanStack Start routes
- 📊 **Performance Metrics** - Tracks build times, bundle sizes, and load time estimates
- 🛡️ **Type Safety Analysis** - Validates TypeScript usage and type completeness
- 📦 **Bundle Optimization** - Analyzes code splitting effectiveness and bundle health
- 🚀 **Server Function Detection** - Identifies and analyzes server function usage
- 📋 **Smart Recommendations** - Provides actionable optimization suggestions
- 🌐 **Development Dashboard** - Real-time web interface for monitoring routes

## Installation

```bash
npm install @tr-analyzer/vite-plugin
```

## Usage

Add the plugin to your `vite.config.ts`:

```typescript
import { defineConfig } from 'vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import { tanstackRouteAnalyzer } from '@tr-analyzer/vite-plugin'

export default defineConfig({
  plugins: [
    TanStackRouterVite(),
    tanstackRouteAnalyzer({
      // Plugin options
    })
  ]
})
```

## Configuration

```typescript
interface RouteAnalyzerOptions {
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
    trackMetrics?: boolean
    reportingInterval?: number
  }

  /**
   * Analysis configuration
   */
  analysis?: {
    includeTypes?: boolean
    includeBundleAnalysis?: boolean
    includePerformance?: boolean
    includeServerFunctions?: boolean
    generateRecommendations?: boolean
  }

  /**
   * Scanner configuration
   */
  scanner?: {
    routesDirectory?: string
    generatedRouteTree?: string
    routeFileIgnorePrefix?: string
    watchMode?: boolean
    includeTests?: boolean
  }

  /**
   * Development server configuration
   */
  devServer?: {
    enabled?: boolean
    port?: number
    open?: boolean
  }
}
```

## Development Dashboard

When running in development mode, the plugin starts a web dashboard at `http://localhost:3001` (configurable) that provides:

- **Health Score Overview** - Overall project health rating
- **Route Analysis** - Detailed breakdown of each route's configuration
- **Performance Metrics** - Build times, memory usage, and load time estimates
- **Type Safety Report** - TypeScript usage and type completeness analysis
- **Bundle Analysis** - Code splitting effectiveness and optimization opportunities
- **Recommendations** - Prioritized suggestions for improvement

## Build Output

After building your project, the plugin generates:

- `route-analysis.json` - Complete analysis data in JSON format
- `route-analysis-summary.md` - Human-readable summary report

## Integration with TanStack Router

The plugin automatically integrates with the TanStack Router plugin and analyzes:

- Route file conventions (layout, index, dynamic, pathless routes)
- Route configuration exports (component, loader, beforeLoad, etc.)
- Server function usage and optimization
- Generated type definitions from routeTree.gen.ts
- Bundle chunks and code splitting patterns

## Example Configuration

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [
    TanStackRouterVite(),
    tanstackRouteAnalyzer({
      // Enable comprehensive analysis
      analysis: {
        includeTypes: true,
        includeBundleAnalysis: true,
        includePerformance: true,
        includeServerFunctions: true,
        generateRecommendations: true
      },
      
      // Configure development dashboard
      devServer: {
        enabled: true,
        port: 3001,
        open: true // Auto-open dashboard
      },
      
      // Performance tracking
      performance: {
        trackMetrics: true,
        reportingInterval: 5000
      }
    })
  ]
})
```

## CLI Integration

The plugin works seamlessly with the TR Analyzer CLI for CI/CD integration:

```bash
# Analyze routes in CI
npx tr-analyzer analyze

# Generate performance report
npx tr-analyzer report --format=json
```

## License

MIT