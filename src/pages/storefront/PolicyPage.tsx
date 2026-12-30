import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ChevronRight } from 'lucide-react';
import { POLICY_DOCS, PolicyDocument } from '../../config/marketplaceData';
import { useStore } from '../../context/StoreContext';

interface PolicyPageProps {
  slug: PolicyDocument['slug'];
}

export const PolicyPage: React.FC<PolicyPageProps> = ({ slug }) => {
  const { websiteSettings } = useStore();
  const doc = POLICY_DOCS[slug];
  const allDocs = Object.values(POLICY_DOCS);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <nav className="flex items-center gap-1.5 text-xs text-neutral-500 mb-5">
        <Link to="/" className="hover:text-[#ff4300]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#292933] font-medium">{doc.title}</span>
      </nav>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <aside className="md:col-span-3 bg-white border border-neutral-200 rounded-lg p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 px-2.5 pb-2">
            Policies &amp; Compliance
          </p>
          {allDocs.map((item) => (
            <Link
              key={item.slug}
              to={`/${item.slug}`}
              className={`block px-2.5 py-2 rounded text-sm transition-colors ${
                item.slug === slug
                  ? 'bg-[#fff2ed] text-[#ff4300] font-semibold'
                  : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              {item.shortTitle}
            </Link>
          ))}
        </aside>

        <article className="md:col-span-9 bg-white border border-neutral-200 rounded-lg p-6 sm:p-8 space-y-6">
          <header className="border-b border-neutral-200 pb-5 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
              <FileText className="w-3.5 h-3.5 text-[#ff4300]" />
              <span>Last updated: {doc.updatedAt} · {websiteSettings.siteName} Bangladesh</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">{doc.title}</h1>
            <p className="text-sm text-neutral-600 leading-relaxed">{doc.summary}</p>
          </header>

          <div className="space-y-6">
            {doc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="text-base font-bold text-[#292933]">{section.heading}</h2>
                {section.body.map((p, idx) => (
                  <p key={idx} className="text-sm text-neutral-600 leading-relaxed">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <footer className="pt-5 border-t border-neutral-200 text-xs text-neutral-500">
            Questions about this policy? Contact{' '}
            <a href={`mailto:${websiteSettings.supportEmail}`} className="text-[#008ED2] hover:underline">
              {websiteSettings.supportEmail}
            </a>{' '}
            or call <span className="font-mono-num text-[#292933]">{websiteSettings.supportPhoneHours}</span>.
          </footer>
        </article>
      </div>
    </div>
  );
};
