import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isAdmin } from "@/lib/admin/auth";

/**
 * Lets the browser upload a file straight to the media store (so big videos aren't limited by
 * the 4.5 MB a request can carry). This only hands out a one-time permission, and only to the
 * signed-in owner, for a path under wp-content/uploads/<year>/<month>/. After the upload the
 * browser calls registerUpload (src/app/admin/(studio)/actions.ts), which makes the smaller
 * copies and adds the file to the library.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!(await isAdmin())) throw new Error("Please sign in again.");
        if (!/^wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+$/.test(pathname)) throw new Error("That file name isn't allowed.");
        return { addRandomSuffix: true, allowOverwrite: false, maximumSizeInBytes: 500 * 1024 * 1024, cacheControlMaxAge: 31536000 };
      },
    });
    return Response.json(json);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
