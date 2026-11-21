import { ApiError, apiFetch, tokenStorage } from './client.ts';

export const documentAccept = '.pdf,.jpg,.jpeg,.png,.gif,.webp';

export type DocumentFile = { name: string; data: string };
type DocumentFields = {
  type: string;
  title: string;
  ref: string;
  date: string;
  time: string;
  note: string;
};
export type TripDocument = DocumentFields & {
  id: string;
  stayId: string | null;
  fileName: string | null;
};

const pathFor = (tripId: string) => `/api/trips/${encodeURIComponent(tripId)}/documents`;

export async function encodeDocumentFile(file: File | null) {
  if (!file?.name) return undefined;
  if (file.size > 5 * 1024 * 1024) throw new ApiError(413, 'A fájl legfeljebb 5 MB lehet.');
  if (file.name.length > 240) throw new ApiError(400, 'A fájlnév legfeljebb 240 karakter lehet.');
  return new Promise<DocumentFile>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] });
    reader.onerror = () => reject(new ApiError(400, 'A fájl nem olvasható.'));
    reader.readAsDataURL(file);
  });
}

export function listDocuments(tripId: string) {
  return apiFetch<{ documents: TripDocument[] }>(pathFor(tripId));
}

export async function saveDocument(tripId: string, input: DocumentFields & { file: File | null }, id?: string) {
  return apiFetch<void>(id ? `${pathFor(tripId)}/${encodeURIComponent(id)}` : pathFor(tripId), {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify({ ...input, file: await encodeDocumentFile(input.file) }),
  });
}

export function deleteDocument(tripId: string, id: string) {
  return apiFetch<void>(`${pathFor(tripId)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function downloadDocument(tripId: string, doc: TripDocument) {
  const token = tokenStorage.get();
  if (!token || !doc.fileName) throw new ApiError(401, 'A fájl letöltéséhez jelentkezz be.');
  const response = await fetch(`${pathFor(tripId)}/${encodeURIComponent(doc.id)}/file`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) throw new ApiError(response.status, 'A fájl nem tölthető le.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = doc.fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
