import { createClient } from "@supabase/supabase-js";

export async function DELETE(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publicKey || !secretKey) {
    console.error("Account deletion is missing Supabase server configuration.");
    return Response.json({ error: "Account deletion is not configured." }, { status: 500 });
  }

  try {
    const authClient = createClient(url, publicKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error: authError } = await authClient.auth.getUser(token);
    if (authError || !data.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const adminClient = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(data.user.id);
    if (deleteError) {
      console.error("Supabase account deletion failed:", deleteError.message);
      return Response.json({ error: "Account deletion failed." }, { status: 500 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Account deletion request failed:", error);
    return Response.json({ error: "Account deletion failed." }, { status: 500 });
  }
}
