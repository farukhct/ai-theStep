import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ArrowLeft, ChevronRight, CheckCircle2, Search } from 'lucide-react';
import { BLOG_POSTS_SEED } from '../../config/marketplaceData';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../../components/storefront/ProductCard';

export const BlogPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { products } = useStore();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(BLOG_POSTS_SEED.map((p) => p.category)))],
    []
  );

  const post = useMemo(
    () => (slug ? BLOG_POSTS_SEED.find((p) => p.slug === slug) : undefined),
    [slug]
  );

  if (post) {
    const relatedProducts = products
      .filter((p) => p.status === 'active' && p.category === post.relatedCategoryId)
      .slice(0, 4);

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        <nav className="flex items-center gap-1.5 text-xs text-neutral-500">
          <Link to="/" className="hover:text-[#ff4300]">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/blog" className="hover:text-[#ff4300]">Guides &amp; Blog</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#292933] font-medium truncate max-w-xs">{post.category}</span>
        </nav>

        <article className="bg-white border border-neutral-200 rounded-lg p-6 sm:p-10 space-y-6">
          <header className="space-y-2 border-b border-neutral-200 pb-5">
            <p className="text-xs text-neutral-500">
              {post.category} · {post.publishedAt} · {post.readMinutes} min read · By {post.author}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] leading-tight">{post.title}</h1>
            <p className="text-sm sm:text-base text-neutral-600">{post.excerpt}</p>
          </header>

          <div className="space-y-4 text-sm sm:text-base text-neutral-700 leading-relaxed">
            {post.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-[#292933]">Quick Takeaways</h2>
            <ul className="space-y-2 text-sm text-neutral-700">
              {post.tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1b8a3a] shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ff4300] hover:underline">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to all guides</span>
          </Link>
        </article>

        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-[#292933]">Related Products</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} onSelect={(prod) => navigate(`/products/${prod.id}`)} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const visible = BLOG_POSTS_SEED.filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    const q = query.trim().toLowerCase();
    if (q && !`${p.title} ${p.excerpt} ${p.category}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-[#ff4300]" />
            <span>Buying Guides &amp; Blog</span>
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Practical tips on gadgets, skincare authenticity, sizing, and EPS payments in Bangladesh.
          </p>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer transition-colors ${
              selectedCategory === cat
                ? 'bg-[#292933] text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:border-[#ff4300]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((article) => (
          <Link
            key={article.slug}
            to={`/blog/${article.slug}`}
            className="bg-white border border-neutral-200 hover:border-[#ff4300] rounded-lg p-5 flex flex-col justify-between gap-4 transition-colors"
          >
            <div className="space-y-2">
              <p className="text-[11px] text-neutral-500">
                {article.category} · {article.publishedAt} · {article.readMinutes} min read
              </p>
              <h2 className="text-base font-bold text-[#292933] leading-snug">{article.title}</h2>
              <p className="text-xs text-neutral-600 leading-relaxed line-clamp-3">{article.excerpt}</p>
            </div>
            <span className="text-xs font-semibold text-[#ff4300]">Read guide →</span>
          </Link>
        ))}
      </div>
    </div>
  );
};
