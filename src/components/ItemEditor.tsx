import { useId, useRef, useState } from "react";
import type { Annotation, InspectionItem, Photo, TemplateItem } from "@/types";
import { TYPE_OPTIONS, SEVERITY_OPTIONS } from "@/lib/labels";
import PillGroup from "./PillGroup";
import Toggle from "./Toggle";
import PhotoMarkup from "./PhotoMarkup";
import AnnotatedPhoto from "./AnnotatedPhoto";
import RequiredMark from "./RequiredMark";
import { CameraIcon, AlertIcon } from "./icons";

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
  /** Only move-out inspections decide charges (move-in sets the baseline;
      routine is upkeep). When false, the Chargeable control is hidden. */
  chargeableAllowed: boolean;
  /** When the item carries a prior issue forward, show the "update if changed"
      affordance and prompt for fresh evidence. */
  carriedOver?: boolean;
  onPatch: (patch: Partial<InspectionItem>) => void;
  onOpenResidentMode: () => void;
  /** Commit the item as an issue and collapse it (only called once valid). */
  onSave: () => void;
  /** Label for the secondary action — "Cancel" (a new/untouched item, leaves
      it Good) or "Looks good after all" (reverts a flagged item to Good). */
  secondaryLabel: string;
  onSecondary: () => void;
}

/**
 * Inline editor shown when an item is set to Issue. Asks the minimum first —
 * Description, then Type/Severity, then Chargeable and a photo — and reveals
 * detail/resident-comment progressively behind quiet links. Required-field
 * messages appear only on a Save attempt (PRD §7.3). Chargeable derives
 * responsibility (resident when on, property when off).
 */
export default function ItemEditor({
  item,
  template,
  residentPresent,
  chargeableAllowed,
  carriedOver = false,
  onPatch,
  onOpenResidentMode,
  onSave,
  secondaryLabel,
  onSecondary,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const descId = useId();
  const [markup, setMarkup] = useState<
    { mode: "new"; dataUrl: string } | { mode: "edit"; photo: Photo } | null
  >(null);
  const [triedSave, setTriedSave] = useState(false);
  const [showDetail, setShowDetail] = useState(item.detail !== "");

  const needsPhoto = item.chargeable && item.photos.length === 0;
  const missingDesc = item.description === "";

  function handleSave() {
    if (missingDesc || needsPhoto) {
      setTriedSave(true);
      return;
    }
    onSave();
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMarkup({ mode: "new", dataUrl: await readFileAsDataUrl(file) });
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
    onPatch({ photos: item.photos.map((p) => (p.id === id ? { ...p, caption, annotations } : p)) });
    setMarkup(null);
  }

  return (
    <div className="space-y-4 bg-slate-50 px-4 pt-4">
      {carriedOver && (
        <p className="rounded-lg bg-amber-100 p-2 text-xs font-medium text-amber-900">
          Carried over from the last inspection — the prior details are pre-filled. Update any field
          that has changed, and add a fresh photo for this inspection.
        </p>
      )}

      {/* 1. Description — the primary question */}
      <div>
        <label htmlFor={descId} className="mb-1.5 block text-sm font-semibold text-slate-900">
          What&apos;s the problem?
          <RequiredMark />
        </label>
        <select
          id={descId}
          value={item.description}
          onChange={(e) => onPatch({ description: e.target.value })}
          aria-required="true"
          aria-invalid={triedSave && missingDesc}
          className={`min-h-11 w-full rounded-lg border bg-white px-3 text-sm ${
            triedSave && missingDesc ? "border-issue" : "border-slate-300"
          }`}
        >
          <option value="">Select a description…</option>
          {template.descriptions.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        {triedSave && missingDesc && (
          <p className="mt-1 text-xs font-medium text-issue">Choose a description to save this item.</p>
        )}
      </div>

      {/* 2. Type */}
      <Field label="Type">
        <PillGroup label="Issue type" options={TYPE_OPTIONS} value={item.issueType} onChange={(issueType) => onPatch({ issueType })} />
      </Field>

      {/* 3. Severity */}
      <Field label="Severity">
        <PillGroup label="Severity" options={SEVERITY_OPTIONS} value={item.severity} onChange={(severity) => onPatch({ severity })} />
      </Field>

      {/* 4. Chargeable — move-out only (the mode that decides charges) */}
      {chargeableAllowed && (
        <Toggle
          checked={item.chargeable}
          onChange={(chargeable) => onPatch({ chargeable, responsibility: chargeable ? "resident" : "property" })}
          label="Chargeable to resident"
          description="Adds a photo requirement"
          stateLabels={{ on: "Yes", off: "No" }}
        />
      )}

      {/* 5. Photo — quiet, low-emphasis (required once chargeable) */}
      <div>
        {item.chargeable && (
          <p className="mb-1.5 text-sm font-medium text-slate-700">
            Photo
            <RequiredMark />
          </p>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-700 hover:bg-white"
        >
          <CameraIcon className="h-4 w-4" />
          Add photo
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="sr-only" aria-hidden="true" tabIndex={-1} />

        {triedSave && needsPhoto && (
          <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm font-medium text-issue">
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
                  className="block w-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
                  aria-label={`Edit photo: ${photo.caption || "no caption"}`}
                >
                  <AnnotatedPhoto
                    src={photo.imageDataUrl}
                    alt={photo.caption || "Inspection photo"}
                    annotations={photo.annotations}
                    className="w-full"
                  />
                </button>
                <p className="truncate text-xs text-slate-500">{photo.caption || "No caption"}</p>
                <button type="button" onClick={() => onPatch({ photos: item.photos.filter((p) => p.id !== photo.id) })} className="text-xs font-semibold text-issue hover:underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 6. Progressive extras — quiet links */}
      {showDetail ? (
        <Field label="Detail">
          <textarea
            aria-label={`Additional detail for ${template.label}`}
            value={item.detail}
            onChange={(e) => onPatch({ detail: e.target.value })}
            rows={2}
            autoFocus
            placeholder="Anything the options don't cover. You can also use your keyboard's dictation."
            className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"
          />
        </Field>
      ) : (
        <AddLink label="Add detail" onClick={() => setShowDetail(true)} />
      )}

      {residentPresent &&
        (item.residentComment ? (
          <div>
            <p className="rounded bg-white p-2 text-sm text-slate-700 italic">“{item.residentComment}”</p>
            <AddLink label="Edit resident comment" onClick={onOpenResidentMode} />
          </div>
        ) : (
          <AddLink label="Add resident comment" onClick={onOpenResidentMode} />
        ))}

      {/* Per-item actions — sticky to the bottom of the sheet even when the
          content scrolls. Grey ghost Cancel dismisses; outlined Save commits. */}
      <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-slate-200 bg-slate-50 px-4 pt-3 pb-4">
        <button
          type="button"
          onClick={onSecondary}
          className="min-h-11 flex-1 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          {secondaryLabel}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="min-h-11 flex-1 rounded-lg border border-brand bg-white font-semibold text-brand hover:bg-brand-50"
        >
          Save item
        </button>
      </div>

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

function AddLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:underline">
      <span aria-hidden="true" className="text-base leading-none">+</span>
      {label}
    </button>
  );
}
