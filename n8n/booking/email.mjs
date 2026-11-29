import {googleMeetUrl} from './meet.mjs';
import { randomUUID } from 'node:crypto';
export function bookingEmail(event, booking, config, now = Date.now(), management = null) {
  if (event?.status !== 'confirmed' || event.id !== booking.eventId || event.extendedProperties?.private?.sweetwaterRequestId !== booking.requestId || event.extendedProperties.private.sweetwaterEmail !== booking.email || event.extendedProperties.private.sweetwaterName !== booking.name || event.extendedProperties.private.sweetwaterTopic !== booking.topic || Date.parse(event.start?.dateTime) !== Date.parse(booking.start) || Date.parse(event.end?.dateTime) !== Date.parse(booking.end)) return null;
  if (event.extendedProperties.private.sweetwaterConfirmationId) return null;
  // Never replay an uncertain send outside Resend's 24-hour deduplication window.
  const age = now - Date.parse(event.created);
  if (!Number.isFinite(age) || age < 0 || age > 23 * 3600000) return null;
  const date = new Intl.DateTimeFormat('en-US', {timeZone:config.timeZone, weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(booking.start));
  const time = new Intl.DateTimeFormat('en-US', {timeZone:config.timeZone,hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const when = date + ', ' + time.format(new Date(booking.start)) + ' to ' + time.format(new Date(booking.end));
  const validId = x => typeof x === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
  const managementUrl = management?.ok === true && management.bookingId === booking.requestId && management.eventId === booking.eventId && validId(management.token) && validId(management.bookingId) ? 'https://sweetwater.technology/book/manage#id=' + management.bookingId + '&token=' + management.token : null;
  const changeText = managementUrl ? 'Cancel or reschedule your call: ' + managementUrl + '\nKeep this private link to yourself.' : 'Need to change or cancel? Reply to this email at team@sweetwater.technology.';
  const meet=googleMeetUrl(event);
  const callText=meet?'Join your call on Google Meet: '+meet:'Your Google Meet link is not available yet. Reply to this email for help joining.';
  const trace = booking.topic.split('\n', 1)[0] === 'Sweetwater Trace demo';
  const appointment = trace ? 'Sweetwater Trace demo' : 'free 20-minute call with Sweetwater Technology';
  const agenda = trace ? 'We’ll walk through a fictional quote request and use two teammates’ accounts to build a playbook.' : "We'll talk about where work gets stuck and what might make the biggest difference. No preparation is needed.";
  const heading = trace ? 'Your Sweetwater Trace demo is booked.' : 'Your call is booked.';
  const subject = trace ? 'Your Sweetwater Trace demo is confirmed' : 'Your Sweetwater call is confirmed';
  const text = `Hi ${booking.name},\n\nYour ${appointment} is booked.\n\n${when}\nTime zone: ${config.timeZone}\n\n${agenda} ${callText}\n\n${changeText}\n\nClint and Sheree\nSweetwater Technology\nhttps://sweetwater.technology\n\nBooking reference: ${booking.eventId}`;
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${subject}</title></head><body style="margin:0;background:#f1f5fb;color:#142035;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:600px;background:#fff;border-radius:16px" cellpadding="0" cellspacing="0"><tr><td style="background:#1556e8;color:#fff;padding:28px;border-radius:16px 16px 0 0"><p style="margin:0 0 12px;font-size:16px">SWEETWATER TECHNOLOGY</p><h1 style="margin:0;font-size:28px">${heading}</h1></td></tr><tr><td style="padding:28px;font-size:16px;line-height:1.6"><p>Hi ${escape(booking.name)},</p><p>${trace ? 'Your 20-minute Sweetwater Trace demo is confirmed.' : 'Your free 20-minute introductory call is confirmed.'}</p><p style="padding:18px;background:#eef4ff;border-radius:10px"><strong>${escape(when)}</strong><br>Time zone: ${escape(config.timeZone)}</p><p>${agenda}</p><p>${meet?`<a href="${meet}" style="display:inline-block;background:#1556e8;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Join Google Meet</a><br>${meet}`:callText}</p>${managementUrl ? `<p><a href="${escape(managementUrl)}" style="display:inline-block;background:#1556e8;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Cancel or reschedule</a></p><p style="font-size:13px">Keep this private link to yourself. You can also reply to this email for help.</p>` : `<p>Need to change or cancel? Reply to this email at <a href="mailto:team@sweetwater.technology">team@sweetwater.technology</a>.</p>`}<p>Clint and Sheree<br><a href="https://sweetwater.technology">Sweetwater Technology</a></p><p style="font-size:12px;color:#536075">Booking reference: ${escape(booking.eventId)}</p></td></tr></table></td></tr></table></body></html>`;
  return {from:'Sweetwater Technology <team@sweetwater.technology>',to:[booking.email],reply_to:'team@sweetwater.technology',subject:subject+' — '+date,html,text};
}
export function confirmationMarker(response, event) {
  if (response?.statusCode !== 200 || typeof response.body?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(response.body.id)) return null;
  return {extendedProperties:{private:{...event.extendedProperties.private,sweetwaterConfirmationId:response.body.id}}};
}
export function addEmailNodes(workflow, config) {
  const code = (name,js) => ({id:randomUUID(),name,type:'n8n-nodes-base.code',typeVersion:2,position:[4800,720],parameters:{jsCode:js}});
  const google = (name,method,body) => ({id:randomUUID(),name,type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[5040,720],parameters:{method,url:"={{ 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent("+JSON.stringify(config.calendarId)+") + '/events/' + $('Validate booking request').first().json.booking.eventId + '?conferenceDataVersion=1&sendUpdates=none' }}",authentication:'predefinedCredentialType',nodeCredentialType:'googleCalendarOAuth2Api',...(body?{sendBody:true,specifyBody:'json',jsonBody:body}:{}),options:{timeout:10000,response:{response:{fullResponse:true,neverError:true,responseFormat:'json'}}}}});
  const nodes=[
    code('Confirmed booking email only',"const r=$input.first().json; if(r.statusCode!==200 || r.body?.confirmed!==true)return []; return [{json:{booking:$('Validate booking request').first().json.booking}}];"),
    {id:randomUUID(),name:'Allow Meet provisioning',type:'n8n-nodes-base.wait',typeVersion:1.1,parameters:{amount:5,unit:'seconds'},position:[4900,720]},
    google('Read confirmation email status','GET'),
    code('Prepare private booking link',googleMeetUrl.toString()+'\n'+bookingEmail.toString()+"\nconst r=$input.first().json;if(r.statusCode!==200)return [];return bookingEmail(r.body,$('Validate booking request').first().json.booking,"+JSON.stringify(config)+")?[{json:{}}]:[];"),
    {id:randomUUID(),name:'Register private booking link',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[5300,720],onError:'continueRegularOutput',parameters:{method:'POST',url:'https://horvjqqifgrzxesuxtfm.supabase.co/rest/v1/rpc/sweetwater_manage_booking',authentication:'predefinedCredentialType',nodeCredentialType:'supabaseApi',sendBody:true,specifyBody:'json',jsonBody:'={{ JSON.stringify({p_action:"register",p_booking_id:$("Validate booking request").first().json.booking.requestId,p_start:$("Validate booking request").first().json.booking.start}) }}',options:{timeout:10000,response:{response:{fullResponse:true,neverError:true,responseFormat:'json'}}}}},
    code('Build Sweetwater confirmation',googleMeetUrl.toString()+'\n'+bookingEmail.toString()+"\nconst r=$('Read confirmation email status').first().json,registration=$input.first().json;const payload=bookingEmail(r.body,$('Validate booking request').first().json.booking,"+JSON.stringify(config)+",Date.now(),registration.statusCode===200?registration.body:null);return payload?[{json:{payload,event:r.body}}]:[];"),
    {id:randomUUID(),name:'Send Sweetwater confirmation',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[5520,720],retryOnFail:true,maxTries:3,waitBetweenTries:1000,onError:'continueRegularOutput',parameters:{method:'POST',url:'https://api.resend.com/emails',authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth',sendHeaders:true,headerParameters:{parameters:[{name:'Idempotency-Key',value:'={{ "sweetwater-booking/" + $("Validate booking request").first().json.booking.eventId }}'}]},sendBody:true,specifyBody:'json',jsonBody:'={{ JSON.stringify($json.payload) }}',options:{timeout:10000,response:{response:{fullResponse:true,responseFormat:'json'}}}}},
    code('Record accepted confirmation',confirmationMarker.toString()+"\nconst patch=confirmationMarker($input.first().json,$('Build Sweetwater confirmation').first().json.event);return patch?[{json:{patch}}]:[];"),
    google('Save confirmation email receipt','PATCH','={{ JSON.stringify($json.patch) }}')
  ];
  // Do not overwrite a concurrent cancellation/reschedule with an older property snapshot.
  const receipt=nodes.at(-1);receipt.parameters.sendHeaders=true;receipt.parameters.headerParameters={parameters:[{name:'If-Match',value: "={{ $('Build Sweetwater confirmation').first().json.event.etag }}"}]};
  nodes.forEach((n,i)=>{n.position=[4800+i*260,720];workflow.nodes.push(n);});
  const chain=['Return public response',...nodes.map(n=>n.name)];
  for(let i=0;i<chain.length-1;i++)workflow.connections[chain[i]]={main:[[{node:chain[i+1],type:'main',index:0}]]};
  return workflow;
}
