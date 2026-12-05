"use client";

import type { BulkAction, useDialogs } from "@/components/admin/kit";
import type { PostBulk } from "../actions";

/** The bulk actions for posts and pages, shared by both lists. */
export function postBulkActions(
  inTrash: boolean,
  act: (action: PostBulk, password?: string) => void,
  dialogs: ReturnType<typeof useDialogs>,
  count: number,
): BulkAction[] {
  const what = count === 1 ? "it" : `these ${count}`;
  if (inTrash) {
    return [
      { label: "Restore", icon: "restore", run: () => act("restore") },
      {
        label: "Delete forever",
        icon: "trash",
        danger: true,
        run: async () => {
          const ok = await dialogs.confirm({
            title: "Delete forever?",
            body: `This can't be undone: ${what} and ${count === 1 ? "its" : "their"} comments and earlier versions will be gone for good.`,
            confirm: "Delete forever",
            danger: true,
          });
          if (ok) act("destroy");
        },
      },
    ];
  }
  return [
    { label: "Publish", icon: "live", run: () => act("publish") },
    { label: "Draft", icon: "draft", run: () => act("draft") },
    { label: "Hide", icon: "hidden", run: () => act("private") },
    {
      label: "Lock",
      icon: "lock",
      run: async () => {
        const pw = await dialogs.prompt({
          title: "Lock with a password",
          body: "Visitors will need this password to read it.",
          label: "Password",
          confirm: "Lock",
        });
        if (pw) act("lock", pw);
      },
    },
    { label: "Unlock", icon: "unlock", run: () => act("unlock") },
    { label: "Duplicate", icon: "copy", run: () => act("duplicate") },
    { label: "Delete", icon: "trash", danger: true, run: () => act("trash") },
  ];
}
