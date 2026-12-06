"use client";

// TEST UI — compress in the browser, upload to avatars/{userId}/, then record the path.
import { useState } from "react";
import { compressAndUpload } from "@/lib/images/compress";
import { uploadAvatarPath } from "@/actions/account";

export function AvatarUpload({ userId }: { userId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <label>
      Avatar{" "}
      <input
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setMsg("Uploading…");
          try {
            const up = await compressAndUpload(file, "avatar", userId);
            const res = await uploadAvatarPath(up.path);
            setMsg(res.ok ? "Avatar updated." : res.message);
          } catch (err) {
            setMsg(err instanceof Error ? err.message : "Upload failed.");
          }
        }} className="cursor-pointer"
      />
      {msg && <small> {msg}</small>}
    </label>
  );
}
