import { adminPasswordConfigured, createAdminSession } from "../../../chatgpt-auth";

function safeReturnTo(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value : "";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/admin";
  return raw.startsWith("/admin/login") ? "/admin" : raw;
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(formData.get("return_to"));

  if (!adminPasswordConfigured()) {
    return Response.redirect(
      new URL(`/admin/login?error=missing&return_to=${encodeURIComponent(returnTo)}`, request.url),
      303,
    );
  }

  if (await createAdminSession(password)) {
    return Response.redirect(new URL(returnTo, request.url), 303);
  }

  return Response.redirect(
    new URL(`/admin/login?error=1&return_to=${encodeURIComponent(returnTo)}`, request.url),
    303,
  );
}
