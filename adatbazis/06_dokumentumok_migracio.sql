CREATE TABLE IF NOT EXISTS trip_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  stay_id uuid UNIQUE REFERENCES stays(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('transport','stay','ticket','insurance','other')),
  title text NOT NULL,
  booking_ref text NOT NULL DEFAULT '',
  document_date date,
  document_time time,
  note text NOT NULL DEFAULT '',
  file_name text,
  file_type text,
  file_data bytea,
  CHECK ((file_name IS NULL AND file_type IS NULL AND file_data IS NULL)
      OR (file_name IS NOT NULL AND file_type IS NOT NULL AND file_data IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS trip_documents_trip_idx ON trip_documents(trip_id);
