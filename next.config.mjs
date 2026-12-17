/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['pdfkit', '@aws-sdk/client-s3', '@aws-sdk/s3-request-presigner', 'nodemailer'],
  },
  async headers() {
    return [
      {
        // Hymne national : fichier stable, mis en cache par le navigateur et le
        // service worker. Un remplacement depuis l'administration produit un
        // nouveau nom de fichier horodaté, donc aucun cache périmé.
        source: '/audio/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Ensure pdfkit is required at runtime from node_modules so its
      // bundled font data files (.afm) resolve correctly.
      config.externals = config.externals || [];
      config.externals.push('pdfkit');
    }
    return config;
  },
};

export default nextConfig;
