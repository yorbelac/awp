"use client";

import { EditorContent, useEditor, type Editor as TiptapEditor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/admin/icons";
import { Button, card, fmtDate, IconButton, inputClass, Segmented, SITE_TZ, Toggle, useDialogs, useRun } from "@/components/admin/kit";
import { MediaPicker } from "@/components/admin/media-picker";
import type { PostFull, RevisionRow } from "@/lib/admin/data";
import { bulkPosts, restoreRevision, savePost } from "../actions";
import { extensions, pictureHtml, toHtml } from "./editor-kit";

type Status = PostFull["status"];

export function Editor({ post, allTerms, revisions }: { post: PostFull; allTerms: string[]; revisions: RevisionRow[] }) {
  const router = useRouter();
  const dialogs = useDialogs();
  const { run } = useRun();
  const [title, setTitle] = useState(post.title);
  const [status, setStatus] = useState<Status>(post.status);
  const [locked, setLocked] = useState(post.locked);
  const [password, setPassword] = useState("");
  const [date, setDate] = useState(post.date);
  const [slug, setSlug] = useState(post.slug);
  const [terms, setTerms] = useState(post.terms);
  const [featured, setFeatured] = useState<{ id: number; path: string } | null>(
    post.featuredMediaId && post.featuredPath ? { id: post.featuredMediaId, path: post.featuredPath } : null,
  );
  const [dirty, setDirty] = useState(false);
  const [saving, startSave] = useTransition();
  const [picker, setPicker] = useState<null | "insert" | "featured">(null);

  const editor = useEditor({
    extensions,
    content: post.contentHtml,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onUpdate: () => setDirty(true),
    editorProps: { attributes: { "aria-label": "Post text" } },
  });

  // Every change marks the post unsaved.
  function change<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      setDirty(true);
    };
  }

  const save = () => {
    if (!editor) return;
    if (locked && !post.locked && !password.trim()) {
      dialogs.toast("Type a password to lock it with.", false);
      return;
    }
    // undefined leaves the password alone; "" removes it.
    const pw = !locked ? (post.locked ? "" : undefined) : password.trim() || undefined;
    startSave(async () => {
      const r = await savePost({
        id: post.id,
        title,
        contentHtml: toHtml(editor.getHTML()),
        status,
        password: pw,
        date,
        slug,
        terms,
        featuredMediaId: featured?.id ?? null,
      });
      dialogs.toast(r.message ?? (r.ok ? "Saved" : "Couldn't save"), r.ok);
      if (r.ok) {
        setDirty(false);
        setPassword("");
        if (r.slug) setSlug(r.slug);
        if (!date && status === "publish") setDate(new Date().toISOString());
      }
    });
  };

  // Ctrl/⌘ + S saves; leaving with unsaved changes asks first.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [dirty]);

  const close = async () => {
    if (
      dirty &&
      !(await dialogs.confirm({ title: "Leave without saving?", body: "Your changes since the last save will be lost.", confirm: "Leave" }))
    )
      return;
    router.push("/admin/posts/", { scroll: false });
  };

  const live = post.status === "publish" && !post.trashed;

  return (
    <div className="s-pop">
      {/* Top bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IconButton icon="x" label="Close" onClick={close} />
        <span className={`text-sm font-extrabold ${dirty ? "text-s-honey" : "text-s-ink-3"}`}>
          {saving
            ? "Saving…"
            : dirty
              ? "Unsaved changes"
              : post.modified
                ? `Saved ${fmtDate(post.modified, { dateStyle: "medium", timeStyle: "short" })}`
                : ""}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <History revisions={revisions} dirty={dirty} />
          {live && (
            <a
              href={`/${post.slug}/`}
              target="_blank"
              rel="noreferrer"
              title="View on your site"
              className="s-press grid h-10 w-10 place-items-center rounded-xl text-s-ink-2 hover:bg-s-rose-soft hover:text-s-ink"
            >
              <Icon name="external" />
            </a>
          )}
          <Button tone="primary" icon="check" onClick={save} disabled={saving || !editor}>
            Save
          </Button>
        </div>
      </div>

      {post.trashed && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-s-honey-soft px-5 py-3 font-bold text-s-honey">
          This post is in the Trash.
          <Button size="sm" icon="restore" onClick={() => run(() => bulkPosts([post.id], "restore"))}>
            Restore
          </Button>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        {/* Writing */}
        <div className={`${card} min-w-0 p-4 sm:p-8`}>
          <textarea
            value={title}
            onChange={(e) => change(setTitle)(e.target.value)}
            placeholder="Title"
            rows={1}
            className="w-full resize-none bg-transparent text-3xl font-black leading-tight outline-none [field-sizing:content] placeholder:text-s-ink-3 sm:text-4xl"
          />
          <Toolbar editor={editor} onImage={() => setPicker("insert")} />
          <div className="s-prose mt-5">
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Settings */}
        <aside className="space-y-4">
          <Box title="Who can see it">
            <Segmented<Status>
              value={status}
              onChange={change(setStatus)}
              options={[
                { value: "publish", label: "Live", icon: "live", tone: "bg-s-mint text-white" },
                { value: "draft", label: "Draft", icon: "draft", tone: "bg-s-honey text-white" },
                { value: "private", label: "Hidden", icon: "hidden", tone: "bg-s-lilac text-white" },
              ]}
            />
            <p className="mt-2 text-sm font-semibold text-s-ink-3">
              {status === "publish"
                ? "Everyone can read it."
                : status === "draft"
                  ? "Not on the site yet."
                  : "Kept, but not shown on the site."}
            </p>
            {post.type === "post" && status === "publish" && !locked && (post.emailStatus === null || post.emailStatus === "failed") && (
              <p className="mt-1 text-sm font-semibold text-s-ink-3">
                {post.emailStatus === "failed"
                  ? "The email to your subscribers didn't go out. Saving tries again."
                  : "Saving it emails it to your subscribers."}
              </p>
            )}
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-extrabold">
                <Icon name={locked ? "lock" : "unlock"} className="h-5 w-5 text-s-rose" /> Password
              </span>
              <Toggle checked={locked} onChange={change(setLocked)} label="Password-protect" />
            </div>
            {locked && (
              <input
                className={`${inputClass} mt-3`}
                type="text"
                autoComplete="off"
                placeholder={post.locked ? "New password (leave empty to keep)" : "Choose a password"}
                value={password}
                onChange={(e) => change(setPassword)(e.target.value)}
              />
            )}
          </Box>

          <Box title="Date">
            <input
              type="date"
              className={inputClass}
              value={date ? localDay(date) : ""}
              onChange={(e) => change(setDate)(e.target.value ? withDay(date, e.target.value) : null)}
            />
          </Box>

          <Box title="Tags">
            <TagInput value={terms} onChange={change(setTerms)} suggestions={allTerms} />
          </Box>

          <Box title="Featured picture">
            {featured ? (
              <div className="relative overflow-hidden rounded-2xl bg-s-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/wp-content/uploads/${featured.path}`} alt="" className="aspect-video w-full object-cover" />
                <div className="absolute right-2 top-2 flex gap-1">
                  <IconButton icon="image" label="Change" className="bg-white/90" onClick={() => setPicker("featured")} />
                  <IconButton icon="x" label="Remove" className="bg-white/90" onClick={() => change(setFeatured)(null)} />
                </div>
              </div>
            ) : (
              <Button icon="image" className="w-full" onClick={() => setPicker("featured")}>
                Choose a picture
              </Button>
            )}
          </Box>

          <Box title="Web address">
            <div className="flex items-center gap-1 font-mono text-sm font-semibold text-s-ink-3">
              /
              <input
                className={`${inputClass} min-w-0 font-mono sm:text-sm`}
                value={slug}
                onChange={(e) => change(setSlug)(e.target.value)}
              />
              /
            </div>
          </Box>

          {!post.trashed && (
            <div className="flex gap-2">
              <Button size="sm" icon="copy" className="flex-1" onClick={() => run(() => bulkPosts([post.id], "duplicate"))}>
                Duplicate
              </Button>
              <Button
                size="sm"
                tone="danger"
                icon="trash"
                className="flex-1"
                onClick={() =>
                  run(
                    () => bulkPosts([post.id], "trash"),
                    (r) => r.ok && router.push("/admin/posts/", { scroll: false }),
                  )
                }
              >
                Delete
              </Button>
            </div>
          )}
        </aside>
      </div>

      {picker && (
        <MediaPicker
          title={picker === "insert" ? "Add a picture" : "Featured picture"}
          onClose={() => setPicker(null)}
          onPick={(m) => {
            if (!m.path) return;
            if (picker === "insert") {
              if (editor) {
                // After the paragraph, list or quote the cursor is in, never inside it (a picture in a list item would sit indented on the site).
                const { selection } = editor.state;
                const at = selection.$from.depth > 0 ? selection.$from.after(1) : selection.to;
                editor
                  .chain()
                  .focus()
                  .insertContentAt(at, pictureHtml(m.path, m.alt, m.width, m.height))
                  .run();
              }
            } else change(setFeatured)({ id: m.id, path: m.path });
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={`${card} p-5`}>
      <h3 className="mb-3 text-sm font-black uppercase tracking-wide text-s-ink-3">{title}</h3>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------- */

function Toolbar({ editor, onImage }: { editor: TiptapEditor | null; onImage: () => void }) {
  const { prompt } = useDialogs();
  if (!editor) return <div className="mt-4 h-12" />;
  // The editor re-renders this on every change (shouldRerenderOnTransaction), so this stays current.
  const st = {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    h2: editor.isActive("heading", { level: 2 }),
    h3: editor.isActive("heading", { level: 3 }),
    quote: editor.isActive("blockquote"),
    bullet: editor.isActive("bulletList"),
    numbered: editor.isActive("orderedList"),
    link: editor.isActive("link"),
    undo: editor.can().undo(),
    redo: editor.can().redo(),
  };
  const c = () => editor.chain().focus();
  const link = async () => {
    const url = await prompt({
      title: "Link",
      label: "Web address",
      placeholder: "https://…",
      initial: editor.getAttributes("link").href ?? "",
      confirm: "Add link",
    });
    if (url === null) return;
    if (!url.trim()) c().unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };
  return (
    <div className="s-scroll sticky top-[4.5rem] z-10 mt-4 flex items-center gap-0.5 overflow-x-auto rounded-2xl bg-s-bg p-1.5 md:top-2 md:flex-wrap">
      <B icon="bold" label="Bold" on={st.bold} run={() => c().toggleBold().run()} />
      <B icon="italic" label="Italic" on={st.italic} run={() => c().toggleItalic().run()} />
      <B icon="underline" label="Underline" on={st.underline} run={() => c().toggleUnderline().run()} />
      <span className="mx-1 h-6 w-0.5 shrink-0 rounded bg-s-line" />
      <Text label="H2" on={st.h2} run={() => c().toggleHeading({ level: 2 }).run()} />
      <Text label="H3" on={st.h3} run={() => c().toggleHeading({ level: 3 }).run()} />
      <B icon="quote" label="Quote" on={st.quote} run={() => c().toggleBlockquote().run()} />
      <B icon="list" label="List" on={st.bullet} run={() => c().toggleBulletList().run()} />
      <B icon="numbered" label="Numbered list" on={st.numbered} run={() => c().toggleOrderedList().run()} />
      <span className="mx-1 h-6 w-0.5 shrink-0 rounded bg-s-line" />
      <B icon="link" label="Link" on={st.link} run={link} />
      <B icon="divider" label="Divider" run={() => c().setHorizontalRule().run()} />
      <B icon="image" label="Picture" run={onImage} />
      <span className="ml-auto flex">
        <B icon="undo" label="Undo" disabled={!st.undo} run={() => c().undo().run()} />
        <B icon="redo" label="Redo" disabled={!st.redo} run={() => c().redo().run()} />
      </span>
    </div>
  );
}

function B({ icon, label, on, run, disabled }: { icon: IconName; label: string; on?: boolean; run: () => void; disabled?: boolean }) {
  return <IconButton icon={icon} label={label} active={on} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run} />;
}

function Text({ label, on, run }: { label: string; on: boolean; run: () => void }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      aria-pressed={on}
      className={`s-press h-10 shrink-0 rounded-xl px-2.5 font-black ${on ? "bg-s-rose text-white" : "text-s-ink-2 hover:bg-s-rose-soft"}`}
    >
      {label}
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------- */

function TagInput({ value, onChange, suggestions }: { value: string[]; onChange: (v: string[]) => void; suggestions: string[] }) {
  const [text, setText] = useState("");
  const add = (t: string) => {
    const name = t.trim().replace(/,$/, "");
    if (name && !value.some((v) => v.toLowerCase() === name.toLowerCase())) onChange([...value, name]);
    setText("");
  };
  const options = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {value.map((t) => (
          <span
            key={t}
            className="flex items-center gap-1 rounded-full bg-s-rose-soft py-1 pl-3 pr-1 text-sm font-extrabold text-s-rose-deep"
          >
            {t}
            <button
              type="button"
              aria-label={`Remove ${t}`}
              onClick={() => onChange(value.filter((v) => v !== t))}
              className="rounded-full p-0.5 hover:bg-white"
            >
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
      </div>
      <input
        className={inputClass}
        list="all-tags"
        placeholder="Add a tag"
        value={text}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
      />
      <datalist id="all-tags">
        {options.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- */

function History({ revisions, dirty }: { revisions: RevisionRow[]; dirty: boolean }) {
  const [open, setOpen] = useState(false);
  const { confirm } = useDialogs();
  const { busy, run } = useRun();
  if (revisions.length === 0) return null;
  const bringBack = async (r: RevisionRow) => {
    const ok = await confirm({
      title: "Bring back this version?",
      body: `The post goes back to how it was on ${fmtDate(r.savedAt, { dateStyle: "medium", timeStyle: "short" })}. What's there now is kept as a version too${dirty ? ", but unsaved changes are lost" : ""}.`,
      confirm: "Bring it back",
    });
    if (ok)
      run(
        () => restoreRevision(r.id),
        (res) => res.ok && window.location.reload(),
      );
  };
  return (
    <div className="relative">
      <IconButton icon="history" label="Earlier versions" active={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="s-pop absolute right-0 top-12 z-20 w-[min(20rem,calc(100vw-2rem))] rounded-3xl bg-s-card p-2 shadow-2xl">
          <p className="px-3 pb-1 pt-2 text-sm font-black uppercase tracking-wide text-s-ink-3">Earlier versions</p>
          <ul className="s-scroll max-h-80 overflow-auto">
            {revisions.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2 hover:bg-s-bg">
                <span>
                  <span className="block font-extrabold">
                    {fmtDate(r.savedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </span>
                  <span className="text-sm font-semibold text-s-ink-3">{r.words.toLocaleString("en-US")} words</span>
                </span>
                <Button size="sm" disabled={busy} onClick={() => bringBack(r)}>
                  Bring back
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------
 * Dates: the date box shows the day in the site's timezone; changing it keeps the time of day.
 * -------------------------------------------------------------------------------------------- */

function wall(d: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: SITE_TZ,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { y: +parts.year, mo: +parts.month, d: +parts.day, h: +parts.hour, mi: +parts.minute, s: +parts.second };
}

function localDay(iso: string) {
  const w = wall(new Date(iso));
  return `${w.y}-${String(w.mo).padStart(2, "0")}-${String(w.d).padStart(2, "0")}`;
}

function withDay(iso: string | null, day: string) {
  const [y, mo, d] = day.split("-").map(Number);
  const t = iso ? wall(new Date(iso)) : { h: 12, mi: 0, s: 0 };
  // The UTC moment whose wall-clock time in the site's timezone is the one wanted.
  const guess = Date.UTC(y, mo - 1, d, t.h, t.mi, t.s);
  const w = wall(new Date(guess));
  const offset = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - guess;
  return new Date(guess - offset).toISOString();
}
