import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/start'

// Example server function with different method
const fetchPosts = createServerFn('GET', async () => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 100))
  
  return [
    { id: 1, title: 'Introduction to Route Analysis', excerpt: 'Learn the basics...' },
    { id: 2, title: 'Advanced Bundle Optimization', excerpt: 'Optimize your bundles...' },
    { id: 3, title: 'TypeScript Best Practices', excerpt: 'Type safety tips...' }
  ]
})

export const Route = createFileRoute('/posts')({
  loader: async () => {
    const posts = await fetchPosts()
    return { posts }
  },
  component: PostsComponent
})

function PostsComponent() {
  const { posts } = Route.useLoaderData()
  
  return (
    <div className="p-2">
      <h3>Blog Posts</h3>
      <p className="text-gray-600 mt-1">
        This route demonstrates server function usage with loader integration.
      </p>
      
      <div className="mt-4 space-y-4">
        {posts.map((post) => (
          <article key={post.id} className="border rounded p-4">
            <h4 className="font-semibold text-lg">{post.title}</h4>
            <p className="text-gray-600 mt-2">{post.excerpt}</p>
            <a 
              href={`/posts/${post.id}`} 
              className="text-blue-600 hover:underline mt-2 inline-block"
            >
              Read more →
            </a>
          </article>
        ))}
      </div>

      <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded">
        <h4 className="font-semibold">Analysis Note:</h4>
        <p className="mt-1 text-sm">
          This route uses a server function (<code>fetchPosts</code>) in its loader, 
          which should be detected and analyzed for bundle optimization and 
          performance characteristics.
        </p>
      </div>
    </div>
  )
}