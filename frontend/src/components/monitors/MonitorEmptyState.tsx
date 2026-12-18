import { Plus, Radio } from "lucide-react";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";

interface MonitorEmptyStateProps {
  onCreateClick: () => void;
}

export function MonitorEmptyState({ onCreateClick }: MonitorEmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Radio className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-foreground">
          No monitors yet
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          A monitor checks for a signal from one job. Set its interval, then add the heartbeat URL to your script.
        </p>
        <Button className="mt-5" onClick={onCreateClick}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Monitor</span>
        </Button>
      </CardContent>
    </Card>
  );
}
