import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { placeholder, type PlaceholderSlug } from "../lib/placeholders.ts";

/** A page that is in the menu but not built yet: what it will hold, and the process it follows if it has one. */
export function PlaceholderView({ slug }: { slug: PlaceholderSlug }) {
  const page = placeholder(slug);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 border-b border-border px-5 py-3 @max-[760px]:px-4">
        <SidebarTrigger className="-ml-1.5" />
        <h1 className="font-heading text-lg font-semibold">{page.title}</h1>
        <Badge variant="secondary">Coming soon</Badge>
      </header>
      <div className="mx-auto grid w-full max-w-[44rem] gap-4 px-5 py-6 @max-[760px]:px-4">
        <Card>
          <CardHeader>
            <CardTitle>{page.summary}</CardTitle>
            <CardDescription>This page isn&apos;t built yet. When it is, it will show:</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid list-disc gap-1.5 pl-5">
              {page.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
        {page.steps && (
          <Card>
            <CardHeader>
              <CardTitle>The steps</CardTitle>
              <CardDescription>Each design moves through these, in this order.</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="grid gap-4">
                {page.steps.map((step, i) => (
                  <li key={step.title} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
                    <span className="flex size-7 items-center justify-center rounded-full bg-muted text-sm font-medium">
                      {i + 1}
                    </span>
                    <div className="grid gap-0.5">
                      <span className="font-medium">{step.title}</span>
                      <span className="text-sm text-muted-foreground">{step.detail}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
