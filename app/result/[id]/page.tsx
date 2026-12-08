import Review from "@/components/Review";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Review attemptId={id} />;
}
