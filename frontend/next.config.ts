import type { NextConfig } from "next";

// Static export: `npm run build` writes plain HTML/JS/CSS to the `out/` folder.
// That folder is uploaded to Azure Storage static website hosting ($web),
// so there is no Node server. Therefore:
// - output: 'export'      -> generate static files instead of a server build
// - trailingSlash: true   -> /triage/ becomes /triage/index.html (works on $web)
// - images.unoptimized    -> Next's image optimiser needs a server, so turn it off
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
