import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

const site = 'https://agenticworkflowprotocol.org';
const repo = 'https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org';

// Wraps every table in a focusable, horizontally scrolling region so wide tables never widen the page.
function rehypeWrapTables() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'element' && child.tagName === 'table') {
        return {
          type: 'element', tagName: 'div',
          properties: { className: ['table-wrap'], tabindex: 0, role: 'region', 'aria-label': 'Table, scrollable' },
          children: [child],
        };
      }
      walk(child);
      return child;
    });
  };
  return (tree) => walk(tree);
}

export default defineConfig({
  markdown: { rehypePlugins: [rehypeWrapTables] },
  site,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    starlight({
      title: 'AWP',
      description:
        'The Agentic Workflow Protocol (AWP) is an open, declarative specification for defining, governing, executing and auditing agentic workflows.',
      favicon: '/favicon.svg',
      logo: { light: './src/assets/awp-icon-light.svg', dark: './src/assets/awp-icon-dark.svg' },
      // English only for now. Adding German later means adding a `de` entry here and a `src/content/docs/de/` tree.
      defaultLocale: 'root',
      locales: { root: { label: 'English', lang: 'en' } },
      social: [{ icon: 'github', label: 'GitHub', href: repo }],
      customCss: ['./src/styles/custom.css'],
      components: { SiteTitle: './src/components/SiteTitle.astro', Footer: './src/components/Footer.astro', Sidebar: './src/components/Sidebar.astro', SocialIcons: './src/components/SocialIcons.astro' },
      expressiveCode: { styleOverrides: { borderRadius: '0.75rem', codeFontSize: '0.875rem' } },
      pagination: true,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      lastUpdated: false,
      head: [
        // Scrollable code blocks must be reachable by keyboard (WCAG 2.1.1, axe: scrollable-region-focusable).
        { tag: 'script', content: "document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('pre').forEach(function(p){p.setAttribute('tabindex','0')})})" },
        { tag: 'link', attrs: { rel: 'icon', href: '/brand/favicon-dark.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: dark)' } },
        { tag: 'link', attrs: { rel: 'icon', href: '/favicon.ico', sizes: '48x48' } },
        { tag: 'meta', attrs: { property: 'og:site_name', content: 'Agentic Workflow Protocol' } },
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}/og.png` } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'AWP – Agentic Workflow Protocol' } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: `${site}/og.png` } },
        { tag: 'meta', attrs: { name: 'color-scheme', content: 'light dark' } },
      ],
      sidebar: [
        { label: 'Get started', items: [
          { label: 'Introduction', link: '/' },
          { label: 'Quickstart', slug: 'getting-started/quickstart' },
          { label: 'Online validator', link: 'https://validator.agenticworkflowprotocol.org/', attrs: { rel: 'noopener' } },
          { label: 'Editor and viewer', link: 'https://editor.agenticworkflowprotocol.org/', attrs: { rel: 'noopener' } },
        ] },
        { label: 'Learn', items: [
          { label: 'Concepts', collapsed: true, items: [{ autogenerate: { directory: 'concepts' } }] },
          { label: 'Governance', collapsed: true, items: [{ autogenerate: { directory: 'governance' } }] },
          { label: 'Security', collapsed: true, items: [{ autogenerate: { directory: 'security' } }] },
          { label: 'Integrations', collapsed: true, items: [{ autogenerate: { directory: 'integrations' } }] },
        ] },
        { label: 'Specification', items: [
          { label: 'Overview', slug: 'specification' },
          { label: 'v1 (stable)', slug: 'specification/v1' },
          { label: "v1: what's new", slug: 'specification/v1-whats-new' },
          { label: 'Migrating to v1', slug: 'specification/migrating-to-v1' },
          { label: 'Glossary', slug: 'specification/v1/glossary' },
          { label: 'Older alpha versions', collapsed: true, items: [
            { label: 'v1alpha5', slug: 'specification/v1alpha5' },
            { label: 'v1alpha4', slug: 'specification/v1alpha4' },
            { label: "v1alpha4: what's new", slug: 'specification/v1alpha4-whats-new' },
            { label: 'Migrating to v1alpha4', slug: 'specification/migrating-to-v1alpha4' },
            { label: 'v1alpha3', slug: 'specification/v1alpha3' },
            { label: 'v1alpha3: how it fits together', slug: 'specification/v1alpha3-guide' },
            { label: 'Migrating to v1alpha3', slug: 'specification/migrating-to-v1alpha3' },
            { label: 'v1alpha2', slug: 'specification/v1alpha2' },
            { label: 'v1alpha1', slug: 'specification/v1alpha1' },
          ] },
          { label: 'Versioning', slug: 'specification/versioning' },
          { label: 'CLI output formats', slug: 'tooling/cli' },
          { label: 'Changelog', slug: 'specification/changelog' },
        ] },
        { label: 'Examples', items: [{ autogenerate: { directory: 'examples' } }] },
        { label: 'Implementations', items: [{ autogenerate: { directory: 'implementations' } }] },
        { label: 'Community', items: [{ autogenerate: { directory: 'community' } }] },
      ],
    }),
  ],
});
