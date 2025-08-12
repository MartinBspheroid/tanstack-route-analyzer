export interface RouteFile {
  filePath: string
  convention: FileConvention
  content: string
  lastModified: Date
}

export interface FileConvention {
  type: 'layout' | 'index' | 'dynamic' | 'pathless' | 'breakout' | 'ignored' | 'lazy'
  name: string
  params: string[]
}

export interface RouteAnalysis {
  file: RouteFile
  component?: ComponentDef
  loader?: LoaderDef
  beforeLoad?: BeforeLoadDef
  errorComponent?: ErrorComponentDef
  pendingComponent?: PendingComponentDef
  notFoundComponent?: NotFoundComponentDef
  context?: ContextDef
  validateSearch?: SearchValidatorDef
  loaderDeps?: LoaderDepsDef
  staleTime?: number
  gcTime?: number
  shouldReload?: boolean | Function
  autoCodeSplitting?: boolean
  splitGroupings?: string[][]
  serverFunctions: ServerFunction[]
  typeAnalysis: RouteTypeAnalysis
}

export interface ComponentDef {
  name: string
  isLazy: boolean
  imports: ImportStatement[]
}

export interface LoaderDef {
  dependencies: LoaderDep[]
  isAsync: boolean
  returnsPromise: boolean
}

export interface LoaderDep {
  name: string
  source: string
  type: 'server-function' | 'query' | 'external'
}

export interface BeforeLoadDef {
  hasAuth: boolean
  redirects: RedirectDef[]
}

export interface RedirectDef {
  condition: string
  target: string
}

export interface ErrorComponentDef {
  name: string
  catchesErrors: string[]
}

export interface PendingComponentDef {
  name: string
  showsSpinner: boolean
}

export interface NotFoundComponentDef {
  name: string
  isCustom: boolean
}

export interface ContextDef {
  name: string
  type: string
  isProvided: boolean
}

export interface SearchValidatorDef {
  validator: string
  schema: object
}

export interface LoaderDepsDef {
  dependencies: string[]
  invalidateKeys: string[]
}

export interface ServerFunction {
  functionName: string
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  isUsedInLoader: boolean
  isUsedInComponent: boolean
  callSites: CallSite[]
  bundleBehavior: 'client-removed' | 'isomorphic'
}

export interface CallSite {
  filePath: string
  line: number
  column: number
  context: string
}

export interface ImportStatement {
  specifier: string
  source: string
  isDefault: boolean
  isNamespace: boolean
}

export interface RouteTypeAnalysis {
  hasTypes: boolean
  completeness: number
  missingTypes: string[]
  typeErrors: TypeError[]
}

export interface TypeError {
  message: string
  filePath: string
  line: number
  column: number
  severity: 'error' | 'warning'
}

export interface BundleAnalysis {
  chunkSizes: Record<string, number>
  routeToChunkMapping: Record<string, string[]>
  splitGroupingEffects: SplittingReport
  dependencyGraph: DependencyNode[]
  criticalPath: string[]
  optimizationScore: number
}

export interface SplittingReport {
  effectiveness: number
  oversplit: ChunkData[]
  undersplit: ChunkData[]
  recommendations: string[]
}

export interface ChunkData {
  name: string
  size: number
  routes: string[]
  dependencies: string[]
}

export interface DependencyNode {
  id: string
  dependencies: string[]
  dependents: string[]
  size: number
}

export interface PerformanceReport {
  buildTime: number
  analysisTime: number
  routeCount: number
  fileCount: number
  memoryUsage: number
  routeLoadTimes: Record<string, number>
  bundleOptimization: number
}

export interface ScannerOptions {
  routesDirectory: string
  generatedRouteTree: string
  routeFileIgnorePrefix: string
  watchMode: boolean
  includeTests: boolean
}

export interface AnalysisOptions {
  includeTypes: boolean
  includeBundleAnalysis: boolean
  includePerformance: boolean
  includeServerFunctions: boolean
  generateRecommendations: boolean
}

export interface AnalysisResult {
  routes: RouteAnalysis[]
  bundle: BundleAnalysis
  performance: PerformanceReport
  recommendations: Recommendation[]
  healthScore: number
}

export interface Recommendation {
  type: 'performance' | 'type-safety' | 'code-splitting' | 'dead-code'
  severity: 'low' | 'medium' | 'high'
  message: string
  filePath?: string
  suggestedFix?: string
}