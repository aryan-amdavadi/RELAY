import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  outputFileTracingExcludes: { "/*": ["./.relay/**/*"] },
};
export default config;
