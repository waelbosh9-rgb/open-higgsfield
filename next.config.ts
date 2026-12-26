import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Sixteens beat studio is a self-contained static app in public/beats.
  async redirects() {
    return [{ source: "/beats", destination: "/beats/index.html", permanent: false }];
  },
};

export default nextConfig;
