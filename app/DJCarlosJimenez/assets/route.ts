import sharp from "sharp";
import { djCarlosSeasonImageMaxMb } from "@/lib/dj-carlos-seasonal";
import { NextRequest, NextResponse } from "next/server";
import {
  DJ_CARLOS_ADMIN_COOKIE_NAME,
  hasDjCarlosAdminSession,
} from "@/lib/dj-carlos-admin-auth";
import { writeDjCarlosImageFile } from "@/lib/dj-carlos-page-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function optimizeSeasonImage(file: File) {
  if (file.size > djCarlosSeasonImageMaxMb * 1024 * 1024) {
    throw new Error(`La imagen de temporada debe pesar hasta ${djCarlosSeasonImageMaxMb} MB.`);
  }
  try {
    const resize = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 })
      .rotate()
      .resize({ width: 840, height: 840, fit: "inside", withoutEnlargement: true });
    const metadata = await resize.metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Formato inválido.");
    const transparent = metadata.hasAlpha;
    const bytes = await (transparent
      ? resize.png({ palette: true, quality: 90, effort: 5 })
      : resize.jpeg({ quality: 84, mozjpeg: true })
    ).toBuffer();
    return new File([new Uint8Array(bytes)], file.name, { type: transparent ? "image/png" : "image/jpeg" });
  } catch {
    throw new Error("No se pudo leer la imagen de temporada. Prueba con otro JPG, PNG o WEBP.");
  }
}

export async function POST(request: NextRequest) {
  if (
    !hasDjCarlosAdminSession(
      request.cookies.getAll(DJ_CARLOS_ADMIN_COOKIE_NAME),
    )
  ) {
    return NextResponse.json(
      { error: "Necesitas entrar al panel antes de subir imagen." },
      { status: 401 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const kind = formData?.get("kind");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Selecciona una imagen JPG, PNG o WEBP." },
      { status: 400 },
    );
  }

  try {
    const folder = kind === "season" ? "seasons" : kind === "identity" ? "identity" : "covers";
    const image = folder === "seasons" ? await optimizeSeasonImage(file) : file;
    const assetUrl = await writeDjCarlosImageFile(image, folder);
    return NextResponse.json({ assetUrl, coverUrl: assetUrl });
  } catch (error) {
    const message =
      error instanceof Error &&
      !error.message.toLowerCase().includes("supabase")
        ? error.message
        : "No se pudo subir la imagen ahora. Intenta otra vez en un momento.";
    return NextResponse.json(
      { error: message },
      { status: 400 },
    );
  }
}
