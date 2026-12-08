"use client";

import { useState } from "react";
import { FileText, Upload } from "lucide-react";
import { uploadStudyMaterial } from "@/lib/api";
import type { StudyMaterial, SubjectCard } from "@/types";

export function NoteUploader({
  studentId,
  activeSubject,
  materials,
  onMaterialsChange,
}: {
  studentId: string;
  activeSubject: SubjectCard | undefined;
  materials: StudyMaterial[];
  onMaterialsChange: () => Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const filtered = materials.filter((m) => m.subject_id === activeSubject?.subject_id);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeSubject) return;
    setUploading(true);
    setUploadMsg(null);
    const form = new FormData();
    form.append("subject_id", activeSubject.subject_id);
    form.append("uploader_id", studentId);
    form.append("uploader_role", "student");
    form.append("title", noteTitle.trim() || file.name);
    form.append("file", file);
    try {
      const res = await uploadStudyMaterial(form);
      setUploadMsg(`Indexed ${res.chunk_count} chunks (${res.role_tag}).`);
      setNoteTitle("");
      await onMaterialsChange();
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="lg:col-span-4 space-y-3 border-r-0 lg:border-r border-stone-200 lg:pr-4">
      <h3 className="text-xs font-semibold text-stone-700">Upload Course Notes</h3>
      <input
        type="text"
        placeholder="Note title (optional)"
        value={noteTitle}
        onChange={(e) => setNoteTitle(e.target.value)}
        className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md"
      />
      <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-stone-300 rounded-lg bg-[#F7F5F0] hover:bg-stone-100 cursor-pointer text-xs font-medium text-stone-700">
        <Upload className="w-3.5 h-3.5 text-sage-700" />
        <span>{uploading ? "Indexing FAISS..." : "Upload TXT / MD / PDF"}</span>
        <input
          type="file"
          accept=".txt,.md,.pdf"
          onChange={handleUpload}
          disabled={uploading}
          className="hidden"
        />
      </label>
      {uploadMsg && <p className="text-xs text-stone-600">{uploadMsg}</p>}

      <div className="space-y-1.5 pt-2">
        <p className="text-xs font-medium text-stone-600">
          Indexed for {activeSubject?.code} ({filtered.length})
        </p>
        {filtered.length === 0 ? (
          <p className="text-xs text-stone-500">
            Starter faculty notes auto-index on your first question or quiz.
          </p>
        ) : (
          filtered.map((m) => (
            <div
              key={m.doc_id}
              className="p-2 rounded border border-stone-200 bg-[#F7F5F0] text-xs flex items-start gap-2"
            >
              <FileText className="w-3.5 h-3.5 text-stone-500 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-stone-800">{m.title}</p>
                <p className="text-[11px] text-stone-500 font-mono">
                  {m.uploader_role === "teacher" ? "Verified Faculty Note" : "Peer Note"} ·{" "}
                  {m.chunk_count} chunks
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
