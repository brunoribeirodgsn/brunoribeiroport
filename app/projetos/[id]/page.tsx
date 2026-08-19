import { notFound } from "next/navigation";
import { ProjectDetailPage } from "../../../components/ProjectDetailPage";
import { getPortfolioContent } from "../../../lib/content";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const content = await getPortfolioContent();
  const project = content.projects.find((item) => item.id === decodeURIComponent(id));
  if (!project) notFound();
  return <ProjectDetailPage content={content} project={project} />;
}
