"use client";

import { memo, useMemo, useState } from "react";
import type { GroupedPaper } from "@/app/koleksi/page";
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  CalendarIcon,
  CheckIcon,
  CircleNotchIcon,
  DotsThreeVerticalIcon,
  FileTextIcon,
  FolderOpenIcon,
  PencilSimpleIcon,
  TrashIcon,
  UserIcon,
  XIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useCollections } from "@/hooks/use-collections";
import { useSavedPapers } from "@/hooks/use-saved-papers";
import { MoveToCollectionDialog } from "./move-to-collection-dialog";

interface SavedPaperCardProps {
  groupedPaper: GroupedPaper;
}

function SavedPaperCardBase({ groupedPaper }: SavedPaperCardProps) {
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteValue, setNoteValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);

  const { updateNote, unsavePaper, isUpdating, isUnsaving } = useSavedPapers(
    {},
  );
  const { collections } = useCollections();

  // O(1) lookup using Map instead of O(n) find on every render
  const collectionMap = useMemo(
    () => new Map(collections.map((c) => [c.id, c])),
    [collections],
  );

  // Get all collection names for this paper
  const collectionNames = useMemo(() => {
    return groupedPaper.savedPapers
      .map((sp) => {
        if (sp.collectionId === null) return "Uncategorized";
        return collectionMap.get(sp.collectionId)?.name ?? "Unknown";
      })
      .filter((name, index, self) => self.indexOf(name) === index); // Remove duplicates
  }, [groupedPaper.savedPapers, collectionMap]);

  // Get first note (if any)
  const firstNote = groupedPaper.savedPapers[0]?.note ?? "";

  const handleSaveNote = async () => {
    setIsSaving(true);
    try {
      // Update note for all saved paper entries
      await Promise.all(
        groupedPaper.savedPapers.map((sp) =>
          updateNote({ id: sp.id, note: noteValue || null }),
        ),
      );
      setIsEditingNote(false);
    } catch (error) {
      console.error("Failed to save note:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setNoteValue(firstNote ?? "");
    setIsEditingNote(false);
  };

  const handleUnsave = async () => {
    if (confirm("Remove this paper from all collections?")) {
      try {
        // Unsaved from all collections
        await Promise.all(
          groupedPaper.savedPapers.map((sp) => unsavePaper({ id: sp.id })),
        );
      } catch (error) {
        console.error("Failed to unsave paper:", error);
      }
    }
  };

  const isProcessing = isUpdating || isUnsaving || isSaving;

  return (
    <>
      <Card className="group relative">
        {/* Dropdown menu */}
        <div className="absolute top-3 right-3 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
                disabled={isProcessing}
              >
                <DotsThreeVerticalIcon className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setIsEditingNote(true)}>
                <PencilSimpleIcon className="h-4 w-4 mr-2" />
                Edit note
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsMoveDialogOpen(true)}>
                <ArrowsClockwiseIcon className="h-4 w-4 mr-2" />
                Move to collection
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleUnsave}
                className="text-destructive focus:text-destructive"
              >
                <TrashIcon className="h-4 w-4 mr-2" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <CardHeader className="pb-2">
          <div className="flex items-start gap-2 pr-8">
            <CardTitle className="text-base line-clamp-2 flex-1">
              {groupedPaper.title}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Show all collections as badges */}
            {collectionNames.map((name) => (
              <Badge key={name} variant="secondary" className="text-xs">
                <FolderOpenIcon className="h-3 w-3 mr-1" />
                {name}
              </Badge>
            ))}
            {groupedPaper.catalogType && (
              <Badge variant="outline" className="text-xs">
                {groupedPaper.catalogType}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pb-3">
          {/* Author and Year */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {groupedPaper.author && (
              <div className="flex items-center gap-1">
                <UserIcon className="h-3.5 w-3.5" />
                <span className="truncate max-w-[150px]">
                  {groupedPaper.author}
                </span>
              </div>
            )}
            {groupedPaper.publicationYear && (
              <div className="flex items-center gap-1">
                <CalendarIcon className="h-3.5 w-3.5" />
                <span>{groupedPaper.publicationYear}</span>
              </div>
            )}
          </div>

          {/* Abstract */}
          {groupedPaper.abstract && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {groupedPaper.abstract}
            </p>
          )}

          {/* Note section */}
          <div className="pt-2 border-t">
            {isEditingNote ? (
              <div className="space-y-2">
                <Textarea
                  placeholder="Add a personal note..."
                  value={noteValue}
                  onChange={(e) => setNoteValue(e.target.value)}
                  rows={3}
                  className="resize-none"
                  disabled={isSaving}
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                  >
                    <XIcon className="h-4 w-4 mr-1" />
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveNote}
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <CircleNotchIcon className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <CheckIcon className="h-4 w-4 mr-1" />
                    )}
                    Save
                  </Button>
                </div>
              </div>
            ) : firstNote ? (
              <button
                type="button"
                className="w-full text-sm text-muted-foreground bg-muted/50 rounded-md p-2 cursor-pointer hover:bg-muted/70 transition-colors text-left"
                onClick={() => setIsEditingNote(true)}
              >
                <div className="flex items-start gap-1.5">
                  <FileTextIcon className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <p className="line-clamp-3">{firstNote}</p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
                onClick={() => setIsEditingNote(true)}
              >
                <PencilSimpleIcon className="h-3.5 w-3.5" />
                Add note
              </button>
            )}
          </div>
        </CardContent>

        <CardFooter className="pt-0">
          {groupedPaper.accessLink ? (
            <Button asChild size="sm" className="w-full">
              <a
                href={groupedPaper.accessLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ArrowSquareOutIcon className="h-4 w-4 mr-2" />
                Access Paper
              </a>
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="w-full" disabled>
              Not available
            </Button>
          )}
        </CardFooter>
      </Card>

      {/* Move to Collection Dialog */}
      <MoveToCollectionDialog
        open={isMoveDialogOpen}
        onOpenChange={setIsMoveDialogOpen}
        groupedPaper={groupedPaper}
      />
    </>
  );
}

// Memoize to prevent re-renders when parent updates but paper prop hasn't changed
export const SavedPaperCard = memo(SavedPaperCardBase);
