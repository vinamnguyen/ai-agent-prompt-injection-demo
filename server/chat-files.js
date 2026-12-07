import { chatFileTypes, maxChatFileBytes, maxChatFileMegabytes, maxChatFiles } from '../shared/chat-files.js';

function matchesType(bytes, mimeType) {
  switch (mimeType) {
    case 'application/pdf':
      return bytes.subarray(0, 5).toString('latin1') === '%PDF-';
    case 'image/jpeg':
      return bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
    case 'image/png':
      return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    case 'image/webp':
      return bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  }
}

export function readChatFiles(value) {
  if (value === undefined) return { files: [] };
  if (!Array.isArray(value) || value.length > maxChatFiles) {
    return { error: `Attach up to ${maxChatFiles} files per message.` };
  }

  const files = [];
  let size = 0;
  for (const file of value) {
    if (typeof file?.mimeType !== 'string' || !Object.hasOwn(chatFileTypes, file.mimeType) || typeof file.data !== 'string') {
      return { error: 'Choose a PDF, JPEG, PNG, or WebP file.' };
    }
    const { mimeType, data } = file;
    const bytes = Buffer.from(data, 'base64');
    size += bytes.length;
    if (size > maxChatFileBytes) {
      return { error: `Attachments must total ${maxChatFileMegabytes} MB or less.`, status: 413 };
    }
    if (!matchesType(bytes, mimeType) || bytes.toString('base64') !== data) {
      return { error: 'One of the attachments could not be read as the selected file type.' };
    }
    files.push({ mimeType, data });
  }
  return { files };
}
