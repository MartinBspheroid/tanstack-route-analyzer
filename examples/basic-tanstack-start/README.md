# TanStack Route Analyzer Example

This is a basic TanStack Start application that demonstrates the capabilities of the TanStack Route Analyzer.

## Features Demonstrated

- 🏠 **Home Route** - Server function with loader integration
- 📝 **About Route** - Simple component-only route
- 📚 **Posts Route** - Server function with data fetching
- 🔍 **Real-time Analysis** - Development dashboard at localhost:3001

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open the analysis dashboard:
```bash
# The development server will be available at http://localhost:3000
# The route analyzer dashboard will be at http://localhost:3001
```

## Route Analysis Features

The analyzer will detect and analyze:

### Route Structure
- File-based routing conventions
- Route component exports
- Loader configurations
- Server function usage

### Type Safety
- TypeScript usage and completeness
- Type annotations on route exports
- Generated route tree types

### Performance
- Bundle size optimization
- Code splitting effectiveness
- Server function bundle behavior
- Load time estimations

### Recommendations
- Bundle optimization suggestions
- Type safety improvements
- Performance enhancements
- Dead code detection

## Analysis Output

When you build the project (`npm run build`), the analyzer will generate:

- `route-analysis.json` - Complete analysis data
- `route-analysis-summary.md` - Human-readable summary

## Example Routes

### Home Route (`/`)
- Uses a GET server function
- Demonstrates loader integration
- Shows server function detection

### About Route (`/about`)
- Simple component-only route
- No server functions or loaders
- Demonstrates baseline route analysis

### Posts Route (`/posts`)
- GET server function with simulated delay
- Array data handling in loader
- Complex component with iterations

## Development Dashboard

The real-time dashboard shows:

- Overall health score
- Route-by-route analysis
- Performance metrics
- Type safety reporting
- Actionable recommendations

Visit http://localhost:3001 while the dev server is running to see live analysis results.