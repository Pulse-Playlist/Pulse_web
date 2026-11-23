/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.mzstatic.com',
      },
      {
        protocol: 'https',
        hostname: '**.deezer.com',
      },
    ],
  },
  async redirects() {
    return [
      { source: '/home', destination: '/', permanent: false },
      { source: '/artist', destination: '/artists', permanent: false },
    ];
  },
};

export default nextConfig;
