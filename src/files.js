// Hands a file to the person: by the system's share sheet, the host, or as a download.
import { S } from './state.js';
import { downloads, makeBackup } from './storage.js';
import { toast } from './dom.js';
import { t } from './i18n.js';

export const saveFile = async (blob, filename) => {
  if (downloads) return downloads.save({ filename, data: blob });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
export const saveBackup = async () => {
  await saveFile(await makeBackup(), `spur-${new Date().toLocaleDateString('sv')}.json`);
  toast(t('backupDone'));
};
/** Safari, and every browser on an iPhone, deletes what a page has stored after seven days without a visit.
 *  A page on the home screen is spared. */
export const forgetful = () => {
  const { userAgent, standalone, maxTouchPoints } = navigator;
  const apple = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  const safari = /^((?!chrome|chromium|android).)*safari/i.test(userAgent);
  return S.solo && (apple || safari) && !standalone;
};
/** Copies text. Where the modern way is not allowed, the old one often still is. */
export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.style.cssText = 'position:fixed;top:0;opacity:0';
  // Inside an open window, because the rest of the page cannot be reached then.
  (document.querySelector('dialog[open]') || document.body).append(field);
  field.select();
  let done = false;
  try {
    done = document.execCommand('copy');
  } catch {}
  field.remove();
  return done;
};
export const canSave = () => S.solo || !!downloads;
/** On a phone the share sheet is the shortest way to a messenger, elsewhere the file is saved. */
export const sendFile = async (blob, filename) => {
  const file = new File([blob], filename, { type: blob.type });
  if (S.solo && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch {}
    return;
  }
  return saveFile(blob, filename);
};
