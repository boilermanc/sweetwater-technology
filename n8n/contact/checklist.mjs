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
  const online = 'https://sweetwater.technology/resources/2027-readiness-checklist/#checklist';
  const book = 'https://sweetwater.technology/book/';
  const subject = 'Your 2027 Small Business Readiness Checklist';
  const preheader = 'Print a copy for your team or fill it out online and see your score as you go.';
  const details = '24 items · 6 sections · About 15 minutes';
  const intro = 'Thanks for asking for a copy. Check what’s already true for your business, then pick one quick win for this week.';
  const download = 'Download the checklist';
  const printHint = 'A 4-page PDF to print or share';
  const interactive = 'Fill it out online';
  const scoreHint = 'See your score as you go';
  const tip = 'Send a test message through your own contact form. What does your customer see, and who on your team gets the message?';
  const invitation = 'Want a hand with the boxes you left empty?';
  const call = 'Book a free 20-minute call with us';
  const signOff = 'Clint and Sheree';
  const address = '1295 Smithdale Heights Drive, Cumming, GA 30040';
  return {
    proceed: true, requestId: inquiry.request_id,
    email: {
      from: 'Sweetwater Technology <team@sweetwater.technology>', to: [inquiry.email], subject,
      text: [
        subject, details, '', intro, '',
        download, printHint, pdf, '', interactive, scoreHint, online, '',
        'One quick win', tip, '', invitation, call, book, '',
        signOff, 'Sweetwater Technology', address,
      ].join('\n'),
      html: `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
  <style>
    @media only screen and (max-width:560px) {
      .outer { padding:12px 8px !important }
      .inner { padding:24px 20px !important }
      h1 { font-size:28px !important; line-height:32px !important }
      .option { display:block !important; width:100% !important; padding:0 !important }
      .option + .option { padding-top:16px !important }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#eef3f8;font-family:Arial,Helvetica,sans-serif">
<div lang="en" dir="ltr" style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${preheader}</div>
<table lang="en" dir="ltr" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef3f8">
<tr><td align="center" class="outer" style="padding:32px 16px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;border-radius:18px;overflow:hidden">
    <tr><td class="inner" bgcolor="#0f1e38" style="padding:30px 36px 32px;border-top:5px solid #2563eb">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
        <tr><td width="48"><img src="https://sweetwater.technology/images/sweetwater-mark.png" alt="" width="40" height="40" style="display:block;border:0"></td>
        <td style="color:#ffffff;font-size:19px;line-height:22px;font-weight:bold;letter-spacing:-0.8px">SWEETWATER<br><span style="color:#a9cdfd;font-size:9px;line-height:13px;letter-spacing:3.4px">TECHNOLOGY</span></td></tr>
      </table>
      <h1 style="margin:26px 0 12px;color:#ffffff;font-size:36px;line-height:41px;letter-spacing:-1px;text-wrap:balance">${subject}</h1>
      <p style="margin:0;color:#bbd8ff;font-size:15px;line-height:22px">${details}</p>
    </td></tr>
    <tr><td class="inner" style="padding:28px 36px 32px;color:#334155;font-size:16px;line-height:25px">
      <p style="margin:0 0 22px">${intro}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td class="option" align="center" valign="top" width="50%" style="padding-right:8px">
            <a href="${pdf}" style="display:block;background-color:#1d4ed8;border:2px solid #1d4ed8;border-radius:9px;color:#ffffff;font-size:16px;font-weight:bold;line-height:22px;padding:12px 6px;text-decoration:none">${download}</a>
            <p style="margin:8px 0 0;color:#475569;font-size:14px;line-height:20px">${printHint}</p>
          </td>
          <td class="option" align="center" valign="top" width="50%" style="padding-left:8px">
            <a href="${online}" style="display:block;background-color:#ffffff;border:2px solid #1d4ed8;border-radius:9px;color:#1d4ed8;font-size:16px;font-weight:bold;line-height:22px;padding:12px 6px;text-decoration:none">${interactive}</a>
            <p style="margin:8px 0 0;color:#475569;font-size:14px;line-height:20px">${scoreHint}</p>
          </td>
        </tr>
      </table>
      <div style="margin:26px 0;padding:18px 20px;background-color:#eff6ff;border-left:4px solid #2563eb;border-radius:0 10px 10px 0;color:#1e3a5f">
        <h2 style="margin:0 0 5px;font-size:18px;line-height:24px">One quick win</h2>
        <p style="margin:0">${tip}</p>
      </div>
      <p style="margin:0 0 18px">${invitation}<br><a href="${book}" style="color:#1d4ed8;text-decoration:underline">${call}</a>.</p>
      <p style="margin:0;color:#0f1e38;font-weight:bold">${signOff}</p>
    </td></tr>
  </table>
  <p style="margin:18px 8px 0;color:#475569;font-size:13px;line-height:20px"><strong>Sweetwater Technology</strong><br>${address}</p>
</td></tr></table>
</body></html>`,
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
