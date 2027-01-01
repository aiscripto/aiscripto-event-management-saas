import { VisualFormBuilderView } from '@/components/VisualFormBuilderView';

export default async function FormBuilderPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <VisualFormBuilderView formId={formId} />;
}
