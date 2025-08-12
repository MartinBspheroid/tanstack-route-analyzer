import { defineConfig } from '@tanstack/start/config'
import { tanstackRouteAnalyzer } from '@tr-analyzer/vite-plugin'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import viteTsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  vite: {
    plugins: [
      viteTsconfigPaths(),
      TanStackRouterVite({
        routesDirectory: './app/routes',
        generatedRouteTree: './app/routeTree.gen.ts'
      }),
      tanstackRouteAnalyzer({
        analysis: {
          includeTypes: true,
          includeBundleAnalysis: true,
          includePerformance: true,
          includeServerFunctions: true,
          generateRecommendations: true
        },
        scanner: {
          routesDirectory: './app/routes'
        },
        devServer: {
          enabled: true,
          port: 3001,
          open: false
        }
      })
    ]
  }
})