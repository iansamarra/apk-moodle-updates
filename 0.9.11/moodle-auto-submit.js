'use strict';

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;

function submissionStatus(payload) {
  const attempt = payload?.lastattempt || payload || {};
  const submission = attempt.teamsubmission || attempt.submission || {};
  return String(submission.status || '').toLowerCase();
}

function isEnabledFlag(value) {
  return value === true || Number(value) === 1;
}

function hasFileSubmission(assignment) {
  if (isEnabledFlag(assignment?.nosubmissions)) return false;
  return Array.isArray(assignment?.configs) && assignment.configs.some(config =>
    config?.subtype === 'assignsubmission' && config?.plugin === 'file'
  );
}

function submissionFiles(payload) {
  const attempt = payload?.lastattempt || payload || {};
  const submission = attempt.teamsubmission || attempt.submission || {};
  if (!Array.isArray(submission.plugins)) return null;
  const files = [];
  for (const plugin of submission.plugins) {
    if (plugin?.type !== 'file' && !String(plugin?.name || '').toLowerCase().includes('file')) continue;
    if (!Array.isArray(plugin.fileareas)) continue;
    for (const area of plugin.fileareas) if (Array.isArray(area.files)) files.push(...area.files);
  }
  return files;
}

function hasExistingSubmissionFiles(payload) {
  const files = submissionFiles(payload);
  return files === null ? null : files.length > 0;
}

function matchesUploadedFile(files, filename, expectedSize) {
  if (!Array.isArray(files)) return false;
  const match = files.find(file => file?.filename === filename);
  if (!match) return false;
  if (match.filesize !== undefined && match.filesize !== null && Number(match.filesize) !== expectedSize) return false;
  return true;
}

function warningsOrThrow(result, stage) {
  if (result?.exception) throw new Error(stage + ': ' + (result.message || result.errorcode || 'Moodle error'));
  if (Array.isArray(result) && result.length) {
    throw new Error(stage + ': ' + result.map(item => item.message || item.warningcode || 'warning').join('; '));
  }
}

function createMoodleAutoSubmitter({
  moodleRequest,
  uploadFile,
  exportLatestDriveFile,
  now = Date.now,
  leadTimeMs = FIVE_HOURS_MS
} = {}) {
  if (typeof moodleRequest !== 'function' || typeof uploadFile !== 'function' ||
      typeof exportLatestDriveFile !== 'function') {
    throw new TypeError('moodleRequest, uploadFile y exportLatestDriveFile son obligatorios');
  }
  const inFlight = new Set();

  async function submitIfDue({ assignment, dueAt, driveFileId, enabled = true } = {}) {
    const assignmentId = Number(assignment?.id);
    const dueSeconds = Number(dueAt);
    if (!enabled) return { status: 'disabled' };
    if (!Number.isSafeInteger(assignmentId) || assignmentId <= 0) throw new Error('assignment_id_invalid');
    if (!Number.isFinite(dueSeconds) || dueSeconds <= 0) throw new Error('due_date_invalid');

    const dueMs = dueSeconds * 1000;
    const current = now();
    if (current < dueMs - leadTimeMs) return { status: 'not_due' };
    if (current >= dueMs) return { status: 'past_due' };
    if (!driveFileId || typeof driveFileId !== 'string') return { status: 'drive_file_missing' };
    if (isEnabledFlag(assignment.teamsubmission)) return { status: 'team_submission_manual_review' };
    if (assignment.requiresubmissionstatement === true || Number(assignment.requiresubmissionstatement) === 1) {
      return { status: 'manual_acceptance_required' };
    }
    if (!(assignment.requiresubmissionstatement === false || Number(assignment.requiresubmissionstatement) === 0)) {
      return { status: 'submission_statement_unknown' };
    }
    if (!hasFileSubmission(assignment)) return { status: 'file_submission_unavailable' };

    const key = String(assignmentId);
    if (inFlight.has(key)) return { status: 'already_running' };
    inFlight.add(key);
    try {
      const before = await moodleRequest('mod_assign_get_submission_status', { assignid: assignmentId });
      const beforeStatus = submissionStatus(before);
      if (beforeStatus === 'submitted') return { status: 'already_submitted' };
      if (beforeStatus !== 'new' && beforeStatus !== 'draft') {
        return { status: 'submission_state_manual_review', submissionStatus: beforeStatus || 'unknown' };
      }
      if (beforeStatus === 'draft') {
        const existingFiles = hasExistingSubmissionFiles(before);
        if (existingFiles === null) return { status: 'draft_state_unknown_manual_review' };
        if (existingFiles) return { status: 'existing_draft_manual_review' };
      }

      const exported = await exportLatestDriveFile(driveFileId, {
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
      if (!exported || !(exported.bytes instanceof Uint8Array) || exported.bytes.byteLength === 0) {
        throw new Error('drive_export_empty');
      }
      const filename = String(exported.filename || 'Blurpp-entrega.docx');
      const expectedSize = exported.bytes.byteLength;
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._ ()-]{0,179}$/.test(filename) || !filename.toLowerCase().endsWith('.docx')) {
        throw new Error('drive_export_filename_invalid');
      }

      const uploaded = await uploadFile({ filename, bytes: exported.bytes });
      const draftItemId = Number(uploaded?.itemid);
      if (!Number.isSafeInteger(draftItemId) || draftItemId <= 0) throw new Error('moodle_upload_itemid_missing');

      const saved = await moodleRequest('mod_assign_save_submission', {
        assignmentid: assignmentId,
        'plugindata[files_filemanager]': draftItemId
      });
      warningsOrThrow(saved, 'save_submission');

      const afterSave = await moodleRequest('mod_assign_get_submission_status', { assignid: assignmentId });
      const draftFiles = submissionFiles(afterSave);
      if (draftFiles === null) throw new Error('moodle_saved_files_unverified');
      if (!matchesUploadedFile(draftFiles, filename, expectedSize)) throw new Error('moodle_saved_file_missing_or_size_mismatch');
      if (submissionStatus(afterSave) !== 'submitted') {
        const submitted = await moodleRequest('mod_assign_submit_for_grading', {
          assignmentid: assignmentId,
          acceptsubmissionstatement: 0
        });
        warningsOrThrow(submitted, 'submit_for_grading');
      }

      const verified = await moodleRequest('mod_assign_get_submission_status', { assignid: assignmentId });
      if (submissionStatus(verified) !== 'submitted') throw new Error('moodle_submission_not_verified');
      const finalFiles = submissionFiles(verified);
      if (!matchesUploadedFile(finalFiles, filename, expectedSize)) {
        throw new Error('moodle_submitted_file_not_verified');
      }
      return {
        status: 'submitted',
        assignmentId,
        filename,
        driveFileId,
        verifiedAt: new Date(now()).toISOString()
      };
    } finally {
      inFlight.delete(key);
    }
  }

  return Object.freeze({ submitIfDue });
}

const autoSubmitApi = { FIVE_HOURS_MS, createMoodleAutoSubmitter, hasExistingSubmissionFiles, hasFileSubmission, isEnabledFlag, matchesUploadedFile, submissionFiles, submissionStatus };
if (typeof module !== 'undefined' && module.exports) module.exports = autoSubmitApi;
if (typeof window !== 'undefined') window.BlurppMoodleAutoSubmit = autoSubmitApi;
