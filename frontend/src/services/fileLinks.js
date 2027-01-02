// Uploaded files open only for signed-in staff. <img> tags and new tabs can't send
// the session header, so links carry a short-lived token that only opens files.
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

let fileToken = null;

export function setFileToken(token) {
  fileToken = token || null;
}

/** Turn a stored `file_url` such as /api/uploads/visa/... into an address that opens. */
export function fileLink(fileUrl) {
  if (!fileUrl) return '';
  const address = `${BACKEND_URL}${fileUrl}`;
  return fileToken ? `${address}?t=${encodeURIComponent(fileToken)}` : address;
}
