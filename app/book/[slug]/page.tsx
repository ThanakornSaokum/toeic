import { BOOKS } from "@/lib/books";
import BookView from "@/components/BookView";

export function generateStaticParams() {
  return BOOKS.map((b) => ({ slug: b.slug }));
}

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BookView slug={slug} />;
}
