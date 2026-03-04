"use client";

import Link from "next/link";
import { KeyboardEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface SiteNameInlineEditorProps {
  siteId: string;
  name: string;
}

export function SiteNameInlineEditor({ siteId, name }: SiteNameInlineEditorProps) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftName(name);
    }
  }, [name, isEditing]);

  async function saveName() {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setError("Site name is required");
      return;
    }

    if (trimmed === name) {
      setIsEditing(false);
      setError(null);
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          name: trimmed
        })
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to update site name");
      }

      setIsEditing(false);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to update site name");
    } finally {
      setSaving(false);
    }
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveName();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraftName(name);
      setError(null);
      setIsEditing(false);
    }
  }

  if (!isEditing) {
    return (
      <div className="site-name-inline">
        <Link className="site-name-inline-link" href={`/sites/${siteId}`}>
          {name}
        </Link>
        <span className="site-name-inline-actions">
          <button
            type="button"
            className="inline-text-button"
            onClick={() => {
              setDraftName(name);
              setError(null);
              setIsEditing(true);
            }}
          >
            Edit
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="site-name-editor">
      <input
        type="text"
        value={draftName}
        onChange={(event) => setDraftName(event.currentTarget.value)}
        onKeyDown={onInputKeyDown}
        autoFocus
      />
      <div className="site-name-editor-actions">
        <button type="button" onClick={() => void saveName()} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setDraftName(name);
            setError(null);
            setIsEditing(false);
          }}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
      {error ? <span className="muted site-name-editor-error">{error}</span> : null}
    </div>
  );
}
