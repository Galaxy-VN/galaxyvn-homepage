import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // lockfile outside this repo confuses workspace-root inference
  outputFileTracingRoot: path.join(__dirname),
  reactStrictMode: true
}

export default nextConfig
