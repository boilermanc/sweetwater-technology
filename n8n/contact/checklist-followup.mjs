// These functions also run inside n8n Code nodes. Keep the boundary narrow:
// the service-only claim has already locked one job and rechecked suppression.
export function checkedFollowup(job, now) {
  if (job && typeof job === 'object' && !Array.isArray(job) && Object.keys(job).length === 0) return [];
  const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
  const due = typeof job?.due_at === 'string' ? Date.parse(job.due_at) : NaN;
  if (job?.opted_in !== true || job.consent_version !== 'checklist-v2' ||
      !isUuid(job.job_id) || !isUuid(job.claim_id) || ![2, 5].includes(job.day) ||
      !Number.isFinite(due) || !Number.isFinite(now) || due > now || now - due >= 23 * 60 * 60 * 1000 ||
      typeof job.email !== 'string' || !job.email || job.email.trim().toLowerCase() !== job.email) {
    throw new Error('Missing or invalid checklist follow-up authorization');
  }
  return [{ json: {
    jobId: job.job_id, claimId: job.claim_id, day: job.day,
    email: job.email, firstName: job.first_name,
  } }];
}

export function followupOutcome(response, job) {
  const status = response?.statusCode;
  const accepted = Number.isInteger(status) && status >= 200 && status < 300 &&
    typeof response.body?.id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(response.body.id);
  return {
    p_job_id: job.jobId, p_claim_id: job.claimId,
    p_message_id: accepted ? response.body.id : null,
    p_error: accepted ? null : 'Resend did not confirm delivery (' + (Number.isInteger(status) ? status : 'network') + ')',
  };
}
