"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEntry } from "@/lib/content";
import { POSTPASS_MAX_AGE, postpassCookie, unlockToken, verifyPassword } from "@/lib/post-password";
import { addSiteSubscriber, cleanEmail, setSubscribedByToken } from "@/lib/subscribers";

/** done: "pending" asks them to check their inbox; "active" means they're on the list now. */
export type SubscribeState = { done: false | "pending" | "active"; error?: string };

/** The Subscribe button (under each post, and in the pop-up). */
export async function subscribe(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  // A field people can't see: only robots fill it in. Pretend it worked.
  if (String(formData.get("website") ?? "")) return { done: "pending" };
  const email = cleanEmail(String(formData.get("email") ?? ""));
  if (!email) return { done: false, error: "Please enter a valid email address." };
  try {
    return { done: await addSiteSubscriber(email) };
  } catch (e) {
    console.error("subscribe failed", e);
    return { done: false, error: "Sorry, something went wrong. Please try again." };
  }
}

/** The buttons on /confirm/ and /unsubscribe/ (links in the emails): confirm or subscribe again, or unsubscribe. */
export async function setSubscription(formData: FormData) {
  const token = String(formData.get("t") ?? "");
  await setSubscribedByToken(token, formData.get("subscribe") === "1");
  const back = formData.get("page") === "confirm" ? "confirm" : "unsubscribe";
  redirect(`/${back}/?t=${encodeURIComponent(token)}`);
}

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
