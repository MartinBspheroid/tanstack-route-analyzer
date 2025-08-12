import { parse } from 'acorn'
import { extend } from 'acorn-typescript'
import type { 
  RouteAnalysis, 
  RouteFile, 
  ComponentDef, 
  LoaderDef, 
  ServerFunction,
  ImportStatement,
  CallSite
} from './types.js'

const TypeScriptParser = extend(parse)

export class RouteFileParser {
  parseRouteFile(file: RouteFile): RouteAnalysis {
    try {
      const ast = TypeScriptParser(file.content, {
        ecmaVersion: 2022,
        sourceType: 'module',
        locations: true
      })

      const analysis: RouteAnalysis = {
        file,
        serverFunctions: [],
        typeAnalysis: {
          hasTypes: false,
          completeness: 0,
          missingTypes: [],
          typeErrors: []
        }
      }

      this.walkAST(ast, analysis)
      return analysis
    } catch (error) {
      console.warn(`Failed to parse route file ${file.filePath}:`, error)
      return {
        file,
        serverFunctions: [],
        typeAnalysis: {
          hasTypes: false,
          completeness: 0,
          missingTypes: ['Parse error'],
          typeErrors: [{
            message: error instanceof Error ? error.message : 'Unknown parse error',
            filePath: file.filePath,
            line: 1,
            column: 1,
            severity: 'error'
          }]
        }
      }
    }
  }

  private walkAST(node: any, analysis: RouteAnalysis, parent?: any): void {
    if (!node || typeof node !== 'object') return

    // Check for route configuration exports
    if (node.type === 'ExportNamedDeclaration') {
      this.analyzeExport(node, analysis)
    }

    // Check for server function calls
    if (node.type === 'CallExpression') {
      this.analyzeCallExpression(node, analysis)
    }

    // Check for import statements
    if (node.type === 'ImportDeclaration') {
      this.analyzeImport(node, analysis)
    }

    // Recursively walk child nodes
    for (const key in node) {
      if (key === 'parent' || key === 'leadingComments' || key === 'trailingComments') continue
      const child = node[key]
      
      if (Array.isArray(child)) {
        child.forEach(grandchild => this.walkAST(grandchild, analysis, node))
      } else if (child && typeof child === 'object') {
        this.walkAST(child, analysis, node)
      }
    }
  }

  private analyzeExport(node: any, analysis: RouteAnalysis): void {
    if (!node.declaration) return

    const declaration = node.declaration

    // Check for component export
    if (declaration.type === 'FunctionDeclaration' || 
        declaration.type === 'VariableDeclaration' ||
        declaration.type === 'TSTypeAliasDeclaration') {
      
      const name = this.getDeclarationName(declaration)
      if (name) {
        // Detect route configuration properties
        switch (name.toLowerCase()) {
          case 'component':
            analysis.component = this.analyzeComponent(declaration)
            break
          case 'loader':
            analysis.loader = this.analyzeLoader(declaration)
            break
          case 'beforeload':
            analysis.beforeLoad = this.analyzeBeforeLoad(declaration)
            break
          case 'errorcomponent':
            analysis.errorComponent = this.analyzeErrorComponent(declaration)
            break
          case 'pendingcomponent':
            analysis.pendingComponent = this.analyzePendingComponent(declaration)
            break
          case 'notfoundcomponent':
            analysis.notFoundComponent = this.analyzeNotFoundComponent(declaration)
            break
        }
      }
    }
  }

  private analyzeCallExpression(node: any, analysis: RouteAnalysis): void {
    if (node.callee?.name === 'createServerFn' || 
        node.callee?.property?.name === 'createServerFn') {
      
      const serverFunction = this.extractServerFunction(node, analysis.file.filePath)
      if (serverFunction) {
        analysis.serverFunctions.push(serverFunction)
      }
    }
  }

  private analyzeImport(node: any, analysis: RouteAnalysis): void {
    // Track imports for dependency analysis
    const source = node.source?.value
    if (!source) return

    node.specifiers?.forEach((spec: any) => {
      const importName = spec.imported?.name || spec.local?.name
      if (importName && source.includes('@tanstack')) {
        // This is a TanStack import - could be relevant for analysis
        analysis.typeAnalysis.hasTypes = true
      }
    })
  }

  private getDeclarationName(declaration: any): string | null {
    if (declaration.type === 'FunctionDeclaration') {
      return declaration.id?.name || null
    }
    
    if (declaration.type === 'VariableDeclaration') {
      return declaration.declarations[0]?.id?.name || null
    }
    
    if (declaration.type === 'TSTypeAliasDeclaration') {
      return declaration.id?.name || null
    }
    
    return null
  }

  private analyzeComponent(declaration: any): ComponentDef {
    const name = this.getDeclarationName(declaration) || 'Component'
    
    return {
      name,
      isLazy: false, // TODO: Detect lazy components
      imports: [] // TODO: Extract component imports
    }
  }

  private analyzeLoader(declaration: any): LoaderDef {
    return {
      dependencies: [], // TODO: Extract loader dependencies
      isAsync: this.isAsyncFunction(declaration),
      returnsPromise: this.returnsPromise(declaration)
    }
  }

  private analyzeBeforeLoad(declaration: any): any {
    return {
      hasAuth: false, // TODO: Detect auth checks
      redirects: [] // TODO: Extract redirects
    }
  }

  private analyzeErrorComponent(declaration: any): any {
    return {
      name: this.getDeclarationName(declaration) || 'ErrorComponent',
      catchesErrors: [] // TODO: Extract error types
    }
  }

  private analyzePendingComponent(declaration: any): any {
    return {
      name: this.getDeclarationName(declaration) || 'PendingComponent',
      showsSpinner: false // TODO: Detect spinner usage
    }
  }

  private analyzeNotFoundComponent(declaration: any): any {
    return {
      name: this.getDeclarationName(declaration) || 'NotFoundComponent',
      isCustom: true
    }
  }

  private extractServerFunction(node: any, filePath: string): ServerFunction | null {
    // Extract method from the server function configuration
    const method = this.extractMethodFromServerFn(node)
    const functionName = this.extractFunctionName(node)
    
    if (!functionName) return null

    return {
      functionName,
      method: method || 'POST',
      isUsedInLoader: false, // TODO: Detect usage in loaders
      isUsedInComponent: false, // TODO: Detect usage in components
      callSites: [{
        filePath,
        line: node.loc?.start?.line || 1,
        column: node.loc?.start?.column || 1,
        context: 'createServerFn call'
      }],
      bundleBehavior: 'client-removed' // Default for server functions
    }
  }

  private extractMethodFromServerFn(node: any): 'GET' | 'POST' | 'PUT' | 'DELETE' | null {
    // Look for method in the server function options
    const options = node.arguments?.[0]
    if (options?.type === 'ObjectExpression') {
      const methodProperty = options.properties?.find((prop: any) => 
        prop.key?.name === 'method'
      )
      if (methodProperty?.value?.value) {
        return methodProperty.value.value.toUpperCase()
      }
    }
    return null
  }

  private extractFunctionName(node: any): string | null {
    // Try to find the function name from variable assignment or function declaration
    let current = node.parent
    while (current) {
      if (current.type === 'VariableDeclarator' && current.id?.name) {
        return current.id.name
      }
      if (current.type === 'FunctionDeclaration' && current.id?.name) {
        return current.id.name
      }
      current = current.parent
    }
    return null
  }

  private isAsyncFunction(declaration: any): boolean {
    if (declaration.type === 'FunctionDeclaration') {
      return declaration.async === true
    }
    
    if (declaration.type === 'VariableDeclaration') {
      const init = declaration.declarations[0]?.init
      if (init?.type === 'ArrowFunctionExpression' || init?.type === 'FunctionExpression') {
        return init.async === true
      }
    }
    
    return false
  }

  private returnsPromise(declaration: any): boolean {
    // TODO: Implement more sophisticated Promise detection
    // This would require analyzing the function body and return statements
    return this.isAsyncFunction(declaration)
  }

  extractLoaderDependencies(ast: any): any[] {
    const dependencies: any[] = []
    
    // TODO: Implement sophisticated dependency extraction
    // This would involve:
    // 1. Finding all function calls in the loader
    // 2. Identifying server functions, queries, and external APIs
    // 3. Tracking data flow and dependencies
    
    return dependencies
  }

  detectServerFunctions(ast: any): ServerFunction[] {
    const serverFunctions: ServerFunction[] = []
    
    // TODO: Implement comprehensive server function detection
    // This would involve:
    // 1. Finding all createServerFn calls
    // 2. Analyzing their configuration and usage
    // 3. Tracking call sites across the codebase
    
    return serverFunctions
  }
}