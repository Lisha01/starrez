import { useRef, useState } from "react";
import type { Annotation, InspectionItem, Photo, TemplateItem } from "@/types";
import { TYPE_OPTIONS, SEVERITY_OPTIONS } from "@/lib/labels";
import Segmented from "./Segmented";
import Toggle from "./Toggle";
import PhotoMarkup from "./PhotoMarkup";
import { CameraIcon, AlertIcon, CheckIcon } from "./icons";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface Props {
  item: InspectionItem;
  template: TemplateItem;
  residentPresent: boolean;
  onPatch: (patch: Partial<InspectionItem>) => void;
  onOpenResidentMode: () => void;
  /** Collapse the editor to the summary chip. */
  onDone: () => void;
}

/**
 * Editor shown when an item's status is "Issue". Holds the fixed fields, the
 * item's canned descriptions, and photo capture + markup. Chargeable requires
 * a photo before the item is valid (PRD §5.4).
 */
export default function ItemEditor({
  item,
  template,
  residentPresent,
  onPatch,
  onOpenResidentMode,
  onDone,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  // The photo currently being annotated; a string id, or "new:<dataUrl>".
  const [markup, setMarkup] = useState<
    { mode: "new"; dataUrl: string } | { mode: "edit"; photo: Photo } | null
  >(null);

  const needsPhoto = item.chargeable && item.photos.length === 0;

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setMarkup({ mode: "new", dataUrl });
  }

  function saveNewPhoto(dataUrl: string, caption: string, annotations: Annotation[]) {
    const photo: Photo = {
      id: crypto.randomUUID(),
      imageDataUrl: dataUrl,
      caption,
      annotations,
      timestamp: new Date().toISOString(),
    };
    onPatch({ photos: [...item.photos, photo] });
    setMarkup(null);
  }

  function saveEditedPhoto(id: string, caption: string, annotations: Annotation[]) {
    onPatch({
      photos: item.photos.map((p) => (p.id === id ? { ...p, caption, annotations } : p)),
    });
    setMarkup(null);
  }

  function removePhoto(id: string) {
    onPatch({ photos: item.photos.filter((p) => p.id !== id) });
  }

  return (
    <div className="space-y-4 border-t border-slate-200 bg-slate-50 p-4">
      <Field label="Issue type">
        <Segmented
          label="Issue type"
          options={TYPE_OPTIONS}
          value={item.issueType}
          onChange={(issueType) => onPatch({ issueType })}
        />
      </Field>

      <Field label="Severity">
        <Segmented
          label="Severity"
          options={SEVERITY_OPTIONS}
          value={item.severity}
          onChange={(severity) => onPatch({ severity })}
        />
      </Field>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <Toggle
          checked={item.chargeable}
          onChange={(chargeable) => onPatch({ chargeable })}
          label="Chargeable to resident?"
          description="A photo is required when chargeable."
        />
      </div>

      <Field label="Description *">
        <select
          aria-label={`Description for ${template.label}`}
          value={item.description}
          onChange={(e) => onPatch({ description: e.target.value })}
          className={`min-h-11 w-full rounded-lg border bg-white px-3 text-sm ${
            item.description ? "border-slate-300" : "border-issue"
          }`}
        >
          <option value="">Select a description…</option>
          {template.descriptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {!item.description && (
          <p className="mt-1 text-xs font-medium text-issue">
            Choose a description to complete this item.
          </p>
        )}
      </Field>

      <Field label="Additional detail (optional)">
        <textarea
          aria-label={`Additional detail for ${template.label}`}
          value={item.detail}
          onChange={(e) => onPatch({ detail: e.target.value })}
          rows={2}
          placeholder="Anything the options don't cover. You can also use your keyboard's dictation."
          className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"
        />
      </Field>

      {/* photos */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Photos</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white"
          >
            <CameraIcon className="h-4 w-4" />
            Add photo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFile}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>

        {needsPhoto && (
          <p
            role="alert"
            className="mt-2 flex items-center gap-1.5 text-sm font-medium text-issue"
          >
            <AlertIcon className="h-4 w-4" />
            A photo is required for a chargeable item.
          </p>
        )}

        {item.photos.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {item.photos.map((photo) => (
              <li key={photo.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => setMarkup({ mode: "edit", photo })}
                  className="block w-full overflow-hidden rounded-lg border border-slate-300"
                  aria-label={`Edit photo: ${photo.caption || "no caption"}`}
                >
                  <img
                    src={photo.imageDataUrl}
                    alt={photo.caption || "Inspection photo"}
                    className="aspect-square w-full object-cover"
                  />
                </button>
                <p className="truncate text-xs text-slate-500">
                  {photo.caption || "No caption"}
                </p>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.id)}
                  className="text-xs font-semibold text-issue hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* resident comment entry point (only when resident present) */}
      {residentPresent && (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-sm font-medium text-slate-700">Resident comment</p>
          {item.residentComment ? (
            <p className="mt-1 rounded bg-slate-50 p-2 text-sm text-slate-700 italic">
              “{item.residentComment}”
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-500">No comment yet.</p>
          )}
          <button
            type="button"
            onClick={onOpenResidentMode}
            className="mt-2 min-h-11 w-full rounded-lg border border-brand font-semibold text-brand"
          >
            {item.residentComment ? "Edit in Resident mode" : "Add resident comment"}
          </button>
        </div>
      )}

      {/* collapse to summary chip; blocked while a chargeable item has no photo */}
      <button
        type="button"
        onClick={onDone}
        disabled={needsPhoto}
        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-brand font-semibold text-white disabled:opacity-40"
      >
        <CheckIcon className="h-4 w-4" />
        {needsPhoto ? "Add a photo to finish" : "Done"}
      </button>

      {markup && (
        <PhotoMarkup
          open
          imageDataUrl={markup.mode === "new" ? markup.dataUrl : markup.photo.imageDataUrl}
          initialCaption={markup.mode === "edit" ? markup.photo.caption : ""}
          initialAnnotations={markup.mode === "edit" ? markup.photo.annotations : []}
          onClose={() => setMarkup(null)}
          onSave={(caption, annotations) =>
            markup.mode === "new"
              ? saveNewPhoto(markup.dataUrl, caption, annotations)
              : saveEditedPhoto(markup.photo.id, caption, annotations)
          }
        />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>
      {children}
    </div>
  );
}
