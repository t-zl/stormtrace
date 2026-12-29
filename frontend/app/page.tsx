"use client";

// Resident Report page (/). Residents describe storm damage, optionally add their
// location and a photo/video, and submit it to the RUPS Logic App (create report).
import { FormEvent, useEffect, useRef, useState } from "react";
import { COUNCIL_AREAS, CATEGORIES, type Category, type CouncilArea, type MediaType } from "@/lib/constants";
import { createReport } from "@/lib/api";
import { resizeImage } from "@/lib/image";
import { getAnonymousUserId } from "@/lib/user";

// Videos are sent unchanged, so keep them under 50 MB to limit upload size.
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export default function ReportPage() {
  // Form fields
  const [category, setCategory] = useState<Category | "">("");
  const [area, setArea] = useState<CouncilArea | "">("");
  const [description, setDescription] = useState("");
  const [userName, setUserName] = useState("");
  // The chosen file and its preview URL are kept together, so they are always in step.
  const [selected, setSelected] = useState<{ file: File; previewUrl: string } | null>(null);
  const file = selected?.file ?? null;
  const previewUrl = selected?.previewUrl ?? null;
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  // Extra UI state
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);

  // Free the preview URL of the previous file when the selection changes or the page closes.
  // Without revoking, the browser keeps the old file in memory.
  useEffect(() => {
    const current = selected;
    return () => {
      if (current) URL.revokeObjectURL(current.previewUrl);
    };
  }, [selected]);

  // Works out image or video from the file type. Returns null for other file types.
  function mediaTypeOf(selected: File): MediaType | null {
    if (selected.type.startsWith("image/")) return "image";
    if (selected.type.startsWith("video/")) return "video";
    return null;
  }

  // Returns an error message, or null if the file is acceptable.
  function fileProblem(selected: File): string | null {
    const type = mediaTypeOf(selected);
    if (!type) return "Please choose a photo or a video file.";
    if (type === "video" && selected.size > MAX_VIDEO_BYTES) {
      return "This video is over 50 MB. Please choose a shorter or smaller video.";
    }
    return null;
  }

  function handleFileChange(chosen: File | undefined) {
    setErrorMessage(null);
    if (!chosen) {
      setSelected(null);
      return;
    }
    const problem = fileProblem(chosen);
    if (problem) {
      setErrorMessage(problem);
      setSelected(null);
      return;
    }
    setSelected({ file: chosen, previewUrl: URL.createObjectURL(chosen) });
  }

  // navigator.geolocation asks the user's permission and returns coordinates.
  // It only works on https or localhost, which is fine for the Azure static site.
  function handleUseMyLocation() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("Your browser does not support location. You can still submit without it.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude);
        setLng(position.coords.longitude);
        setLocationMessage(
          `Location set: ${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`
        );
        setLocating(false);
      },
      () => {
        setLocationMessage("Could not get your location. Check the permission in your browser, or submit without it.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Put every field back to its starting value after a successful upload.
  function resetForm() {
    formRef.current?.reset();
    setCategory("");
    setArea("");
    setDescription("");
    setUserName("");
    setSelected(null);
    setLat(null);
    setLng(null);
    setLocationMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessId(null);

    // Validation: category, council area and a file are required.
    if (!category) return setErrorMessage("Please choose a category.");
    if (!area) return setErrorMessage("Please choose your council area.");
    if (!file) return setErrorMessage("Please choose a photo or video.");
    const problem = fileProblem(file);
    if (problem) return setErrorMessage(problem);

    const mediaType = mediaTypeOf(file);
    if (!mediaType) return setErrorMessage("Please choose a photo or a video file.");

    setUploading(true);
    try {
      // Photos are resized in the browser first. Videos pass through unchanged.
      const toSend = mediaType === "image" ? await resizeImage(file) : file;

      const created = await createReport({
        file: toSend,
        fileName: toSend.name,
        mediaType,
        pk: area,
        userID: getAnonymousUserId(),
        userName: userName.trim(),
        category,
        description: description.trim(),
        lat,
        lng,
      });

      setSuccessId(created.id);
      resetForm();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="container">
      <h1 className="page-title">Report storm damage</h1>

      <div className="two-column">
        <section className="panel">
          <form ref={formRef} className="form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="category">Category</label>
              <select id="category" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                <option value="">Choose a category</option>
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="description">Describe the damage</label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="For example: large tree blocking the road near the school"
              />
            </div>

            <div className="form-field">
              <label htmlFor="area">Council area</label>
              <select id="area" value={area} onChange={(e) => setArea(e.target.value as CouncilArea)}>
                <option value="">Choose your council area</option>
                {COUNCIL_AREAS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <span className="label">Location (optional)</span>
              <div>
                <button type="button" className="button button-secondary" onClick={handleUseMyLocation} disabled={locating}>
                  {locating ? "Finding location…" : "Use my location"}
                </button>
              </div>
              {locationMessage && <p className="hint">{locationMessage}</p>}
            </div>

            <div className="form-field">
              <label htmlFor="userName">Your name (optional)</label>
              <input id="userName" type="text" value={userName} onChange={(e) => setUserName(e.target.value)} />
            </div>

            <div className="form-field">
              <label htmlFor="media">Upload photo or video</label>
              <input
                id="media"
                type="file"
                accept="image/*,video/*"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <p className="hint">Photos are resized automatically. Videos must be 50 MB or smaller.</p>
            </div>

            {errorMessage && (
              <p className="message message-error" role="alert">
                {errorMessage}
              </p>
            )}
            {successId && (
              <p className="message message-success" role="status">
                Thank you. Your report was submitted. Reference: <strong>{successId}</strong>
              </p>
            )}

            <button type="submit" className="button" disabled={uploading}>
              {uploading ? "Uploading…" : "Submit report"}
            </button>
          </form>
        </section>

        <section className="panel" aria-label="Preview">
          <h2>Preview</h2>
          {!previewUrl && <p className="muted">Your photo or video will appear here.</p>}
          {previewUrl && file && mediaTypeOf(file) === "image" && (
            // eslint-disable-next-line @next/next/no-img-element -- blob URL preview; next/image is not needed
            <img className="preview" src={previewUrl} alt="Selected damage photo" />
          )}
          {previewUrl && file && mediaTypeOf(file) === "video" && (
            <video className="preview" src={previewUrl} controls />
          )}
        </section>
      </div>
    </main>
  );
}
