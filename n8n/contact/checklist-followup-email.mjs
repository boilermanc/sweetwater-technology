// The workflow embeds this function verbatim in a Code node after eligibility checks.
export function checklistFollowupEmail(day, firstName, email, unsubscribeUrl) {
  if (day !== 2 && day !== 5) throw new Error('Unknown checklist follow-up');
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@<>,;:"\\\x00-\x1f\x7f]+@[^\s@<>,;:"\\\x00-\x1f\x7f]+\.[^\s@<>,;:"\\\x00-\x1f\x7f]+$/.test(email)) {
    throw new Error('Expected one checklist recipient');
  }
  if (typeof unsubscribeUrl !== 'string' || !/^https:\/\/[a-z0-9.-]+(?::\d+)?\/[^\s<>"'\\\x00-\x1f\x7f]+$/i.test(unsubscribeUrl)) {
    throw new Error('Invalid checklist unsubscribe URL');
  }
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const name = typeof firstName === 'string' ? firstName.trim() : '';
  const greeting = /^[\p{L}][\p{L}\p{M} ’'.-]{0,39}$/u.test(name) ? 'Hi ' + name + ',' : 'Hi there,';
  const message = day === 2 ? {
    subject: 'Which checklist box should you tackle first?',
    preheader: 'Try this five-minute check on the last three quotes you sent.',
    title: 'Pick one fix for this week',
    intro: 'If you have a few empty boxes on your 2027 checklist, ask yourself which one could cost you a customer this week. Start there.',
    example: 'Try it with your last three quotes',
    tip: 'Take five minutes to look them over. For each one that’s still open, can you name the person who’ll follow up and the day they’ll do it?',
    action: 'If either answer is missing, put a reminder on the calendar. Even a note as simple as “Sam will call about the porch quote on Thursday” gives someone a clear next step.',
    cta: 'Open the online checklist',
    url: 'https://sweetwater.technology/resources/2027-readiness-checklist/?src=checklist-day-2#checklist',
  } : {
    subject: 'Want a hand with your checklist?',
    preheader: 'Bring one question to a free 20-minute call with Clint or Sheree.',
    title: 'Let’s talk through one question',
    intro: 'Is there a job in your business that always seems to get stuck in the same place? Bring it to a free 20-minute call with Clint or Sheree.',
    example: 'One question you could bring',
    tip: '“All our quote requests go to one person. How can we make sure someone answers them when she’s out?”',
    action: 'Walk us through what happens today. Together we’ll pick one change you can try this week with the tools you already have. You don’t need a finished checklist or a score.',
    cta: 'Book a free 20-minute call',
    url: 'https://sweetwater.technology/book/?src=checklist-day-5',
  };
  const { subject, preheader, title, intro, example, tip, action, cta, url } = message;
  const series = '2027 Readiness Checklist · ' + (day === 2 ? '1' : '2') + ' of 2';
  const signOff = 'Clint and Sheree';
  const reason = 'You asked for two follow-up emails when you requested the 2027 checklist.';
  const address = '1295 Smithdale Heights Drive, Cumming, GA 30040';
  const unsubscribe = 'Unsubscribe from Sweetwater Technology emails';
  return {
    from: 'Sweetwater Technology <team@sweetwater.technology>',
    to: [email],
    subject,
    headers: {
      'List-Unsubscribe': '<' + unsubscribeUrl + '>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
    text: [
      series, '', title, '', greeting, '', intro, '', example, tip, '', action, '',
      cta, url, '', signOff, 'Sweetwater Technology', '', reason, unsubscribe, unsubscribeUrl, address,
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
      h1 { font-size:28px !important; line-height:33px !important }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#eef3f8;font-family:Arial,Helvetica,sans-serif">
<div lang="en" dir="ltr" style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${preheader}</div>
<table lang="en" dir="ltr" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef3f8">
<tr><td align="center" class="outer" style="padding:32px 16px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;border-radius:18px;overflow:hidden;text-align:left">
    <tr><td class="inner" bgcolor="#0f1e38" style="padding:28px 36px;border-top:5px solid #2563eb">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
        <tr><td width="48"><img src="https://sweetwater.technology/images/sweetwater-mark.png" alt="" width="40" height="40" style="display:block;border:0"></td>
        <td style="color:#ffffff;font-size:19px;line-height:22px;font-weight:bold;letter-spacing:-0.8px">SWEETWATER<br><span style="color:#a9cdfd;font-size:9px;line-height:13px;letter-spacing:3.4px">TECHNOLOGY</span></td></tr>
      </table>
      <p style="margin:24px 0 6px;color:#bbd8ff;font-size:15px;line-height:22px">${series}</p>
      <h1 style="margin:0;color:#ffffff;font-size:34px;line-height:40px;letter-spacing:-1px;text-wrap:balance">${title}</h1>
    </td></tr>
    <tr><td class="inner" style="padding:26px 36px 30px;color:#334155;font-size:16px;line-height:25px">
      <p style="margin:0 0 12px;overflow-wrap:anywhere">${escape(greeting)}</p>
      <p style="margin:0">${intro}</p>
      <div style="margin:20px 0;padding:16px 18px;background-color:#eff6ff;border-left:4px solid #2563eb;border-radius:0 10px 10px 0;color:#1e3a5f">
        <h2 style="margin:0 0 5px;font-size:18px;line-height:24px">${example}</h2>
        <p style="margin:0">${tip}</p>
      </div>
      <p style="margin:0 0 22px">${action}</p>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
        <tr><td bgcolor="#1d4ed8" align="center" style="border-radius:9px">
          <a href="${url}" style="display:block;padding:13px 20px;color:#ffffff;font-size:16px;line-height:22px;font-weight:bold;text-decoration:none">${cta}</a>
        </td></tr>
      </table>
      <p style="margin:22px 0 0;color:#0f1e38;font-weight:bold">${signOff}</p>
    </td></tr>
  </table>
  <p style="max-width:540px;margin:20px 10px 0;color:#475569;font-size:14px;line-height:21px">${reason}<br>
    <a href="${escape(unsubscribeUrl)}" style="display:inline-block;padding:12px 0;color:#1d4ed8;text-decoration:underline">${unsubscribe}</a><br>
    <strong>Sweetwater Technology</strong><br>${address}</p>
</td></tr></table>
</body></html>`,
  };
}
