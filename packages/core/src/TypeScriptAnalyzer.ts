import * as ts from 'typescript'
import { readFile } from 'fs/promises'
import type { RouteTypeAnalysis, RouteFile, TypeError } from './types.js'

export interface RouteTypeAnalysisOptions {
  strict?: boolean
  includeLibraryTypes?: boolean
  generateRecommendations?: boolean
}

export class TypeScriptAnalyzer {
  private program?: ts.Program
  private checker?: ts.TypeChecker
  private compilerOptions: ts.CompilerOptions

  constructor(
    private configPath: string = './tsconfig.json',
    private options: RouteTypeAnalysisOptions = {}
  ) {
    this.compilerOptions = {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowSyntheticDefaultImports: true,
      esModuleInterop: true,
      strict: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true,
      ...this.options
    }
  }

  async initialize(rootFiles: string[]): Promise<void> {
    try {
      // Try to read TypeScript config
      const configFile = ts.readConfigFile(this.configPath, ts.sys.readFile)
      if (configFile.config) {
        const parsedConfig = ts.parseJsonConfigFileContent(
          configFile.config,
          ts.sys,
          process.cwd()
        )
        this.compilerOptions = { ...this.compilerOptions, ...parsedConfig.options }
      }
    } catch {
      // Use default options if config file is not found
    }

    // Create TypeScript program
    this.program = ts.createProgram(rootFiles, this.compilerOptions)
    this.checker = this.program.getTypeChecker()
  }

  async analyzeRouteFile(file: RouteFile): Promise<RouteTypeAnalysis> {
    if (!this.program || !this.checker) {
      await this.initialize([file.filePath])
    }

    const sourceFile = this.program!.getSourceFile(file.filePath)
    if (!sourceFile) {
      return {
        hasTypes: false,
        completeness: 0,
        missingTypes: ['File not found in TypeScript program'],
        typeErrors: [{
          message: `Could not load file ${file.filePath} into TypeScript program`,
          filePath: file.filePath,
          line: 1,
          column: 1,
          severity: 'error'
        }]
      }
    }

    return this.extractRouteTypes(sourceFile)
  }

  private extractRouteTypes(sourceFile: ts.SourceFile): RouteTypeAnalysis {
    const analysis: RouteTypeAnalysis = {
      hasTypes: false,
      completeness: 0,
      missingTypes: [],
      typeErrors: []
    }

    // Get all diagnostics for this file
    const diagnostics = this.program!.getSemanticDiagnostics(sourceFile)
    analysis.typeErrors = this.convertDiagnosticsToErrors(diagnostics, sourceFile.fileName)

    // Analyze exports for route configuration types
    const exports = this.getExportedIdentifiers(sourceFile)
    const typeAnalysis = this.analyzeExportTypes(exports, sourceFile)

    analysis.hasTypes = typeAnalysis.hasTypes
    analysis.completeness = typeAnalysis.completeness
    analysis.missingTypes = typeAnalysis.missingTypes

    return analysis
  }

  private convertDiagnosticsToErrors(diagnostics: readonly ts.Diagnostic[], filePath: string): TypeError[] {
    return diagnostics.map(diagnostic => {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
      const file = diagnostic.file
      const position = file && diagnostic.start 
        ? file.getLineAndCharacterOfPosition(diagnostic.start)
        : { line: 0, character: 0 }

      return {
        message,
        filePath,
        line: position.line + 1,
        column: position.character + 1,
        severity: diagnostic.category === ts.DiagnosticCategory.Error ? 'error' : 'warning'
      }
    })
  }

  private getExportedIdentifiers(sourceFile: ts.SourceFile): ts.Symbol[] {
    if (!this.checker) return []

    const moduleSymbol = this.checker.getSymbolAtLocation(sourceFile)
    if (!moduleSymbol) return []

    const exports = this.checker.getExportsOfModule(moduleSymbol)
    return exports
  }

  private analyzeExportTypes(exports: ts.Symbol[], sourceFile: ts.SourceFile): {
    hasTypes: boolean
    completeness: number
    missingTypes: string[]
  } {
    const routeConfigKeys = [
      'component',
      'loader',
      'beforeLoad',
      'errorComponent',
      'pendingComponent',
      'notFoundComponent',
      'validateSearch',
      'context'
    ]

    const typedExports = new Set<string>()
    const missingTypes: string[] = []
    let hasTypes = false

    for (const exportSymbol of exports) {
      const exportName = exportSymbol.getName()
      const type = this.checker!.getTypeOfSymbolAtLocation(exportSymbol, sourceFile)
      
      if (routeConfigKeys.includes(exportName)) {
        if (this.hasExplicitType(type)) {
          typedExports.add(exportName)
          hasTypes = true
        } else {
          missingTypes.push(`Export '${exportName}' lacks explicit type annotation`)
        }
      }
    }

    // Check for TanStack Router specific types
    const tanstackImports = this.findTanStackImports(sourceFile)
    if (tanstackImports.length > 0) {
      hasTypes = true
    }

    // Calculate completeness score
    const foundTypedExports = exports.filter(exp => 
      routeConfigKeys.includes(exp.getName()) && 
      typedExports.has(exp.getName())
    ).length

    const totalRelevantExports = exports.filter(exp => 
      routeConfigKeys.includes(exp.getName())
    ).length

    const completeness = totalRelevantExports === 0 
      ? (hasTypes ? 1 : 0) 
      : foundTypedExports / totalRelevantExports

    return {
      hasTypes,
      completeness,
      missingTypes
    }
  }

  private hasExplicitType(type: ts.Type): boolean {
    if (!this.checker) return false

    // Check if the type has explicit type annotations rather than being inferred
    const typeString = this.checker.typeToString(type)
    
    // These are signs of inferred types rather than explicit ones
    const inferredTypePatterns = [
      /^any$/,
      /^{}$/,
      /^unknown$/,
      /^\(\) => void$/,
      /^string \| number$/ // Common inferred union types
    ]

    return !inferredTypePatterns.some(pattern => pattern.test(typeString))
  }

  private findTanStackImports(sourceFile: ts.SourceFile): string[] {
    const imports: string[] = []

    const visitNode = (node: ts.Node) => {
      if (ts.isImportDeclaration(node)) {
        const moduleSpecifier = node.moduleSpecifier
        if (ts.isStringLiteral(moduleSpecifier)) {
          const importPath = moduleSpecifier.text
          if (importPath.includes('@tanstack')) {
            imports.push(importPath)
          }
        }
      }
      ts.forEachChild(node, visitNode)
    }

    visitNode(sourceFile)
    return imports
  }

  validateTypeCompleteness(analysis: RouteTypeAnalysis): {
    score: number
    recommendations: string[]
  } {
    const recommendations: string[] = []
    let score = analysis.completeness

    // Penalize for type errors
    if (analysis.typeErrors.length > 0) {
      const errorPenalty = analysis.typeErrors.length * 0.1
      score = Math.max(0, score - errorPenalty)
      
      recommendations.push(
        `Fix ${analysis.typeErrors.length} TypeScript ${
          analysis.typeErrors.length === 1 ? 'error' : 'errors'
        }`
      )
    }

    // Bonus for having types at all
    if (analysis.hasTypes) {
      score += 0.1
    } else {
      recommendations.push('Add TypeScript type annotations to route exports')
    }

    // Recommendations for missing types
    if (analysis.missingTypes.length > 0) {
      recommendations.push('Add explicit type annotations for better type safety')
      analysis.missingTypes.forEach(missingType => {
        recommendations.push(`  - ${missingType}`)
      })
    }

    return {
      score: Math.min(1, score),
      recommendations
    }
  }

  async analyzeGeneratedTypes(generatedTypesPath: string): Promise<{
    hasGeneratedTypes: boolean
    typeDefinitions: string[]
    inconsistencies: string[]
  }> {
    try {
      const content = await readFile(generatedTypesPath, 'utf-8')
      
      // Parse the generated route tree types
      const typeDefinitions = this.extractTypeDefinitions(content)
      const inconsistencies: string[] = []
      
      // TODO: Compare with actual route files to find inconsistencies
      
      return {
        hasGeneratedTypes: true,
        typeDefinitions,
        inconsistencies
      }
    } catch {
      return {
        hasGeneratedTypes: false,
        typeDefinitions: [],
        inconsistencies: ['Generated route tree types not found']
      }
    }
  }

  private extractTypeDefinitions(content: string): string[] {
    const typeDefinitions: string[] = []
    
    // Extract interface and type definitions
    const interfaceRegex = /interface\s+(\w+)/g
    const typeRegex = /type\s+(\w+)/g
    
    let match
    while ((match = interfaceRegex.exec(content)) !== null) {
      typeDefinitions.push(`interface ${match[1]}`)
    }
    
    while ((match = typeRegex.exec(content)) !== null) {
      typeDefinitions.push(`type ${match[1]}`)
    }
    
    return typeDefinitions
  }

  dispose(): void {
    this.program = undefined
    this.checker = undefined
  }
}