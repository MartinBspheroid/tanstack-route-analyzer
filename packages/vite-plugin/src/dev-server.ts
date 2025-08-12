import { createServer, type Server } from 'http'
import { parse } from 'url'
import { readFile } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import type { AnalysisEngine } from '@tr-analyzer/core'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export class RouteAnalyzerDevServer {
  private server?: Server
  private clients: Set<any> = new Set()
  private currentAnalysisResult: any = null

  constructor(
    private port: number,
    private analysisEngine: AnalysisEngine
  ) {}

  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = createServer(async (req, res) => {
        try {
          await this.handleRequest(req, res)
        } catch (error) {
          console.error('Dev server request error:', error)
          res.statusCode = 500
          res.end('Internal Server Error')
        }
      })

      this.server.listen(this.port, () => {
        console.log(`Route Analyzer Dev Server listening on port ${this.port}`)
        resolve()
      })

      this.server.on('error', reject)
    })
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('Route Analyzer Dev Server stopped')
          resolve()
        })
      } else {
        resolve()
      }
    })
  }

  private async handleRequest(req: any, res: any): Promise<void> {
    const parsedUrl = parse(req.url, true)
    const pathname = parsedUrl.pathname

    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
      res.statusCode = 200
      res.end()
      return
    }

    switch (pathname) {
      case '/':
        await this.serveDashboard(res)
        break
        
      case '/api/analysis':
        await this.serveAnalysisData(res)
        break
        
      case '/api/refresh':
        await this.refreshAnalysis(res)
        break
        
      case '/ws':
        await this.handleWebSocket(req, res)
        break
        
      default:
        await this.serveStaticFile(pathname, res)
    }
  }

  private async serveDashboard(res: any): Promise<void> {
    try {
      const dashboardHtml = await this.generateDashboardHtml()
      res.setHeader('Content-Type', 'text/html')
      res.statusCode = 200
      res.end(dashboardHtml)
    } catch (error) {
      console.error('Error serving dashboard:', error)
      res.statusCode = 500
      res.end('Error loading dashboard')
    }
  }

  private async serveAnalysisData(res: any): Promise<void> {
    try {
      if (!this.currentAnalysisResult) {
        this.currentAnalysisResult = await this.analysisEngine.analyze()
      }
      
      res.setHeader('Content-Type', 'application/json')
      res.statusCode = 200
      res.end(JSON.stringify(this.currentAnalysisResult))
    } catch (error) {
      console.error('Error serving analysis data:', error)
      res.statusCode = 500
      res.end(JSON.stringify({ error: 'Failed to generate analysis' }))
    }
  }

  private async refreshAnalysis(res: any): Promise<void> {
    try {
      this.currentAnalysisResult = await this.analysisEngine.analyze()
      
      // Broadcast update to connected clients
      this.broadcastUpdate(this.currentAnalysisResult)
      
      res.setHeader('Content-Type', 'application/json')
      res.statusCode = 200
      res.end(JSON.stringify({ success: true, message: 'Analysis refreshed' }))
    } catch (error) {
      console.error('Error refreshing analysis:', error)
      res.statusCode = 500
      res.end(JSON.stringify({ error: 'Failed to refresh analysis' }))
    }
  }

  private async handleWebSocket(req: any, res: any): Promise<void> {
    // Simple WebSocket implementation for real-time updates
    // In a production implementation, you'd want to use a proper WebSocket library
    res.setHeader('Connection', 'Upgrade')
    res.setHeader('Upgrade', 'websocket')
    res.statusCode = 101
    res.end()
    
    // Add client to the set for broadcasting
    this.clients.add(res)
    
    res.on('close', () => {
      this.clients.delete(res)
    })
  }

  private async serveStaticFile(pathname: string, res: any): Promise<void> {
    // Serve static assets for the dashboard
    const safePath = pathname.replace(/\.\./g, '').replace(/^\/+/, '')
    
    try {
      // For now, return a simple 404. In a real implementation,
      // you'd serve actual static files (CSS, JS, etc.)
      res.statusCode = 404
      res.end('Not Found')
    } catch (error) {
      res.statusCode = 500
      res.end('Server Error')
    }
  }

  private async generateDashboardHtml(): Promise<string> {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>TanStack Route Analyzer</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f5f5f5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #eee;
        }
        .metrics {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .metric {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
        }
        .metric-value {
            font-size: 2em;
            font-weight: bold;
            color: #2563eb;
        }
        .metric-label {
            color: #666;
            margin-top: 5px;
        }
        .routes-list {
            margin-top: 30px;
        }
        .route-item {
            padding: 15px;
            border: 1px solid #ddd;
            border-radius: 6px;
            margin-bottom: 10px;
            background: #fafafa;
        }
        .route-path {
            font-family: monospace;
            font-weight: bold;
            color: #1f2937;
        }
        .route-details {
            font-size: 0.9em;
            color: #666;
            margin-top: 5px;
        }
        .recommendations {
            margin-top: 30px;
        }
        .recommendation {
            padding: 12px;
            margin-bottom: 8px;
            border-radius: 6px;
            border-left: 4px solid;
        }
        .recommendation.high {
            background: #fef2f2;
            border-color: #dc2626;
        }
        .recommendation.medium {
            background: #fef3c7;
            border-color: #d97706;
        }
        .recommendation.low {
            background: #f0f9ff;
            border-color: #2563eb;
        }
        .refresh-btn {
            background: #2563eb;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
        }
        .refresh-btn:hover {
            background: #1d4ed8;
        }
        .loading {
            text-align: center;
            padding: 40px;
            color: #666;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 TanStack Route Analyzer</h1>
            <p>Real-time analysis and optimization insights for your TanStack Start routes</p>
            <button class="refresh-btn" onclick="refreshAnalysis()">Refresh Analysis</button>
        </div>
        
        <div id="content" class="loading">
            <p>Loading analysis...</p>
        </div>
    </div>

    <script>
        let analysisData = null;
        
        async function loadAnalysis() {
            try {
                const response = await fetch('/api/analysis');
                analysisData = await response.json();
                renderDashboard();
            } catch (error) {
                console.error('Failed to load analysis:', error);
                document.getElementById('content').innerHTML = 
                    '<p style="color: red;">Failed to load analysis data</p>';
            }
        }
        
        async function refreshAnalysis() {
            document.getElementById('content').innerHTML = '<p class="loading">Refreshing analysis...</p>';
            try {
                await fetch('/api/refresh', { method: 'POST' });
                await loadAnalysis();
            } catch (error) {
                console.error('Failed to refresh analysis:', error);
            }
        }
        
        function renderDashboard() {
            if (!analysisData) return;
            
            const { routes, performance, recommendations, healthScore } = analysisData;
            
            const html = \`
                <div class="metrics">
                    <div class="metric">
                        <div class="metric-value">\${Math.round(healthScore * 100)}%</div>
                        <div class="metric-label">Health Score</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${routes.length}</div>
                        <div class="metric-label">Routes</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${(performance.buildTime / 1000).toFixed(2)}s</div>
                        <div class="metric-label">Build Time</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${performance.memoryUsage.toFixed(1)}MB</div>
                        <div class="metric-label">Memory Usage</div>
                    </div>
                </div>
                
                \${recommendations.length > 0 ? \`
                <div class="recommendations">
                    <h3>📋 Recommendations</h3>
                    \${recommendations.slice(0, 10).map(rec => \`
                        <div class="recommendation \${rec.severity}">
                            <strong>\${rec.severity.toUpperCase()}</strong>: \${rec.message}
                        </div>
                    \`).join('')}
                </div>
                \` : ''}
                
                <div class="routes-list">
                    <h3>📁 Routes</h3>
                    \${routes.map(route => \`
                        <div class="route-item">
                            <div class="route-path">\${route.file.filePath}</div>
                            <div class="route-details">
                                Type Coverage: \${Math.round(route.typeAnalysis.completeness * 100)}%
                                \${route.serverFunctions.length > 0 ? \`• Server Functions: \${route.serverFunctions.length}\` : ''}
                            </div>
                        </div>
                    \`).join('')}
                </div>
            \`;
            
            document.getElementById('content').innerHTML = html;
        }
        
        // Load initial data
        loadAnalysis();
        
        // Set up auto-refresh every 30 seconds
        setInterval(loadAnalysis, 30000);
    </script>
</body>
</html>
    `
  }

  broadcastUpdate(analysisResult: any): void {
    this.currentAnalysisResult = analysisResult
    
    // In a real WebSocket implementation, you'd broadcast to connected clients
    console.log(`[RouteAnalyzerDevServer] Broadcasting update to ${this.clients.size} clients`)
  }
}