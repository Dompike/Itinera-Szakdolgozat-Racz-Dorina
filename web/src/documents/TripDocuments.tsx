import { useEffect, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { deleteDocument, downloadDocument, listDocuments, saveDocument, type TripDocument } from '../api/documents.ts';
import type { TripDetail } from '../api/trips.ts';
import DocumentsView from './DocumentsView.jsx';
import './documents.css';
import './document-sheet.css';

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function TripDocuments({ detail }: { detail: TripDetail }) {
  const { trip, stays, transports } = detail;
  const [stored, setStored] = useState<TripDocument[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    listDocuments(trip.id).then(
      ({ documents }) => { if (active) { setStored(documents); setLoadError(''); } },
      (error: unknown) => { if (active) setLoadError(errorMessage(error, 'A dokumentumok betöltése nem sikerült.')); },
    );
    return () => { active = false; };
  }, [trip.id, revision]);

  if (loadError) return <div role="alert" className="form-alert">
    {loadError} <button type="button" className="btn btn--ghost" onClick={() => { setLoadError(''); setRevision((value) => value + 1); }}>Újra</button>
  </div>;
  if (!stored) return <p role="status">Dokumentumok betöltése…</p>;

  const stayFiles = new Map(stored.filter((item) => item.stayId).map((item) => [item.stayId, item]));
  const documents = [
    ...stored.filter((item) => !item.stayId),
    ...stays.map((stay) => {
      const attachment = stayFiles.get(stay.id);
      return {
        id: attachment?.id ?? `stay-${stay.id}`, type: 'stay', title: stay.name, ref: stay.bookingRef ?? '',
        date: stay.checkIn, time: '', note: stay.notes ?? '', fileName: attachment?.fileName ?? null,
        booking: true, stayId: stay.id,
      };
    }),
    ...transports.map((item) => ({
      id: `transport-${item.id}`, type: 'transport', title: `${item.fromPlace} → ${item.toPlace}`,
      ref: item.bookingRef ?? '', date: item.departAt.slice(0, 10), time: item.departAt.slice(11, 16),
      note: item.notes ?? '', fileName: null, booking: true, stayId: null,
    })),
  ];
  const refresh = async () => {
    try {
      setStored((await listDocuments(trip.id)).documents);
    } catch (error) {
      setLoadError(errorMessage(error, 'A módosítás mentve, de a dokumentumok nem tölthetők újra.'));
    }
  };

  return <DocumentsView trip={{ title: trip.name }} documents={documents} logisticsHref={`#/trips/${trip.id}/logistics`}
    onSave={async (input: Parameters<typeof saveDocument>[1], id?: string) => { await saveDocument(trip.id, input, id); await refresh(); }}
    onDelete={async (id: string) => { await deleteDocument(trip.id, id); setStored((items) => items?.filter((item) => item.id !== id) ?? null); }}
    onOpenFile={(doc: TripDocument) => downloadDocument(trip.id, doc)} />;
}
