import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/start'

const getWelcomeMessage = createServerFn('GET', async () => {
  return { message: 'Welcome to TanStack Start Route Analyzer!' }
})

export const Route = createFileRoute('/')({
  loader: async () => {
    const data = await getWelcomeMessage()
    return { welcomeData: data }
  },
  component: HomeComponent
})

function HomeComponent() {
  const { welcomeData } = Route.useLoaderData()
  
  return (
    <div className="p-2">
      <h3>{welcomeData.message}</h3>
      <p>
        This is a basic TanStack Start application being analyzed by the 
        TanStack Route Analyzer. Check the development dashboard at{' '}
        <a 
          href="http://localhost:3001" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-blue-600 underline"
        >
          localhost:3001
        </a>{' '}
        to see real-time analysis results.
      </p>
      
      <div className="mt-4 p-4 bg-gray-100 rounded">
        <h4 className="font-bold">Route Analysis Features:</h4>
        <ul className="mt-2 space-y-1">
          <li>✅ Server Function Detection</li>
          <li>✅ Type Safety Analysis</li>
          <li>✅ Bundle Optimization</li>
          <li>✅ Performance Metrics</li>
          <li>✅ Real-time Monitoring</li>
        </ul>
      </div>
    </div>
  )
}