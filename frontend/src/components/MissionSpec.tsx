"use client";

import { useEffect, useState } from "react";
import { dashboardPreview, getMissionSpec, updateMissionSpec } from "../lib/api";
import { FileText, Save, Check } from "lucide-react";

export default function MissionSpec() {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (dashboardPreview) return;
    getMissionSpec().then((data) => {
      setContent(data.content || "");
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await updateMissionSpec(content);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex flex-col h-full glass rounded-xl overflow-hidden">
      <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--accent-gold)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest">Mission Spec</span>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || dashboardPreview}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--accent-gold)]/10 hover:bg-[var(--accent-gold)]/20 text-[var(--accent-gold)] rounded-lg text-xs font-bold transition-all disabled:opacity-50"
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {saving ? "Saving..." : saved ? "Saved" : "Save Spec"}
        </button>
      </div>
      <div className="flex-1 p-0">
        <textarea
          value={content}
          readOnly={dashboardPreview}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Mission Spec..."
          className="w-full h-full bg-transparent p-5 text-sm text-[var(--text-secondary)] font-mono focus:outline-none resize-none"
        />
      </div>
    </div>
  );
}
