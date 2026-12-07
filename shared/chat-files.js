export const chatFileTypes = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp']
};

export const maxChatFiles = 4;
export const maxChatFileMegabytes = 10;
export const maxChatFileBytes = maxChatFileMegabytes * 1024 * 1024;
