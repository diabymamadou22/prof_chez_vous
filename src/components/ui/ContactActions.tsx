import { MessageCircle, MessageSquareText, Phone } from 'lucide-react';
import { buildPhoneLinks } from '../../utils/businessRules';

interface ContactActionsProps {
  phone?: string | null;
  contactName?: string;
  defaultMessage?: string;
  size?: 'xs' | 'sm';
  compact?: boolean;
  showPhoneBadge?: boolean;
}

export function ContactActions({
  phone,
  contactName,
  defaultMessage,
  size = 'xs',
  compact = false,
  showPhoneBadge = false,
}: ContactActionsProps) {
  const links = buildPhoneLinks(phone, defaultMessage);

  if (!links) {
    return <span className="text-xs text-slate-400">Non renseigné</span>;
  }

  const targetLabel = contactName ? ` ${contactName}` : '';

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1 shrink-0">
        {showPhoneBadge && (
          <span className="font-mono text-xs font-medium text-slate-800 mr-1 whitespace-nowrap">
            {links.displayPhone}
          </span>
        )}
        <a
          href={links.telHref}
          aria-label={`Appeler${targetLabel} (${links.displayPhone})`}
          title={`Appeler ${links.displayPhone}`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 text-white transition-colors"
        >
          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
        <a
          href={links.smsHref}
          aria-label={`Envoyer un SMS à${targetLabel} (${links.displayPhone})`}
          title={`SMS à ${links.displayPhone}`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
        >
          <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
        <a
          href={links.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Contacter${targetLabel} sur WhatsApp (${links.displayPhone})`}
          title={`WhatsApp à ${links.displayPhone}`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  const btnPadding =
    size === 'xs'
      ? 'px-2 py-1 text-[11px] min-h-[28px]'
      : 'px-2.5 py-1.5 text-xs min-h-[32px]';
  const iconSize = size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <div className="flex flex-wrap items-center gap-1">
      {showPhoneBadge && (
        <span className="font-mono text-xs font-semibold text-slate-800 mr-1">
          {links.displayPhone}
        </span>
      )}
      <a
        href={links.telHref}
        aria-label={`Appeler${targetLabel} (${links.displayPhone})`}
        title={`Appeler ${links.displayPhone}`}
        className={`inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 text-white font-semibold transition-colors whitespace-nowrap ${btnPadding}`}
      >
        <Phone className={iconSize} aria-hidden="true" />
        <span>Appeler</span>
      </a>
      <a
        href={links.smsHref}
        aria-label={`Envoyer un SMS à${targetLabel} (${links.displayPhone})`}
        title={`Envoyer un message SMS à ${links.displayPhone}`}
        className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold transition-colors whitespace-nowrap ${btnPadding}`}
      >
        <MessageSquareText className={iconSize} aria-hidden="true" />
        <span>Message</span>
      </a>
      <a
        href={links.whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Contacter${targetLabel} sur WhatsApp (${links.displayPhone})`}
        title={`Envoyer un message WhatsApp à ${links.displayPhone}`}
        className={`inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors whitespace-nowrap ${btnPadding}`}
      >
        <MessageCircle className={iconSize} aria-hidden="true" />
        <span>WhatsApp</span>
      </a>
    </div>
  );
}
