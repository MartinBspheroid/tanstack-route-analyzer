# TanStack Route Analyzer

> The definitive route analysis tool for TanStack Start applications

[![npm version](https://badge.fury.io/js/@tanstack-route-analyzer/core.svg)](https://badge.fury.io/js/@tanstack-route-analyzer/core)
[![TypeScript](https://img.shields.io/badge/%3C%2F%3E-TypeScript-%230074c1.svg)](http://www.typescriptlang.org/)
[![Test Coverage](https://img.shields.io/codecov/c/github/johngeorgewright/tanstack-route-analyzer)](https://codecov.io/gh/johngeorgewright/tanstack-route-analyzer)

## Overview

TanStack Route Analyzer provides real-time insights into route structure, performance, type safety, and optimization opportunities for TanStack Start applications.

### Key Features

- 🔍 **Route Discovery**: Automatic detection and analysis of file-based routes
- 📊 **Performance Metrics**: Bundle analysis and optimization recommendations  
- 🔒 **Type Safety**: Complete TypeScript analysis and validation
- ⚡ **Real-time Updates**: Live analysis during development
- 🎯 **Smart Recommendations**: AI-powered optimization suggestions
- 📈 **Visual Dashboard**: Interactive web UI for route visualization

## Packages

This project uses a monorepo structure with the following packages:

- **[@tanstack-route-analyzer/core](./packages/core)** - Core analysis engine
- **[@tanstack-route-analyzer/vite-plugin](./packages/vite-plugin)** - Vite plugin integration
- **[@tanstack-route-analyzer/web-ui](./packages/web-ui)** - Web dashboard interface
- **[@tanstack-route-analyzer/cli](./packages/cli)** - Command-line interface

## Quick Start

```bash
# Install the Vite plugin
pnpm add -D @tanstack-route-analyzer/vite-plugin

# Add to your vite.config.ts
import { tanstackRouteAnalyzer } from '@tanstack-route-analyzer/vite-plugin'

export default defineConfig({
  plugins: [
    // ... other plugins
    tanstackRouteAnalyzer({
      enabled: true,
      outputDir: '.route-analysis'
    })
  ]
})
```

## Development

```bash
# Install dependencies
pnpm install

# Start development
pnpm dev

# Run tests
pnpm test

# Build all packages
pnpm build
```

## Architecture

Built with modern tools and best practices:

- **TypeScript** for type safety
- **Vite** for fast builds
- **Turbo** for monorepo orchestration
- **Vitest** for testing
- **Playwright** for E2E testing

## Documentation

- [Getting Started Guide](./docs/getting-started.md)
- [API Reference](./docs/api.md)
- [Configuration](./docs/configuration.md)
- [Contributing](./docs/contributing.md)

## License

MIT © [John Wright](https://github.com/johngeorgewright)