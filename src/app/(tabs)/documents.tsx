import { View } from 'react-native';
import { router } from 'expo-router';

import { Button, Card, Empty, ErrorCard, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { DOC_TYPES, getDocuments, getTripDocuments, type DriverDocument, type TripDocument } from '@/lib/api';
import { day } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

const DAY = 86_400_000;

function label(docType: string | null) {
  return DOC_TYPES.find((d) => d.value === docType)?.label ?? 'Document';
}

/** Driver compliance documents + trip BOL / POD paperwork. */
export default function Documents() {
  const { data, error, refreshing, refresh, reload } = useData(getDocuments);
  const tripDocsRes = useData(getTripDocuments);
  if (!data && !error) return <Loading />;

  const docs = data?.documents ?? [];
  const tripDocs = tripDocsRes.data?.documents ?? [];

  return (
    <Screen
      onRefresh={() => {
        void refresh();
        void tripDocsRes.refresh();
      }}
      refreshing={refreshing || tripDocsRes.refreshing}
    >
      <T variant="title">Documents</T>

      <Row style={{ gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Scan BOL / POD"
            icon={{ ios: 'doc.viewfinder', android: 'document_scanner' }}
            onPress={() => router.push({ pathname: '/upload', params: { mode: 'trip' } })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            label="Compliance"
            icon={{ ios: 'camera.fill', android: 'photo_camera' }}
            onPress={() => router.push({ pathname: '/upload', params: { mode: 'compliance' } })}
          />
        </View>
      </Row>

      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}

      {tripDocs.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <T variant="small" tone="soft">TRIP PAPERWORK (BOL / POD)</T>
          {tripDocs.map((td) => (
            <TripDocRow key={td.id} doc={td} />
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <T variant="small" tone="soft">DRIVER COMPLIANCE</T>
        {data && docs.length === 0 ? (
          <Empty
            title="Nothing on file yet"
            body="Upload your CDL and medical card so dispatch can clear you to drive."
            icon={{ ios: 'doc.text', android: 'description' }}
          />
        ) : (
          docs.map((d) => <DocRow key={d.id} doc={d} />)
        )}
      </View>
    </Screen>
  );
}

function TripDocRow({ doc }: { doc: TripDocument }) {
  const c = usePalette();
  const statusPill =
    doc.status === 'verified' ? <Pill label="Verified" tone="success" /> : doc.status === 'rejected' ? <Pill label="Rejected" tone="danger" /> : <Pill label="In review" />;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1 }}>
          <Icon ios="doc.viewfinder" android="document_scanner" color={c.accent} />
          <View style={{ flex: 1 }}>
            <T variant="label" numberOfLines={1}>
              {doc.category.toUpperCase()}{doc.tripNumber ? ` · ${doc.tripNumber}` : ''}
            </T>
            <T variant="small" tone="soft" numberOfLines={1}>{doc.name}</T>
          </View>
        </Row>
        {statusPill}
      </Row>
      <T variant="small" tone="soft">Uploaded {day(doc.uploadedAt)}</T>
      {doc.status === 'rejected' && doc.reviewNotes ? <T variant="small" tone="danger">{doc.reviewNotes}</T> : null}
    </Card>
  );
}

function DocRow({ doc }: { doc: DriverDocument }) {
  const c = usePalette();
  const exp = doc.expiresAt ? new Date(doc.expiresAt).getTime() : null;
  const expired = exp != null && exp < Date.now();
  const soon = exp != null && !expired && exp < Date.now() + 30 * DAY;
  const statusPill =
    doc.status === 'verified' ? <Pill label="Verified" tone="success" /> : doc.status === 'rejected' ? <Pill label="Rejected" tone="danger" /> : <Pill label="In review" />;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1 }}>
          <Icon ios="doc.text.fill" android="description" color={c.textMuted} />
          <View style={{ flex: 1 }}>
            <T variant="label" numberOfLines={1}>{label(doc.docType)}</T>
            <T variant="small" tone="soft" numberOfLines={1}>{doc.name}</T>
          </View>
        </Row>
        {statusPill}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" tone="soft">Uploaded {day(doc.uploadedAt)}</T>
        {exp != null ? (
          <T variant="small" tone={expired ? 'danger' : soon ? 'warning' : 'soft'}>
            {expired ? 'Expired' : 'Expires'} {day(doc.expiresAt)}
          </T>
        ) : null}
      </Row>
      {doc.status === 'rejected' && doc.reviewNotes ? <T variant="small" tone="danger">{doc.reviewNotes}</T> : null}
    </Card>
  );
}
