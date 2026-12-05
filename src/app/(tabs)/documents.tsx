import { View } from 'react-native';
import { router } from 'expo-router';

import { Button, Card, Empty, ErrorCard, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { DOC_TYPES, getDocuments, type DriverDocument } from '@/lib/api';
import { day } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

const DAY = 86_400_000;

function label(docType: string | null) {
  return DOC_TYPES.find((d) => d.value === docType)?.label ?? 'Document';
}

/** The driver's qualification documents: what's on file, what's expiring, and upload a new one. */
export default function Documents() {
  const { data, error, refreshing, refresh, reload } = useData(getDocuments);
  if (!data && !error) return <Loading />;
  const docs = data?.documents ?? [];

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T variant="title">Documents</T>
      <Button label="Upload a document" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => router.push('/upload')} />
      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data && docs.length === 0 ? (
        <Empty title="Nothing on file yet" body="Upload your CDL and medical card so dispatch can clear you to drive." icon={{ ios: 'doc.text', android: 'description' }} />
      ) : null}
      <View style={{ gap: space.sm }}>
        {docs.map((d) => (
          <DocRow key={d.id} doc={d} />
        ))}
      </View>
    </Screen>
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
