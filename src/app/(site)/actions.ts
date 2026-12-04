"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEntry } from "@/lib/content";
import { POSTPASS_MAX_AGE, postpassCookie, unlockToken, verifyPassword } from "@/lib/post-password";

/** The "Enter" button on a password-protected post. A wrong password just shows the form again, like WordPress. */
export async function unlockPost(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const password = String(formData.get("post_password") ?? "");
  const post = await getEntry(slug);
  if (!post) redirect("/");
  if (post.passwordHash && password && verifyPassword(password, post.passwordHash)) {
    (await cookies()).set(postpassCookie(post.id), unlockToken(post.id, post.passwordHash), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: POSTPASS_MAX_AGE,
    });
  }
  redirect(`/${post.slug}/`);
}
