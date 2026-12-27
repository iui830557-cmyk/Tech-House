import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { HomePage } from './pages/home/home';
import { findArticleByAnySlug } from './data/tech-house.data';

function preloadRouteChunks(routeKey?: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined' || !routeKey) return;
  const map = (window as { __TH_PRELOAD_MAP__?: Record<string, string[]> }).__TH_PRELOAD_MAP__;
  const chunks = map?.[routeKey];
  if (!chunks?.length) return;
  for (const chunk of chunks) {
    const href = `/${chunk}`;
    if (document.head.querySelector(`link[rel="modulepreload"][href="${href}"]`)) continue;
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.href = href;
    document.head.appendChild(link);
  }
}

function lazyPage<T>(loader: () => Promise<T>, routeKey?: string): () => Promise<T> {
  return () => {
    preloadRouteChunks(routeKey);
    const router = inject(Router);
    const targetUrl = router.currentNavigation()?.extractedUrl?.toString();

    return loader().catch((err: unknown) => {
      if (typeof window !== 'undefined') {
        const msg = err instanceof Error ? err.message : String(err ?? '');
        const isChunkError =
          msg.includes('Failed to fetch dynamically imported module') ||
          msg.includes('Importing a module script failed') ||
          msg.includes('Loading chunk') ||
          msg.includes('error loading dynamically imported module');

        if (isChunkError) {
          return new Promise<T>((resolve, reject) => {
            setTimeout(() => {
              loader().then(resolve, () => {
                try {
                  const key = 'th_chunk_reload_at';
                  const now = Date.now();
                  const last = Number(window.sessionStorage.getItem(key) ?? '0');
                  if (now - last > 5000) {
                    window.sessionStorage.setItem(key, String(now));
                    if (targetUrl) {
                      window.location.hash = targetUrl.startsWith('/')
                        ? `#${targetUrl}`
                        : `#/${targetUrl}`;
                    }
                    window.location.reload();
                    return;
                  }
                } catch {
                  window.location.reload();
                  return;
                }
                reject(err);
              });
            }, 350);
          });
        }
      }
      throw err;
    });
  };
}

const ABOUT_LCP_PRELOAD = {
  srcset:
    '/src/assets/images/about_tech_house_1796807306837-336w.webp 336w, /src/assets/images/about_tech_house_1796807306837-517w.webp 517w, /src/assets/images/about_tech_house_1796807306837-672w.webp 672w, /src/assets/images/about_tech_house_1796807306837.webp 840w',
  sizes:
    '(min-width: 1400px) 552px, (min-width: 1024px) 517px, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)',
};

function preloadLcpImage(config?: { srcset: string; sizes: string }): () => true {
  return () => {
    if (typeof document !== 'undefined') {
      const existing = document.getElementById('th-lcp-preload') as HTMLLinkElement | null;
      if (!config) {
        existing?.remove();
      } else {
        const link = existing ?? document.createElement('link');
        link.id = 'th-lcp-preload';
        link.rel = 'preload';
        link.as = 'image';
        link.setAttribute('imagesrcset', config.srcset);
        link.setAttribute('imagesizes', config.sizes);
        link.setAttribute('fetchpriority', 'high');
        if (!existing) {
          document.head.appendChild(link);
        }
      }
    }
    return true;
  };
}

export const routes: Routes = [
  {
    path: '',
    component: HomePage,
    canActivate: [preloadLcpImage()],
    title: 'افضل شركة تسويق رقمي في السعودية | بيت التكنولوجيا',
  },
  {
    path: 'من-نحن',
    canActivate: [preloadLcpImage(ABOUT_LCP_PRELOAD)],
    loadComponent: lazyPage(() => import('./pages/about/about').then((m) => m.AboutPage), '#/من-نحن'),
    title: 'من نحن | بيت التكنولوجيا',
  },
  {
    path: 'الخدمات',
    loadComponent: lazyPage(() => import('./pages/services/services').then((m) => m.ServicesPage), '#/الخدمات'),
    title: 'الخدمات | بيت التكنولوجيا',
  },
  {
    path: 'الخدمات/:slug',
    loadComponent: lazyPage(
      () => import('./pages/service-detail/service-detail').then((m) => m.ServiceDetailPage),
      '#/الخدمات/',
    ),
    title: 'تفاصيل الخدمة | بيت التكنولوجيا',
  },
  {
    path: 'المشاريع',
    loadComponent: lazyPage(() => import('./pages/projects/projects').then((m) => m.ProjectsPage), '#/المشاريع'),
    title: 'المشاريع | بيت التكنولوجيا',
  },
  {
    path: 'المشاريع/:slug',
    loadComponent: lazyPage(
      () => import('./pages/project-detail/project-detail').then((m) => m.ProjectDetailPage),
      '#/المشاريع/',
    ),
    title: 'تفاصيل المشروع | بيت التكنولوجيا',
  },
  {
    path: 'الوظائف',
    loadComponent: lazyPage(() => import('./pages/careers/careers').then((m) => m.CareersPage), '#/الوظائف'),
    title: 'الوظائف | بيت التكنولوجيا',
  },
  {
    path: 'الوظائف/:slug',
    loadComponent: lazyPage(
      () => import('./pages/job-detail/job-detail').then((m) => m.JobDetailPage),
      '#/الوظائف/',
    ),
    title: 'تفاصيل الوظيفة | بيت التكنولوجيا',
  },
  {
    path: 'المقالات',
    loadComponent: lazyPage(() => import('./pages/articles/articles').then((m) => m.ArticlesPage), '#/المقالات'),
    title: 'المقالات | بيت التكنولوجيا',
  },
  {
    path: 'blog/:slug',
    loadComponent: lazyPage(
      () => import('./pages/article-detail/article-detail').then((m) => m.ArticleDetailPage),
      '#/blog/',
    ),
    title: 'المقال | بيت التكنولوجيا',
  },
  {
    path: 'المقالات/:slug',
    pathMatch: 'full',
    redirectTo: ({ params }) => {
      const resolved = findArticleByAnySlug(params['slug'] ?? '');
      return resolved ? `/blog/${resolved.slug}` : '/المقالات';
    },
  },
  {
    path: 'اتصل-بنا',
    loadComponent: lazyPage(() => import('./pages/contact/contact').then((m) => m.ContactPage), '#/اتصل-بنا'),
    title: 'تواصل معنا | بيت التكنولوجيا',
  },
  {
    path: 'سياسة-الخصوصية',
    loadComponent: lazyPage(() => import('./pages/privacy/privacy').then((m) => m.PrivacyPage), '#/سياسة-الخصوصية'),
    title: 'سياسة الخصوصية | بيت التكنولوجيا',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
