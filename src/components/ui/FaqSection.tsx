import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { sortFaqs } from '../../utils/businessRules';

export function FaqSection() {
  const faqs = useAppStore((s) => s.faqs);

  const activeFaqs = useMemo(() => sortFaqs(faqs, true), [faqs]);

  const categories = useMemo(() => {
    const names = activeFaqs
      .map((item) => item.category?.trim() || '')
      .filter((name) => name.length > 0);
    return Array.from(new Set(names));
  }, [activeFaqs]);

  const showCategoryTabs = categories.length > 1;
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCategory !== 'Toutes' && !categories.includes(selectedCategory)) {
      setSelectedCategory('Toutes');
    }
  }, [categories, selectedCategory]);

  const visibleFaqs = useMemo(() => {
    if (!showCategoryTabs || selectedCategory === 'Toutes') return activeFaqs;
    return activeFaqs.filter((item) => item.category?.trim() === selectedCategory);
  }, [activeFaqs, showCategoryTabs, selectedCategory]);

  if (activeFaqs.length === 0) {
    return null;
  }

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="pt-4 sm:pt-6 border-t border-slate-200/80 space-y-4"
    >
      <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-200/80 pb-3">
        <div>
          <h2
            id="faq-heading"
            className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A] leading-tight inline-flex items-center gap-2"
          >
            <HelpCircle className="w-5 h-5 text-[#F97316] shrink-0" aria-hidden="true" />
            <span>Questions fréquentes des parents</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Tout savoir sur nos cours à domicile, la sélection des formateurs et l’inscription.
          </p>
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-28 bg-gradient-to-r from-[#1E3A8A] via-[#F97316] to-transparent rounded-full"
        />

        {showCategoryTabs && (
          <div
            role="tablist"
            aria-label="Filtrer les questions fréquentes"
            className="flex items-center gap-5 overflow-x-auto no-scrollbar snap-x"
          >
            {['Toutes', ...categories].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`relative snap-start min-h-[40px] inline-flex items-center pb-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#1E3A8A]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>{cat}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#F97316]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {visibleFaqs.map((faq) => {
          const isOpen = openFaqId === faq.id;
          const buttonId = `faq-btn-${faq.id}`;
          const panelId = `faq-panel-${faq.id}`;

          return (
            <div
              key={faq.id}
              className={`rounded-xl border bg-white overflow-hidden transition-colors ${
                isOpen ? 'border-[#1E3A8A]/40 shadow-xs' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                className="w-full min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  {faq.category && selectedCategory === 'Toutes' && (
                    <span className="block text-[11px] font-semibold text-[#F97316] mb-0.5">
                      {faq.category}
                    </span>
                  )}
                  <span className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 leading-snug block">
                    {faq.question}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#F97316]' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                aria-hidden={!isOpen}
                className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="px-4 pb-3.5 pt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line border-t border-slate-100">
                    {faq.answer}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <p className="text-xs sm:text-sm text-slate-700">
          Vous avez une autre question ou un besoin spécifique pour votre enfant ?
        </p>
        <Link
          to="/inscrire"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
        >
          <span>Démarrer une inscription</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
