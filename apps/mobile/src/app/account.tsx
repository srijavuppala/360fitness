import { router } from "expo-router";
import { useState } from "react";
import { Body, Button, Field, Notice, Sheet } from "../components/ui";
import { ApiError } from "../lib/http";
import { useSession } from "../lib/session";

export default function DeleteAccount() {
  const { deleteAccount, user } = useSession();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      router.replace("/sign-in");
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Couldn't delete the account.",
      );
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Delete account"
      footer={
        <Button
          label="Delete my account"
          kind="danger"
          onPress={confirm}
          busy={busy}
        />
      }
    >
      <Body>
        This permanently deletes the account for {user?.email} with all of its
        meals, workouts and goals. It can’t be undone.
      </Body>
      <Body muted>
        Signed in with Google? Type DELETE instead of a password.
      </Body>
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        hint="Signed in with Google or the sample? Type DELETE instead."
      />
      {error ? <Notice>{error}</Notice> : null}
    </Sheet>
  );
}
