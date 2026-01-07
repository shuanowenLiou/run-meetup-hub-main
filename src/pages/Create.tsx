import { useEffect } from "react";
import { CreateEventDialog } from "@/components/CreateEventDialog";
import Index from "./Index";

export default function CreatePage() {
  // Render the main Index page behind, and open a CreateEventDialog on mount
  useEffect(() => {
    // no-op: previously used to notify native hosts, now removed
  }, []);

  return (
    <>
      <Index />
      {/* Render a dialog opened by prop; children can be null because DialogTrigger isn't needed when controlled */}
      <CreateEventDialog initialOpen={true} redirectTo="/">
        <></>
      </CreateEventDialog>
    </>
  );
}
