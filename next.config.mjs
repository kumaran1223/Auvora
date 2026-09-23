/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    '/api/**/*': ['./node_modules/pdfkit/js/standard-fonts/**/*']
  },
};

export default nextConfig;

