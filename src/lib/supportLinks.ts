export interface SupportContactsConfig {
  supportWhatsappEnabled: boolean;
  supportWhatsapp: string;
  supportWhatsappLabel: string;
  supportTelegramEnabled: boolean;
  supportTelegram: string;
  supportTelegramLabel: string;
  supportTelegramChannelEnabled: boolean;
  supportTelegramChannel: string;
  supportTelegramChannelLabel: string;
  supportEmailEnabled: boolean;
  supportEmail: string;
  supportEmailLabel: string;
}

export const DEFAULT_SUPPORT_CONTACTS: SupportContactsConfig = {
  supportWhatsappEnabled: true,
  supportWhatsapp: '8801870866189',
  supportWhatsappLabel: 'WhatsApp Support',
  supportTelegramEnabled: true,
  supportTelegram: 'https://t.me/ahtaskpay_owner',
  supportTelegramLabel: 'Telegram Support',
  supportTelegramChannelEnabled: true,
  supportTelegramChannel: 'https://t.me/ahtaskpay',
  supportTelegramChannelLabel: 'Join Telegram Channel',
  supportEmailEnabled: true,
  supportEmail: 'ahtaskpay@gmail.com',
  supportEmailLabel: 'Support Email',
};

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveWhatsappUrl(raw?: string | null): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return '';

  if (/^https?:\/\//i.test(val)) {
    return isSafeHttpUrl(val) ? val : '';
  }

  if (/^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(val)) {
    const candidate = `https://${val}`;
    return isSafeHttpUrl(candidate) ? candidate : '';
  }

  let digits = val.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (/^01\d{9}$/.test(digits)) {
    digits = `88${digits}`;
  }

  if (digits.length >= 6) {
    return `https://wa.me/${digits}`;
  }

  return '';
}

export function formatWhatsappSubtitle(raw?: string | null): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return 'Direct chat assistance';

  if (/^https?:\/\//i.test(val) || /^(wa\.me|api\.whatsapp\.com)\//i.test(val)) {
    const normalized = val.startsWith('http') ? val : `https://${val}`;
    const match = normalized.match(/wa\.me\/(\d{6,15})/i) || normalized.match(/[?&]phone=(\d{6,15})/i);
    if (match?.[1]) {
      return `+${match[1]}`;
    }
    return 'Direct chat assistance';
  }

  const digits = val.replace(/[^\d]/g, '');
  if (digits.length >= 6) {
    const normalizedDigits = /^01\d{9}$/.test(digits) ? `88${digits}` : digits;
    return `+${normalizedDigits}`;
  }

  return 'Direct chat assistance';
}

export function resolveTelegramUrl(raw?: string | null): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return '';

  if (/^https?:\/\//i.test(val)) {
    return isSafeHttpUrl(val) ? val : '';
  }

  if (/^(t\.me|telegram\.me)\//i.test(val)) {
    const candidate = `https://${val}`;
    return isSafeHttpUrl(candidate) ? candidate : '';
  }

  const cleanHandle = val.replace(/^@+/, '').replace(/\s+/g, '');
  if (!cleanHandle || cleanHandle.includes(':')) {
    return '';
  }

  const candidate = `https://t.me/${cleanHandle}`;
  return isSafeHttpUrl(candidate) ? candidate : '';
}

export function formatTelegramHandle(raw?: string | null, fallback = 'Telegram'): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return fallback;

  if (val.startsWith('@')) {
    return val;
  }

  const urlMatch = val.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([^/?#\s]+)/i);
  if (urlMatch?.[1]) {
    const slug = urlMatch[1];
    if (slug.startsWith('+')) {
      return `t.me/${slug}`;
    }
    return `@${slug.replace(/^@+/, '')}`;
  }

  if (/^[a-zA-Z0-9_]{3,}$/.test(val)) {
    return `@${val}`;
  }

  return val;
}

export function formatEmailAddress(raw?: string | null): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return '';
  return val.replace(/^mailto:/i, '').trim();
}

export function resolveEmailHref(raw?: string | null): string {
  const email = formatEmailAddress(raw);
  if (!email || /[\r\n\s<>]/.test(email) || !email.includes('@')) {
    return '';
  }
  return `mailto:${email}`;
}

export interface ResolvedSupportContacts {
  whatsapp: {
    enabled: boolean;
    url: string;
    label: string;
    subtitle: string;
    rawValue: string;
  };
  telegram: {
    enabled: boolean;
    url: string;
    label: string;
    handle: string;
    rawValue: string;
  };
  telegramChannel: {
    enabled: boolean;
    url: string;
    label: string;
    handle: string;
    rawValue: string;
  };
  email: {
    enabled: boolean;
    href: string;
    address: string;
    label: string;
  };
}

export function getResolvedSupportContacts(config?: Partial<SupportContactsConfig> | null): ResolvedSupportContacts {
  const rawWhatsapp =
    config?.supportWhatsapp !== undefined ? config.supportWhatsapp : DEFAULT_SUPPORT_CONTACTS.supportWhatsapp;
  const whatsappUrl = resolveWhatsappUrl(rawWhatsapp);
  const whatsappEnabled = config?.supportWhatsappEnabled !== false && Boolean(whatsappUrl);

  const rawTelegram =
    config?.supportTelegram !== undefined ? config.supportTelegram : DEFAULT_SUPPORT_CONTACTS.supportTelegram;
  const telegramUrl = resolveTelegramUrl(rawTelegram);
  const telegramEnabled = config?.supportTelegramEnabled !== false && Boolean(telegramUrl);

  const rawChannel =
    config?.supportTelegramChannel !== undefined
      ? config.supportTelegramChannel
      : DEFAULT_SUPPORT_CONTACTS.supportTelegramChannel;
  const channelUrl = resolveTelegramUrl(rawChannel);
  const channelEnabled = config?.supportTelegramChannelEnabled !== false && Boolean(channelUrl);

  const rawEmail =
    config?.supportEmail !== undefined ? config.supportEmail : DEFAULT_SUPPORT_CONTACTS.supportEmail;
  const emailAddress = formatEmailAddress(rawEmail);
  const emailHref = resolveEmailHref(emailAddress);
  const emailEnabled = config?.supportEmailEnabled !== false && Boolean(emailHref);

  return {
    whatsapp: {
      enabled: whatsappEnabled,
      url: whatsappUrl,
      label: (config?.supportWhatsappLabel || '').trim() || DEFAULT_SUPPORT_CONTACTS.supportWhatsappLabel,
      subtitle: formatWhatsappSubtitle(rawWhatsapp),
      rawValue: rawWhatsapp,
    },
    telegram: {
      enabled: telegramEnabled,
      url: telegramUrl,
      label: (config?.supportTelegramLabel || '').trim() || DEFAULT_SUPPORT_CONTACTS.supportTelegramLabel,
      handle: formatTelegramHandle(rawTelegram, '@ahtaskpay_owner'),
      rawValue: rawTelegram,
    },
    telegramChannel: {
      enabled: channelEnabled,
      url: channelUrl,
      label:
        (config?.supportTelegramChannelLabel || '').trim() ||
        DEFAULT_SUPPORT_CONTACTS.supportTelegramChannelLabel,
      handle: formatTelegramHandle(rawChannel, 'Live updates & task alerts'),
      rawValue: rawChannel,
    },
    email: {
      enabled: emailEnabled,
      href: emailHref,
      address: emailAddress,
      label: (config?.supportEmailLabel || '').trim() || DEFAULT_SUPPORT_CONTACTS.supportEmailLabel,
    },
  };
}
