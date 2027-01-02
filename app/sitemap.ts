import type { MetadataRoute } from 'next'

const SITE_URL = 'https://honkai-star-rail-app.vercel.app'

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ['', '/import', '/characters', '/events', '/counter', '/login', '/signup']

  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.8,
  }))
}
