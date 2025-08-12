import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/about')({
  component: AboutComponent
})

function AboutComponent() {
  return (
    <div className="p-2">
      <h3>About TanStack Route Analyzer</h3>
      <p className="mt-2">
        The TanStack Route Analyzer is a comprehensive tool for analyzing 
        TanStack Start applications. It provides insights into:
      </p>
      
      <ul className="mt-4 space-y-2 list-disc list-inside">
        <li>Route structure and organization</li>
        <li>TypeScript type safety and completeness</li>
        <li>Bundle size optimization opportunities</li>
        <li>Server function usage and performance</li>
        <li>Code splitting effectiveness</li>
        <li>Performance metrics and recommendations</li>
      </ul>

      <div className="mt-6 p-4 border-l-4 border-blue-500 bg-blue-50">
        <h4 className="font-semibold">Note:</h4>
        <p className="mt-1">
          This route has no loader or server functions, which should be 
          reflected in the analysis dashboard as a simpler route configuration.
        </p>
      </div>
    </div>
  )
}