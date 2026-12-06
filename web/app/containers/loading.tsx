import { PageSkeleton } from "../page-skeleton";

// The Containers page opens with the board, not headline figures.
export default function Loading() {
  return <PageSkeleton figures={false} />;
}
