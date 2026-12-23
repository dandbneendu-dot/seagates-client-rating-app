
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(
  body: Record<string, unknown>,
  status = 200
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing Supabase server environment variables.");

      return response(
        { error: "Server configuration error." },
        500
      );
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return response(
        { error: "You must be logged in." },
        401
      );
    }

    const token = authorization.replace("Bearer ", "");

    // Create privileged server-side Supabase client.
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Verify the logged-in user.
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return response(
        { error: "Your session is invalid. Please sign in again." },
        401
      );
    }

    const body = await req.json();

    const fullName =
      typeof body.fullName === "string"
        ? body.fullName.trim()
        : "";

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";

    const department =
      typeof body.department === "string"
        ? body.department.trim()
        : "";

    const jobRole =
      typeof body.jobRole === "string"
        ? body.jobRole.trim()
        : "";

    // Validate submitted details.
    if (fullName.length < 2 || fullName.length > 100) {
      return response(
        { error: "first & last name must be between 2 and 100 characters." },
        400
      );
    }

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return response(
        {
          error:
            "Username must be 3-20 characters and contain only letters, numbers or underscores.",
        },
        400
      );
    }

    if (!department || department.length > 100) {
      return response(
        { error: "Please enter a valid department." },
        400
      );
    }

    if (!jobRole || jobRole.length > 100) {
      return response(
        { error: "Please enter a valid job role." },
        400
      );
    }

    // Get the caller's own employee profile.
    const {
      data: currentProfile,
      error: profileError,
    } = await supabaseAdmin
      .from("profiles")
      .select("id, username, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !currentProfile) {
      console.error(
        "Profile lookup failed:",
        profileError?.message
      );

      return response(
        { error: "Your employee profile could not be found." },
        404
      );
    }

    // Only employees can use this self-service function.
    if (currentProfile.role !== "employee") {
      return response(
        { error: "This profile editing function is for employees only." },
        403
      );
    }

    const oldUsername =
      (currentProfile.username || "").toLowerCase();

    const oldEmail = user.email;

    // Check whether another employee already uses this username.
    const {
      data: existingProfile,
      error: usernameError,
    } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("username", username)
      .neq("id", user.id)
      .maybeSingle();

    if (usernameError) {
      console.error(
        "Username lookup failed:",
        usernameError.message
      );

      return response(
        { error: "Could not check username availability." },
        500
      );
    }

    if (existingProfile) {
      return response(
        {
          error:
            "This username is already taken. Please choose another username.",
        },
        409
      );
    }

    const newEmail =
      `${username}@seagates-login.invalid`;

    const usernameChanged = username !== oldUsername;

    // Update the Supabase Auth login email if username changed.
    if (usernameChanged) {
      const {
        error: emailError,
      } = await supabaseAdmin.auth.admin.updateUserById(
        user.id,
        {
          email: newEmail,
          email_confirm: true,
          user_metadata: {
            ...user.user_metadata,
            full_name: fullName,
            username,
          },
        }
      );

      if (emailError) {
        console.error(
          "Login username update failed:",
          emailError.message
        );

        return response(
          {
            error:
              "Could not update your login username. Please try again.",
          },
          400
        );
      }
    }

    // Update the employee's profile details.
    const {
      data: updatedProfile,
      error: updateError,
    } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: fullName,
        username,
        department,
        job_role: jobRole,
      })
      .eq("id", user.id)
      .select(
        "id, full_name, username, department, job_role, role"
      )
      .single();

    if (updateError || !updatedProfile) {
      console.error(
        "Profile update failed:",
        updateError?.message
      );

      // Restore the old Auth email if the profile update fails.
      if (usernameChanged && oldEmail) {
        const {
          error: rollbackError,
        } = await supabaseAdmin.auth.admin.updateUserById(
          user.id,
          {
            email: oldEmail,
            email_confirm: true,
            user_metadata: user.user_metadata,
          }
        );

        if (rollbackError) {
          console.error(
            "Email rollback failed:",
            rollbackError.message
          );
        }
      }

      if (updateError?.code === "23505") {
        return response(
          {
            error:
              "This username is already taken. Please choose another.",
          },
          409
        );
      }

      return response(
        {
          error:
            "Could not save your profile. Please try again.",
        },
        500
      );
    }

    return response({
      success: true,
      message: "Your profile has been updated successfully.",
      profile: updatedProfile,
    });

  } catch (error) {
    console.error("Unexpected function error:", error);

    return response(
      { error: "An unexpected server error occurred." },
      500
    );
  }
});
