const links = {
  apiEndpoint: import.meta.env.VITE_API_ENDPOINT || 'http://localhost:3001',
  siteUrl: import.meta.env.VITE_SITE_URL || 'http://localhost:5173',
  imageEndpoint: import.meta.env.VITE_IMAGE_ENDPOINT || 'https://minio.vietprodev.com',
  oneSignalDevAppId: '9a21c715-b69d-4b05-80f2-9c6e56ff8ad4',
}

export default links
