// The alert worker only sees committed inquiries. Never trust a source string alone:
// ordinary contact submissions can specify their own page.
export function checklistLookup(inquiry, alertResult) {
  if (inquiry.intent !== 'website-contact' || inquiry.source !== 'website:/resources/2027-readiness-checklist'
      || inquiry.is_test !== false || typeof inquiry.consent?.checklistUpdates !== 'boolean') return alertResult;

  if (!inquiry.email || !inquiry.profile_id || !inquiry.request_id || !Number.isFinite(Date.parse(inquiry.created_at))) {
    return { p_id: inquiry.id, p_message_id: null, p_error: 'Incomplete checklist inquiry' };
  }
  return {
    proceed: true, profileId: inquiry.profile_id, source: inquiry.source,
    since: new Date(Date.parse(inquiry.created_at) - 24 * 60 * 60 * 1000).toISOString(),
  };
}

export function checklistDelivery(lookup, inquiry, alertResult) {
  // The query returns the two oldest matching IDs since the start of this
  // request's rolling window. Later requests cannot displace a retry.
  const ids = Array.isArray(lookup.body) ? lookup.body.map(row => row?.id) : [];
  if (![200, 206].includes(lookup.statusCode) || !ids.length || ids.length > 2
      || ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length
      || (ids.length < 2 && !ids.includes(inquiry.id))) {
    return { p_id: inquiry.id, p_message_id: null, p_error: 'Could not verify checklist limit' };
  }
  if (!ids.includes(inquiry.id)) return alertResult;

  const pdf = 'https://sweetwater.technology/downloads/2027-readiness-checklist.pdf';
  const book = 'https://sweetwater.technology/book/';
  const subject = 'Your 2027 Small Business Readiness Checklist';
  const intro = 'Thanks for asking for the checklist. You can download it here:';
  const action = 'Download the checklist';
  const instructions = 'It takes about 15 minutes. Check what’s already true, then pick one quick win and do it this week.';
  const invitation = 'If you’d like to talk through the boxes you left empty, book a free 20-minute call:';
  const signature = ['Clint and Sheree', 'Sweetwater Technology', '1295 Smithdale Heights Drive, Cumming, GA 30040'];
  return {
    proceed: true, requestId: inquiry.request_id,
    email: {
      from: 'Sweetwater Technology <team@sweetwater.technology>', to: [inquiry.email], subject,
      text: [intro, action + ': ' + pdf, '', instructions, '', invitation + ' ' + book, '', ...signature].join('\n'),
      html: `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${subject}</title></head>
<body style="font:16px/1.6 Arial,sans-serif;color:#0f172a;margin:0;padding:24px"><div style="max-width:560px;margin:auto">
<p>${intro}</p>
<p><a href="${pdf}" style="display:inline-block;padding:12px 20px;background:#1d4ed8;border-radius:24px;color:#fff;font-weight:bold;text-decoration:none">${action}</a></p>
<p>${instructions}</p><p>${invitation} <a href="${book}">${book}</a></p>
<p>${signature.join('<br>')}</p></div></body></html>`,
    },
  };
}

export function checklistResult(response, alertResult) {
  if (response.statusCode >= 200 && response.statusCode < 300 && typeof response.body?.id === 'string' && response.body.id) {
    return alertResult;
  }
  // A missing message ID keeps the existing queue retryable. Do not store provider text or PII.
  return { p_id: alertResult.p_id, p_message_id: null, p_error: 'Checklist email failed (' + (response.statusCode || 'network') + ')' };
}
